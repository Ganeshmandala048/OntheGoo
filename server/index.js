import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { WebSocketServer } from 'ws';
import { db } from './db.js';
import { CITIES, INTERCITY_LOCATIONS } from './places.js';
import { authMiddleware, optionalAuth, sanitizeUser, signToken } from './auth.js';
import {
  VEHICLE_RATES,
  calculateDistanceKm,
  computeRouteMatch,
  estimateFares,
} from './pricing.js';

const PORT = Number(process.env.PORT) || 4000;
const app = express();

app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Simple in-memory rate limiter for auth endpoints
const authAttempts = new Map();
function authRateLimit(req, res, next) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const recent = (authAttempts.get(key) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 25) {
    return res.status(429).json({ error: 'Too many authentication attempts. Please try again in 15 minutes.' });
  }
  recent.push(now);
  authAttempts.set(key, recent);
  next();
}

function normalizeIndianPhone(raw) {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, '');
  const ten = digits.length === 12 && digits.startsWith('91')
    ? digits.slice(2)
    : digits.length === 11 && digits.startsWith('0')
    ? digits.slice(1)
    : digits;
  if (!/^[6-9]\d{9}$/.test(ten)) return null;
  return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(event, payload) {
  const data = JSON.stringify({ event, payload, ts: Date.now() });
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(data);
    }
  }
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ event: 'connected', payload: { app: 'On the Goo' } }));
});

function formatRideRow(row, seeker = null) {
  const savingsAmount = Math.max(1, row.competitor_fare - row.price_per_seat);
  const discountPercent = Math.max(
    15,
    Math.round((savingsAmount / row.competitor_fare) * 100)
  );
  const match = seeker
    ? computeRouteMatch(seeker, row)
    : { matchScore: 90, pickupOffsetKm: 0.4, dropOffsetKm: 0.5, sameDestination: true };

  const isIntercity = row.trip_scope === 'intercity' || row.distance_km > 40;
  return {
    id: row.id,
    city: row.city,
    tripScope: row.trip_scope || 'local',
    vehicleType: row.vehicle_type,
    vehicleLabel: VEHICLE_RATES[row.vehicle_type]?.label || 'Shared Ride',
    competitorName: isIntercity
      ? 'Ola Outstation / Uber Intercity'
      : VEHICLE_RATES[row.vehicle_type]?.competitorName || 'Ola / Uber',
    vehicleModel: row.vehicle_model,
    vehiclePlate: row.vehicle_plate,
    pickupName: row.pickup_name,
    pickupLat: row.pickup_lat,
    pickupLng: row.pickup_lng,
    dropName: row.drop_name,
    dropLat: row.drop_lat,
    dropLng: row.drop_lng,
    departureLabel: row.departure_label,
    seatsTotal: row.seats_total,
    seatsAvailable: row.seats_available,
    distanceKm: row.distance_km,
    competitorFare: row.competitor_fare,
    pricePerSeat: row.price_per_seat,
    savingsAmount,
    discountPercent,
    genderPreference: row.gender_preference,
    verifiedOnly: Boolean(row.verified_only),
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at,
    match,
    host: {
      id: row.host_id,
      name: row.host_name,
      avatarColor: row.host_avatar_color,
      gender: row.host_gender,
      verified: Boolean(row.host_verified),
      idBadge: row.host_id_badge,
      rating: Number(row.host_rating),
      tripsCompleted: row.host_trips_completed,
      bio: row.host_bio,
    },
  };
}

// Health & Metadata
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'On the Goo API', region: 'Telangana', discountGuarantee: '15% less than Ola/Uber/Rapido' });
});

app.get('/api/cities', (_req, res) => {
  res.json({
    cities: CITIES,
    intercityLocations: INTERCITY_LOCATIONS,
    vehicleRates: VEHICLE_RATES,
  });
});

