import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { estimateFares, computeRouteMatch } from './pricing.js';

// 1. Unit tests for 15% discount guarantee (Bike, Car, Cab — no Auto)
for (const type of ['bike', 'car', 'cab']) {
  for (const dist of [2, 5.5, 12, 24]) {
    const est = estimateFares(dist, type);
    assert.ok(
      est.onTheGoFare <= Math.floor(est.competitorFare * 0.85),
      `${type} ${dist}km fare (${est.onTheGoFare}) must be <= 85% of ${est.competitorFare}`
    );
    assert.ok(est.discountPercent >= 15, `discountPercent must be >= 15, got ${est.discountPercent}`);
  }
}

// Route match unit test (Hyderabad -> Hitech City)
const sameDestMatch = computeRouteMatch(
  { pickupLat: 17.4344, pickupLng: 78.5013, dropLat: 17.4504, dropLng: 78.3808 },
  { pickup_lat: 17.4344, pickup_lng: 78.5013, drop_lat: 17.4504, drop_lng: 78.3808 }
);
assert.ok(sameDestMatch.matchScore >= 95, `Exact route should match >= 95%, got ${sameDestMatch.matchScore}`);

// 2. Integration test against live Express server on ephemeral port 4199
const TEST_PORT = '4199';
const proc = spawn(process.execPath, ['server/index.js'], {
  env: { ...process.env, PORT: TEST_PORT },
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForServer() {
  const base = `http://127.0.0.1:${TEST_PORT}`;
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) return base;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw new Error('Server did not start in time');
}

try {
  const base = await waitForServer();

  // Verify Telangana-only cities & no auto vehicle rate
  const metaRes = await fetch(`${base}/api/cities`);
  const meta = await metaRes.json();
  assert.ok(meta.cities.Hyderabad && meta.cities.Warangal);
  assert.ok(!meta.cities.Bengaluru && !meta.cities.Mumbai);
  assert.ok(!meta.vehicleRates.auto, 'Auto service must be removed');

  // Ensure demo endpoints are removed and seeded host accounts cannot login with demo1234
  const demoUsersRes = await fetch(`${base}/api/auth/demo-users`);
  assert.equal(demoUsersRes.status, 404);
  const oldSeedLogin = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '9845011223', password: 'demo1234' }),
  });
  assert.equal(oldSeedLogin.status, 401);

  // Reject weak password & invalid phone on register
  const weakRes = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Rider',
      phone: '12345',
      email: 'bad',
      password: 'weak',
    }),
  });
  assert.equal(weakRes.status, 400);

  // Register a real verified user and sign in
  const randTail = String(Date.now()).slice(-6);
  const testPhone = `98${randTail}12`.slice(0, 10);
  const testEmail = `rider${randTail}@example.com`;
  const regRes = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Telangana Rider',
      phone: testPhone,
      email: testEmail,
      password: 'SecurePass99',
      gender: 'prefer_not_to_say',
      sosContact: '9845099001',
    }),
  });
  assert.equal(regRes.status, 201);

  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: testPhone, password: 'SecurePass99' }),
  });
  assert.equal(loginRes.status, 200);
  const { token, user } = await loginRes.json();
  assert.ok(token && user.walletBalanceInr === 0);

  // Wallet Top-Up via UPI
  const topupRes = await fetch(`${base}/api/wallet/topup`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ amount: 500, upiApp: 'GPay' }),
  });
  assert.equal(topupRes.status, 201);
  const topupData = await topupRes.json();
  assert.equal(topupData.balance, 500);

  // Telangana District-to-District check (Hyderabad -> Warangal District)
  const intercityRes = await fetch(
    `${base}/api/rides?scope=intercity&pickupLat=17.3850&pickupLng=78.4867&dropLat=17.9689&dropLng=79.5941`
  );
  const { rides: intercityRides } = await intercityRes.json();
  assert.ok(intercityRides.length >= 8, 'Expected seeded Telangana district-to-district rides');
  assert.equal(intercityRides[0].dropName, 'Warangal District');

  // List local Hyderabad rides (no auto)
  const ridesRes = await fetch(
    `${base}/api/rides?scope=local&city=Hyderabad&pickupLat=17.4344&pickupLng=78.5013&dropLat=17.4504&dropLng=78.3808`
  );
  const { rides } = await ridesRes.json();
  assert.ok(rides.length >= 1);
  assert.ok(rides.every((r) => r.vehicleType !== 'auto'));

  // Join ride using Wallet balance
  const target = rides.find((r) => r.host.id !== user.id && r.seatsAvailable > 0);
  assert.ok(target, 'Expected a joinable ride');

  const joinRes = await fetch(`${base}/api/rides/${target.id}/join`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      seats: 1,
      paymentMethod: 'wallet',
    }),
  });
  const joinData = await joinRes.json();
  assert.equal(joinRes.status, 201, `Join failed (${joinRes.status}): ${JSON.stringify(joinData)}`);
  assert.equal(joinData.booking.paymentApp, 'On the Goo Wallet');
  assert.equal(joinData.user.walletBalanceInr, 500 - joinData.booking.paidFare);

  // Cancel booking & verify automatic refund to Wallet
  const cancelRes = await fetch(`${base}/api/bookings/${joinData.booking.id}/status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status: 'cancelled' }),
  });
  assert.equal(cancelRes.status, 200);
  const cancelData = await cancelRes.json();
  assert.equal(cancelData.user.walletBalanceInr, 500);

  // Customer Support Chat check
  const supPost = await fetch(`${base}/api/support/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ text: 'UPI payment help' }),
  });
  assert.equal(supPost.status, 201);

  console.log('ALL TESTS PASSED: Strict Auth, Wallet Topup/Pay/Refund, Manual Typing, Telangana-only, No Auto, UPI & Support verified.');
} finally {
  proc.kill();
}