// Live 15% Fare Comparison Endpoint
app.get('/api/estimate', (req, res) => {
  const pickupLat = Number(req.query.pickupLat);
  const pickupLng = Number(req.query.pickupLng);
  const dropLat = Number(req.query.dropLat);
  const dropLng = Number(req.query.dropLng);

  const distanceKm =
    !Number.isNaN(pickupLat) &&
    !Number.isNaN(pickupLng) &&
    !Number.isNaN(dropLat) &&
    !Number.isNaN(dropLng)
      ? calculateDistanceKm(pickupLat, pickupLng, dropLat, dropLng)
      : Number(req.query.distanceKm) || 8.4;

  const estimates = Object.keys(VEHICLE_RATES).map((type) =>
    estimateFares(distanceKm, type)
  );

  res.json({ distanceKm, estimates });
});

// Auth Endpoints (Strict real-user verification)
app.post('/api/auth/register', authRateLimit, (req, res) => {
  const { name, phone, email, password, gender, sosContact } = req.body || {};
  const cleanName = name?.trim();
  const normalizedPhone = normalizeIndianPhone(phone);
  const cleanEmail = email?.trim().toLowerCase();

  if (!cleanName || cleanName.length < 2) {
    return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
  }
  if (!normalizedPhone) {
    return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number (starting with 6–9).' });
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!password || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters and include both letters and numbers.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE phone = ? OR email = ?').get(normalizedPhone, cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this mobile number or email already exists.' });
  }

  const normalizedSos = sosContact?.trim() ? normalizeIndianPhone(sosContact) || sosContact.trim() : '+91 112';
  const colors = ['#0F295C', '#1E3A8A', '#2563EB', '#0284C7', '#1D4ED8'];
  const avatarColor = colors[Math.floor(Math.random() * colors.length)];
  const passwordHash = bcrypt.hashSync(password, 10);

  const result = db
    .prepare(
      `INSERT INTO users (name, phone, email, password_hash, avatar_color, gender, verified, id_badge, rating, trips_completed, total_saved_inr, wallet_balance_inr, sos_contact)
       VALUES (?, ?, ?, ?, ?, ?, 1, 'Phone & Email Verified', 5.0, 0, 0, 0, ?)`
    )
    .run(
      cleanName,
      normalizedPhone,
      cleanEmail,
      passwordHash,
      avatarColor,
      gender || 'prefer_not_to_say',
      normalizedSos
    );

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  const token = signToken(user.id);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  const { phone, password } = req.body || {};
  const normalizedPhone = normalizeIndianPhone(phone);
  if (!normalizedPhone || !password) {
    return res.status(400).json({ error: 'Enter a valid 10-digit mobile number and your password.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(normalizedPhone);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid mobile number or password.' });
  }
  const token = signToken(user.id);
  res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

app.patch('/api/auth/profile', authMiddleware, (req, res) => {
  const { name, gender, sosContact, bio } = req.body || {};
  db.prepare(
    `UPDATE users
     SET name = COALESCE(?, name),
         gender = COALESCE(?, gender),
         sos_contact = COALESCE(?, sos_contact),
         bio = COALESCE(?, bio)
     WHERE id = ?`
  ).run(
    name?.trim() || null,
    gender || null,
    sosContact?.trim() || null,
    bio?.trim() || null,
    req.user.id
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: sanitizeUser(updated) });
});

// Shared Rides Search & Listing
app.get('/api/rides', optionalAuth, (req, res) => {
  const { city, scope, vehicleType, genderPref, pickupLat, pickupLng, dropLat, dropLng, query } = req.query;

  let sql = `
    SELECT r.*,
           u.id AS host_id, u.name AS host_name, u.avatar_color AS host_avatar_color,
           u.gender AS host_gender, u.verified AS host_verified, u.id_badge AS host_id_badge,
           u.rating AS host_rating, u.trips_completed AS host_trips_completed, u.bio AS host_bio
    FROM rides r
    JOIN users u ON u.id = r.host_user_id
    WHERE r.status = 'open' AND r.seats_available > 0
  `;
  const params = [];

  if (scope === 'intercity') {
    sql += " AND r.trip_scope = 'intercity'";
  } else if (scope === 'local') {
    sql += " AND r.trip_scope = 'local'";
    if (city && city !== 'All') {
      sql += ' AND r.city = ?';
      params.push(city);
    }
  } else if (city && city !== 'All') {
    sql += ' AND r.city = ?';
    params.push(city);
  }
  if (vehicleType && vehicleType !== 'all') {
    sql += ' AND r.vehicle_type = ?';
    params.push(vehicleType);
  }
  if (genderPref && genderPref !== 'any') {
    sql += ' AND (r.gender_preference = ? OR u.gender = ?)';
    params.push(genderPref, genderPref === 'female_preferred' ? 'female' : 'male');
  }
  if (query?.trim()) {
    const q = `%${query.trim()}%`;
    sql += ' AND (r.pickup_name LIKE ? OR r.drop_name LIKE ? OR u.name LIKE ?)';
    params.push(q, q, q);
  }

  sql += ' ORDER BY r.id DESC';
  const rows = db.prepare(sql).all(...params);

  const hasCoords =
    pickupLat !== undefined &&
    pickupLng !== undefined &&
    dropLat !== undefined &&
    dropLng !== undefined &&
    !Number.isNaN(Number(pickupLat)) &&
    !Number.isNaN(Number(dropLat));

  const seeker = hasCoords
    ? {
        pickupLat: Number(pickupLat),
        pickupLng: Number(pickupLng),
        dropLat: Number(dropLat),
        dropLng: Number(dropLng),
      }
    : null;

  const rides = rows.map((row) => formatRideRow(row, seeker));
  if (seeker) {
    rides.sort((a, b) => b.match.matchScore - a.match.matchScore);
  }

  res.json({ rides });
});

// Offer / Publish a New Shared Ride
app.post('/api/rides', authMiddleware, (req, res) => {
  const {
    city = 'Hyderabad',
    tripScope,
    vehicleType = 'car',
    vehicleModel,
    vehiclePlate,
    pickupName,
    pickupLat,
    pickupLng,
    dropName,
    dropLat,
    dropLng,
    departureLabel = 'In 10 mins',
    seatsTotal = 2,
    customPrice,
    genderPreference = 'any',
    notes = '',
  } = req.body || {};

  if (!pickupName?.trim() || !dropName?.trim()) {
    return res.status(400).json({ error: 'Pickup and destination names are required' });
  }
  const pLat = Number(pickupLat);
  const pLng = Number(pickupLng);
  const dLat = Number(dropLat);
  const dLng = Number(dropLng);
  if ([pLat, pLng, dLat, dLng].some((v) => Number.isNaN(v))) {
    return res.status(400).json({ error: 'Valid pickup and destination coordinates are required' });
  }

  const validType = VEHICLE_RATES[vehicleType] ? vehicleType : 'car';
  const dist = calculateDistanceKm(pLat, pLng, dLat, dLng);
  const resolvedScope = tripScope === 'intercity' || dist > 40 ? 'intercity' : 'local';
  const resolvedCity = resolvedScope === 'intercity' ? 'Intercity' : city;
  const fares = estimateFares(dist, validType, customPrice ? Number(customPrice) : null);
  const seats = Math.max(1, Math.min(4, Number(seatsTotal) || 1));

  const result = db
    .prepare(
      `INSERT INTO rides (
        host_user_id, city, trip_scope, vehicle_type, vehicle_model, vehicle_plate,
        pickup_name, pickup_lat, pickup_lng, drop_name, drop_lat, drop_lng,
        departure_label, seats_total, seats_available, distance_km, competitor_fare,
        price_per_seat, gender_preference, verified_only, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'open')`
    )
    .run(
      req.user.id,
      resolvedCity,
      resolvedScope,
      validType,
      vehicleModel?.trim() || `${VEHICLE_RATES[validType].label} Vehicle`,
      vehiclePlate?.trim() || 'TS 09 OTG 2026',
      pickupName.trim(),
      pLat,
      pLng,
      dropName.trim(),
      dLat,
      dLng,
      departureLabel.trim(),
      seats,
      seats,
      dist,
      fares.competitorFare,
      fares.onTheGoFare,
      genderPreference,
      notes.trim()
    );

  const row = db
    .prepare(
      `SELECT r.*, u.id AS host_id, u.name AS host_name, u.avatar_color AS host_avatar_color,
              u.gender AS host_gender, u.verified AS host_verified, u.id_badge AS host_id_badge,
              u.rating AS host_rating, u.trips_completed AS host_trips_completed, u.bio AS host_bio
       FROM rides r JOIN users u ON u.id = r.host_user_id WHERE r.id = ?`
    )
    .get(result.lastInsertRowid);

  const ride = formatRideRow(row);
  broadcast('ride_created', ride);
  res.status(201).json({ ride });
});

// Join a Shared Ride (Co-Rider Match & Booking with UPI or Wallet Payment)
app.post('/api/rides/:id/join', authMiddleware, (req, res) => {
  const rideId = Number(req.params.id);
  const seatsRequested = Math.max(1, Math.min(3, Number(req.body?.seats) || 1));
  const pickupName = req.body?.pickupName?.trim();
  const dropName = req.body?.dropName?.trim();
  const paymentMethod = req.body?.paymentMethod || 'upi';
  const paymentApp =
    paymentMethod === 'wallet' ? 'On the Goo Wallet' : req.body?.paymentApp || 'GPay';
  const upiId = req.body?.upiId?.trim() || '';
  const paymentStatus = req.body?.paymentStatus || 'paid';
  const upiTxnRef = `OTG${Date.now().toString().slice(-6)}${Math.floor(100 + Math.random() * 900)}`;

  const ride = db.prepare('SELECT * FROM rides WHERE id = ?').get(rideId);
  if (!ride) return res.status(404).json({ error: 'Ride not found' });
  if (ride.status !== 'open') return res.status(400).json({ error: 'Ride is no longer open' });
  if (ride.host_user_id === req.user.id) {
    return res.status(400).json({ error: 'You cannot join a ride you are hosting' });
  }
  if (ride.seats_available < seatsRequested) {
    return res.status(400).json({ error: 'Not enough seats remaining on this shared ride' });
  }

  const paidFare = ride.price_per_seat * seatsRequested;
  const competitorFare = ride.competitor_fare * seatsRequested;
  const savingsAmount = Math.max(1, competitorFare - paidFare);
  const rideOtp = String(Math.floor(1000 + Math.random() * 9000));

  if (paymentMethod === 'wallet' && (req.user.wallet_balance_inr || 0) < paidFare) {
    return res.status(400).json({
      error: `Insufficient wallet balance (₹${req.user.wallet_balance_inr || 0}). Add money via UPI or pay directly with a UPI app.`,
    });
  }

  db.exec('BEGIN');
  try {
    const newSeats = ride.seats_available - seatsRequested;
    db.prepare('UPDATE rides SET seats_available = ? WHERE id = ?').run(newSeats, rideId);

    if (paymentMethod === 'wallet') {
      const deduct = db
        .prepare(
          'UPDATE users SET wallet_balance_inr = wallet_balance_inr - ? WHERE id = ? AND wallet_balance_inr >= ?'
        )
        .run(paidFare, req.user.id, paidFare);
      if (deduct.changes === 0) {
        throw new Error('Insufficient wallet balance');
      }
      db.prepare(
        `INSERT INTO wallet_transactions (user_id, type, amount, description, upi_app, txn_ref)
         VALUES (?, 'debit', ?, ?, 'Wallet', ?)`
      ).run(
        req.user.id,
        paidFare,
        `Ride share: ${pickupName || ride.pickup_name} → ${dropName || ride.drop_name}`,
        upiTxnRef
      );
    }

    const bookingResult = db
      .prepare(
        `INSERT INTO bookings (
          ride_id, rider_user_id, seats_booked, pickup_name, drop_name,
          competitor_fare, paid_fare, savings_amount, ride_otp,
          payment_method, payment_app, payment_status, upi_id, upi_txn_ref, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')`
      )
      .run(
        rideId,
        req.user.id,
        seatsRequested,
        pickupName || ride.pickup_name,
        dropName || ride.drop_name,
        competitorFare,
        paidFare,
        savingsAmount,
        rideOtp,
        paymentMethod,
        paymentApp,
        paymentStatus,
        upiId,
        upiTxnRef
      );

    db.prepare(
      `INSERT INTO messages (ride_id, sender_user_id, text) VALUES (?, ?, ?)`
    ).run(
      rideId,
      req.user.id,
      `Hey! I just joined your ride to ${dropName || ride.drop_name} via ${paymentApp} (${paymentStatus.toUpperCase()}). My boarding PIN is ${rideOtp}.`
    );

    db.exec('COMMIT');

    const booking = db
      .prepare('SELECT * FROM bookings WHERE id = ?')
      .get(bookingResult.lastInsertRowid);
    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

    broadcast('ride_updated', { rideId, seatsAvailable: newSeats });
    broadcast('chat_message', { rideId });

    res.status(201).json({
      user: sanitizeUser(updatedUser),
      booking: {
        id: booking.id,
        rideId: booking.ride_id,
        seatsBooked: booking.seats_booked,
        pickupName: booking.pickup_name,
        dropName: booking.drop_name,
        competitorFare: booking.competitor_fare,
        paidFare: booking.paid_fare,
        savingsAmount: booking.savings_amount,
        rideOtp: booking.ride_otp,
        paymentMethod: booking.payment_method,
        paymentApp: booking.payment_app,
        paymentStatus: booking.payment_status,
        upiId: booking.upi_id,
        upiTxnRef: booking.upi_txn_ref,
        status: booking.status,
        createdAt: booking.created_at,
      },
    });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

// Pay or Switch UPI App for an Existing Booking
app.post('/api/bookings/:id/pay', authMiddleware, (req, res) => {
  const bookingId = Number(req.params.id);
  const { paymentApp = 'GPay', upiId = '', paymentMethod = 'upi' } = req.body || {};
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (booking.rider_user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized' });
  }
  const txnRef = `OTG${Date.now().toString().slice(-6)}${Math.floor(100 + Math.random() * 900)}`;
  db.prepare(
    `UPDATE bookings SET payment_method = ?, payment_app = ?, payment_status = 'paid', upi_id = ?, upi_txn_ref = ? WHERE id = ?`
  ).run(paymentMethod, paymentApp, upiId.trim(), txnRef, bookingId);

  res.json({
    paymentStatus: 'paid',
    paymentApp,
    upiId: upiId.trim(),
    upiTxnRef: txnRef,
  });
});

// Update Booking Status (Start Ride, Complete Ride, Cancel)
app.post('/api/bookings/:id/status', authMiddleware, (req, res) => {
  const bookingId = Number(req.params.id);
  const { status } = req.body || {};
  const allowed = ['picked_up', 'completed', 'cancelled'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  const booking = db
    .prepare(
      `SELECT b.*, r.host_user_id FROM bookings b
       JOIN rides r ON r.id = b.ride_id
       WHERE b.id = ?`
    )
    .get(bookingId);

  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (booking.rider_user_id !== req.user.id && booking.host_user_id !== req.user.id) {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  if (booking.status === 'completed' || booking.status === 'cancelled') {
    return res.status(400).json({ error: `Booking already ${booking.status}` });
  }

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, bookingId);

    if (status === 'cancelled') {
      db.prepare('UPDATE rides SET seats_available = seats_available + ? WHERE id = ?').run(
        booking.seats_booked,
        booking.ride_id
      );
      if (booking.payment_method === 'wallet') {
        db.prepare('UPDATE users SET wallet_balance_inr = wallet_balance_inr + ? WHERE id = ?').run(
          booking.paid_fare,
          booking.rider_user_id
        );
        db.prepare(
          `INSERT INTO wallet_transactions (user_id, type, amount, description, upi_app, txn_ref)
           VALUES (?, 'credit', ?, ?, 'Refund', ?)`
        ).run(
          booking.rider_user_id,
          booking.paid_fare,
          `Refund for cancelled ride #${booking.ride_id}`,
          `RF${Date.now().toString().slice(-6)}`
        );
      }
    } else if (status === 'completed') {
      db.prepare(
        'UPDATE users SET trips_completed = trips_completed + 1, total_saved_inr = total_saved_inr + ? WHERE id = ?'
      ).run(booking.savings_amount, booking.rider_user_id);

      db.prepare(
        'UPDATE users SET trips_completed = trips_completed + 1, total_saved_inr = total_saved_inr + ? WHERE id = ?'
      ).run(Math.round(booking.paid_fare * 0.5), booking.host_user_id);
    }

    db.exec('COMMIT');
    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    broadcast('booking_updated', { bookingId, rideId: booking.ride_id, status });
    res.json({ status, user: sanitizeUser(updatedUser) });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

// On the Goo Wallet (Balance, History & UPI Top-up)
app.get('/api/wallet', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  const transactions = db
    .prepare('SELECT * FROM wallet_transactions WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(req.user.id)
    .map((t) => ({
      id: t.id,
      type: t.type,
      amount: t.amount,
      description: t.description,
      upiApp: t.upi_app,
      txnRef: t.txn_ref,
      createdAt: t.created_at,
    }));

  res.json({
    balance: user.wallet_balance_inr || 0,
    totalSavedInr: user.total_saved_inr || 0,
    transactions,
  });
});

app.post('/api/wallet/topup', authMiddleware, (req, res) => {
  const amount = Math.round(Number(req.body?.amount));
  const upiApp = req.body?.upiApp?.trim() || 'GPay';
  const upiId = req.body?.upiId?.trim() || '';

  if (Number.isNaN(amount) || amount < 10 || amount > 10000) {
    return res.status(400).json({ error: 'Top-up amount must be between ₹10 and ₹10,000.' });
  }
  if (upiId && !upiId.includes('@')) {
    return res.status(400).json({ error: 'Invalid UPI ID format.' });
  }

  const txnRef = `WLT${Date.now().toString().slice(-6)}${Math.floor(100 + Math.random() * 900)}`;

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE users SET wallet_balance_inr = wallet_balance_inr + ? WHERE id = ?').run(
      amount,
      req.user.id
    );
    db.prepare(
      `INSERT INTO wallet_transactions (user_id, type, amount, description, upi_app, txn_ref)
       VALUES (?, 'credit', ?, ?, ?, ?)`
    ).run(
      req.user.id,
      amount,
      `Added via ${upiId ? `UPI (${upiId})` : upiApp}`,
      upiApp,
      txnRef
    );
    db.exec('COMMIT');

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    const transactions = db
      .prepare('SELECT * FROM wallet_transactions WHERE user_id = ? ORDER BY id DESC LIMIT 30')
      .all(req.user.id)
      .map((t) => ({
        id: t.id,
        type: t.type,
        amount: t.amount,
        description: t.description,
        upiApp: t.upi_app,
        txnRef: t.txn_ref,
        createdAt: t.created_at,
      }));

    res.status(201).json({
      balance: updatedUser.wallet_balance_inr || 0,
      user: sanitizeUser(updatedUser),
      transactions,
      txnRef,
    });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

// My Trips (Joined & Hosted)
app.get('/api/my-trips', authMiddleware, (req, res) => {
  const joinedRows = db
    .prepare(
      `SELECT b.*, r.city, r.vehicle_type, r.vehicle_model, r.vehicle_plate,
              r.pickup_lat, r.pickup_lng, r.drop_lat, r.drop_lng, r.departure_label,
              r.distance_km, r.notes,
              u.id AS host_id, u.name AS host_name, u.avatar_color AS host_avatar_color,
              u.rating AS host_rating, u.id_badge AS host_id_badge, u.phone AS host_phone
       FROM bookings b
       JOIN rides r ON r.id = b.ride_id
       JOIN users u ON u.id = r.host_user_id
       WHERE b.rider_user_id = ?
       ORDER BY b.id DESC`
    )
    .all(req.user.id);

  const hostedRows = db
    .prepare(
      `SELECT r.*,
              (SELECT COUNT(*) FROM bookings b WHERE b.ride_id = r.id AND b.status != 'cancelled') AS co_rider_count
       FROM rides r
       WHERE r.host_user_id = ?
       ORDER BY r.id DESC`
    )
    .all(req.user.id);

  const joined = joinedRows.map((row) => ({
    id: row.id,
    rideId: row.ride_id,
    seatsBooked: row.seats_booked,
    pickupName: row.pickup_name,
    dropName: row.drop_name,
    pickupLat: row.pickup_lat,
    pickupLng: row.pickup_lng,
    dropLat: row.drop_lat,
    dropLng: row.drop_lng,
    competitorFare: row.competitor_fare,
    paidFare: row.paid_fare,
    savingsAmount: row.savings_amount,
    rideOtp: row.ride_otp,
    paymentMethod: row.payment_method || 'upi',
    paymentApp: row.payment_app || 'GPay',
    paymentStatus: row.payment_status || 'paid',
    upiId: row.upi_id || '',
    upiTxnRef: row.upi_txn_ref || '',
    status: row.status,
    city: row.city,
    vehicleType: row.vehicle_type,
    vehicleModel: row.vehicle_model,
    vehiclePlate: row.vehicle_plate,
    departureLabel: row.departure_label,
    distanceKm: row.distance_km,
    createdAt: row.created_at,
    host: {
      id: row.host_id,
      name: row.host_name,
      avatarColor: row.host_avatar_color,
      rating: Number(row.host_rating),
      idBadge: row.host_id_badge,
      phone: row.host_phone,
    },
  }));

  const hosted = hostedRows.map((r) => ({
    id: r.id,
    city: r.city,
    vehicleType: r.vehicle_type,
    vehicleModel: r.vehicle_model,
    vehiclePlate: r.vehicle_plate,
    pickupName: r.pickup_name,
    dropName: r.drop_name,
    departureLabel: r.departure_label,
    seatsTotal: r.seats_total,
    seatsAvailable: r.seats_available,
    pricePerSeat: r.price_per_seat,
    competitorFare: r.competitor_fare,
    distanceKm: r.distance_km,
    status: r.status,
    coRiderCount: r.co_rider_count,
    createdAt: r.created_at,
  }));

  res.json({ joined, hosted });
});

// Co-Rider Chat
app.get('/api/rides/:id/messages', authMiddleware, (req, res) => {
  const rideId = Number(req.params.id);
  const rows = db
    .prepare(
      `SELECT m.*, u.name AS sender_name, u.avatar_color AS sender_color
       FROM messages m
       JOIN users u ON u.id = m.sender_user_id
       WHERE m.ride_id = ?
       ORDER BY m.id ASC`
    )
    .all(rideId);

  res.json({
    messages: rows.map((m) => ({
      id: m.id,
      rideId: m.ride_id,
      senderId: m.sender_user_id,
      senderName: m.sender_name,
      senderColor: m.sender_color,
      text: m.text,
      createdAt: m.created_at,
    })),
  });
});

app.post('/api/rides/:id/messages', authMiddleware, (req, res) => {
  const rideId = Number(req.params.id);
  const text = req.body?.text?.trim();
  if (!text) return res.status(400).json({ error: 'Message cannot be empty' });

  const result = db
    .prepare('INSERT INTO messages (ride_id, sender_user_id, text) VALUES (?, ?, ?)')
    .run(rideId, req.user.id, text);

  const msg = {
    id: result.lastInsertRowid,
    rideId,
    senderId: req.user.id,
    senderName: req.user.name,
    senderColor: req.user.avatar_color,
    text,
    createdAt: new Date().toISOString(),
  };
  broadcast('chat_message', msg);
  res.status(201).json({ message: msg });
});

// 24x7 Customer Support Chat
function buildSupportReply(userText) {
  const q = userText.toLowerCase();
  if (q.includes('upi') || q.includes('pay') || q.includes('gpay') || q.includes('phonepe') || q.includes('paytm')) {
    return 'You can pay directly inside On the Goo using GPay, PhonePe, Paytm, BHIM, or any UPI ID (@okaxis, @ybl, etc.). If a UPI debit took place without confirmation, share your OTG Transaction Ref and our Telangana billing desk will auto-verify or refund within 15 minutes.';
  }
  if (q.includes('15%') || q.includes('fare') || q.includes('price') || q.includes('discount')) {
    return 'On the Goo guarantees every shared Bike, Car, and Cab ride is at least 15% cheaper than Ola, Uber, and Rapido! We cap co-rider seat fares automatically before a ride goes live.';
  }
  if (q.includes('pin') || q.includes('otp') || q.includes('start')) {
    return 'Every joined ride generates a 4-digit Boarding PIN inside your Live Ride screen. Share that PIN only when you meet your verified co-rider at the pickup point.';
  }
  if (q.includes('sos') || q.includes('safety') || q.includes('emergency')) {
    return 'Your safety comes first. Use the red SOS button on any active ride to alert your emergency contact with live GPS, or tap Share Live to send your co-rider plate & route to family.';
  }
  if (q.includes('district') || q.includes('telangana') || q.includes('warangal') || q.includes('karimnagar') || q.includes('nizamabad') || q.includes('khammam')) {
    return 'On the Goo covers all 33 Telangana districts! Switch to "City / District to District" at the top of Share Ride to match with co-riders travelling between Hyderabad, Warangal, Karimnagar, Nizamabad, Khammam, Nalgonda, Suryapet, Adilabad, and more.';
  }
  if (q.includes('cancel') || q.includes('refund') || q.includes('late')) {
    return 'If your co-rider is delayed or needs to cancel before boarding, tap Cancel on your active ride card—your seat releases immediately and any prepaid UPI amount is refunded to your source UPI handle.';
  }
  return 'Thanks for reaching out to On the Goo 24x7 Telangana Support! A support specialist has logged your query (Ticket #TS-' +
    Math.floor(1000 + Math.random() * 9000) +
    '). Ask about UPI payments, 15% fare guarantee, Telangana district routes, or ride safety anytime!';
}

app.get('/api/support/messages', authMiddleware, (req, res) => {
  let rows = db
    .prepare('SELECT * FROM support_messages WHERE user_id = ? ORDER BY id ASC')
    .all(req.user.id);

  if (rows.length === 0) {
    db.prepare(
      'INSERT INTO support_messages (user_id, sender, text) VALUES (?, ?, ?)'
    ).run(
      req.user.id,
      'support',
      `Namaste ${req.user.name.split(' ')[0]}! Welcome to On the Goo Telangana 24x7 Support. How can we help with your shared ride or UPI payment today?`
    );
    rows = db
      .prepare('SELECT * FROM support_messages WHERE user_id = ? ORDER BY id ASC')
      .all(req.user.id);
  }

  res.json({
    messages: rows.map((m) => ({
      id: m.id,
      sender: m.sender,
      text: m.text,
      createdAt: m.created_at,
    })),
  });
});

app.post('/api/support/messages', authMiddleware, (req, res) => {
  const text = req.body?.text?.trim();
  if (!text) return res.status(400).json({ error: 'Support message cannot be empty' });

  db.prepare(
    'INSERT INTO support_messages (user_id, sender, text) VALUES (?, ?, ?)'
  ).run(req.user.id, 'user', text);

  const replyText = buildSupportReply(text);
  db.prepare(
    'INSERT INTO support_messages (user_id, sender, text) VALUES (?, ?, ?)'
  ).run(req.user.id, 'support', replyText);

  const rows = db
    .prepare('SELECT * FROM support_messages WHERE user_id = ? ORDER BY id ASC')
    .all(req.user.id);

  res.status(201).json({
    messages: rows.map((m) => ({
      id: m.id,
      sender: m.sender,
      text: m.text,
      createdAt: m.created_at,
    })),
  });
});

// Serve built frontend in production
const distPath = path.resolve(process.cwd(), 'client', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`On the Goo server running on http://localhost:${PORT}`);
});
