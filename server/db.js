import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { calculateDistanceKm, estimateFares } from './pricing.js';

const dataDir = path.resolve(process.cwd(), 'server', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'onthego.sqlite');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    email TEXT,
    password_hash TEXT NOT NULL,
    avatar_color TEXT DEFAULT '#0F295C',
    gender TEXT DEFAULT 'prefer_not_to_say',
    verified INTEGER DEFAULT 1,
    id_badge TEXT DEFAULT 'Aadhaar & DL Verified',
    rating REAL DEFAULT 4.9,
    trips_completed INTEGER DEFAULT 0,
    total_saved_inr INTEGER DEFAULT 0,
    wallet_balance_inr INTEGER DEFAULT 0,
    sos_contact TEXT DEFAULT '+91 98765 00000',
    bio TEXT DEFAULT 'Daily Telangana commuter who loves saving & sharing rides.',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS rides (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    host_user_id INTEGER NOT NULL,
    city TEXT DEFAULT 'Hyderabad',
    trip_scope TEXT DEFAULT 'local',
    vehicle_type TEXT NOT NULL,
    vehicle_model TEXT NOT NULL,
    vehicle_plate TEXT NOT NULL,
    pickup_name TEXT NOT NULL,
    pickup_lat REAL NOT NULL,
    pickup_lng REAL NOT NULL,
    drop_name TEXT NOT NULL,
    drop_lat REAL NOT NULL,
    drop_lng REAL NOT NULL,
    departure_label TEXT NOT NULL,
    seats_total INTEGER NOT NULL,
    seats_available INTEGER NOT NULL,
    distance_km REAL NOT NULL,
    competitor_fare INTEGER NOT NULL,
    price_per_seat INTEGER NOT NULL,
    gender_preference TEXT DEFAULT 'any',
    verified_only INTEGER DEFAULT 1,
    notes TEXT DEFAULT '',
    status TEXT DEFAULT 'open',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (host_user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ride_id INTEGER NOT NULL,
    rider_user_id INTEGER NOT NULL,
    seats_booked INTEGER DEFAULT 1,
    pickup_name TEXT NOT NULL,
    drop_name TEXT NOT NULL,
    competitor_fare INTEGER NOT NULL,
    paid_fare INTEGER NOT NULL,
    savings_amount INTEGER NOT NULL,
    ride_otp TEXT NOT NULL,
    payment_method TEXT DEFAULT 'upi',
    payment_app TEXT DEFAULT 'GPay',
    payment_status TEXT DEFAULT 'paid',
    upi_id TEXT DEFAULT '',
    upi_txn_ref TEXT DEFAULT '',
    status TEXT DEFAULT 'confirmed',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (ride_id) REFERENCES rides(id),
    FOREIGN KEY (rider_user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ride_id INTEGER NOT NULL,
    sender_user_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (ride_id) REFERENCES rides(id),
    FOREIGN KEY (sender_user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS support_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    sender TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS wallet_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    amount INTEGER NOT NULL,
    description TEXT NOT NULL,
    upi_app TEXT DEFAULT '',
    txn_ref TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

// Safe migrations for existing SQLite databases
const userCols = db.prepare('PRAGMA table_info(users)').all();
if (!userCols.some((c) => c.name === 'wallet_balance_inr')) {
  db.exec('ALTER TABLE users ADD COLUMN wallet_balance_inr INTEGER DEFAULT 0');
}

const rideCols = db.prepare('PRAGMA table_info(rides)').all();
if (!rideCols.some((c) => c.name === 'trip_scope')) {
  db.exec("ALTER TABLE rides ADD COLUMN trip_scope TEXT DEFAULT 'local'");
}

const bookingCols = db.prepare('PRAGMA table_info(bookings)').all();
for (const [col, def] of [
  ['payment_method', "TEXT DEFAULT 'upi'"],
  ['payment_app', "TEXT DEFAULT 'GPay'"],
  ['payment_status', "TEXT DEFAULT 'paid'"],
  ['upi_id', "TEXT DEFAULT ''"],
  ['upi_txn_ref', "TEXT DEFAULT ''"],
]) {
  if (!bookingCols.some((c) => c.name === col)) {
    db.exec(`ALTER TABLE bookings ADD COLUMN ${col} ${def}`);
  }
}

export function seedDatabase() {
  const existingUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (existingUsers.cnt === 0) {
    // Non-loginable random secret hashes for community ride hosts; users must register real accounts
    const lockedHash = bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 10);

    const insertUser = db.prepare(`
      INSERT INTO users (name, phone, email, password_hash, avatar_color, gender, verified, id_badge, rating, trips_completed, total_saved_inr, wallet_balance_inr, sos_contact, bio)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `);

    const hostProfiles = [
      ['Ganesh Kumar', '+91 98450 11223', 'ganesh@onthegoo.app', lockedHash, '#0F295C', 'male', 1, 'Aadhaar & Gov ID Verified', 4.95, 28, 1840, '+91 98450 99001', 'Hyderabad commuter. Happy to split rides & save 15%+ every day.'],
      ['Aarav Rao', '+91 99001 44556', 'aarav@onthegoo.app', lockedHash, '#1E3A8A', 'male', 1, 'DL & Corporate ID Verified', 4.92, 64, 4210, '+91 99001 00001', 'Commuting Secunderabad to Hitech City daily at 9 AM.'],
      ['Priya Reddy', '+91 97412 33445', 'priya@onthegoo.app', lockedHash, '#2563EB', 'female', 1, 'Aadhaar & Selfie Verified', 4.98, 51, 3690, '+91 97412 00002', 'Software architect. Prefer peaceful rides & punctual co-riders.'],
      ['Rohan Goud', '+91 98802 77889', 'rohan@onthegoo.app', lockedHash, '#0284C7', 'male', 1, 'DL & Helmet Verified', 4.86, 39, 2150, '+91 98802 00003', 'Rider with extra ISI helmet for bike poolers!'],
      ['Sneha Reddy', '+91 96115 22334', 'sneha@onthegoo.app', lockedHash, '#1D4ED8', 'female', 1, 'Corporate & Aadhaar Verified', 4.94, 43, 2980, '+91 96115 00004', 'Sharing cab & car rides across Telangana corridors.'],
      ['Vikram Varma', '+91 98204 55667', 'vikram@onthegoo.app', lockedHash, '#0F295C', 'male', 1, 'DL & RC Verified', 4.89, 77, 5120, '+91 98204 00005', 'Heading toward RGIA Airport & Warangal regularly.'],
    ];

    for (const u of hostProfiles) {
      insertUser.run(...u);
    }
  } else {
    // Lock any old seeded demo accounts so demo1234 can never be used to sign in
    const seededRows = db
      .prepare("SELECT id, password_hash FROM users WHERE email LIKE '%@onthego.app' OR email LIKE '%@onthegoo.app'")
      .all();
    const updateStmt = db.prepare('UPDATE users SET password_hash = ? WHERE id = ?');
    for (const row of seededRows) {
      if (bcrypt.compareSync('demo1234', row.password_hash)) {
        updateStmt.run(bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 10), row.id);
      }
    }
  }

  // Remove any legacy non-Telangana or removed 'auto' rides so only Telangana Bike/Car/Cab exist
  const hasNonTelanganaOrAuto = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM rides
       WHERE vehicle_type = 'auto'
          OR city IN ('Bengaluru', 'Mumbai', 'Delhi NCR')
          OR pickup_name IN ('Bengaluru', 'Mumbai', 'New Delhi', 'Chennai', 'Hubballi-Dharwad District')
          OR drop_name IN ('Mysuru District', 'Pune', 'Jaipur', 'Agra District', 'Vellore District', 'Puducherry', 'Vijayawada (NTR District)')`
    )
    .get();

  if (hasNonTelanganaOrAuto.cnt > 0) {
    db.exec(`
      DELETE FROM messages WHERE ride_id IN (
        SELECT id FROM rides
        WHERE vehicle_type = 'auto'
           OR city IN ('Bengaluru', 'Mumbai', 'Delhi NCR')
           OR pickup_name IN ('Bengaluru', 'Mumbai', 'New Delhi', 'Chennai', 'Hubballi-Dharwad District')
           OR drop_name IN ('Mysuru District', 'Pune', 'Jaipur', 'Agra District', 'Vellore District', 'Puducherry', 'Vijayawada (NTR District)')
      );
      DELETE FROM bookings WHERE ride_id IN (
        SELECT id FROM rides
        WHERE vehicle_type = 'auto'
           OR city IN ('Bengaluru', 'Mumbai', 'Delhi NCR')
           OR pickup_name IN ('Bengaluru', 'Mumbai', 'New Delhi', 'Chennai', 'Hubballi-Dharwad District')
           OR drop_name IN ('Mysuru District', 'Pune', 'Jaipur', 'Agra District', 'Vellore District', 'Puducherry', 'Vijayawada (NTR District)')
      );
      DELETE FROM rides
      WHERE vehicle_type = 'auto'
         OR city IN ('Bengaluru', 'Mumbai', 'Delhi NCR')
         OR pickup_name IN ('Bengaluru', 'Mumbai', 'New Delhi', 'Chennai', 'Hubballi-Dharwad District')
         OR drop_name IN ('Mysuru District', 'Pune', 'Jaipur', 'Agra District', 'Vellore District', 'Puducherry', 'Vijayawada (NTR District)');
    `);
  }

  const localTelanganaCnt = db
    .prepare("SELECT COUNT(*) AS cnt FROM rides WHERE trip_scope = 'local'")
    .get();

  if (localTelanganaCnt.cnt < 8) {
    if (localTelanganaCnt.cnt > 0) {
      db.exec(`
        DELETE FROM messages WHERE ride_id IN (SELECT id FROM rides WHERE trip_scope = 'local');
        DELETE FROM bookings WHERE ride_id IN (SELECT id FROM rides WHERE trip_scope = 'local');
        DELETE FROM rides WHERE trip_scope = 'local';
      `);
    }
    const insertLocal = db.prepare(`
      INSERT INTO rides (
        host_user_id, city, trip_scope, vehicle_type, vehicle_model, vehicle_plate,
        pickup_name, pickup_lat, pickup_lng, drop_name, drop_lat, drop_lng,
        departure_label, seats_total, seats_available, distance_km, competitor_fare,
        price_per_seat, gender_preference, verified_only, notes, status
      ) VALUES (?, ?, 'local', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'open')
    `);

    const localSeeds = [
      // Hyderabad
      [2, 'Hyderabad', 'car', 'Honda City (White)', 'TS 09 EX 5412', 'Secunderabad Junction', 17.4344, 78.5013, 'Hitech City (Cyber Towers)', 17.4504, 78.3808, 'In 8 mins', 3, 2, 'AC Car · Begumpet–Jubilee Hills flyover · UPI accepted', 'any'],
      [3, 'Hyderabad', 'cab', 'Maruti Dzire (Silver)', 'TS 08 UB 4421', 'Kukatpally (KPHB Metro)', 17.4948, 78.3996, 'Gachibowli (Financial Dist)', 17.4169, 78.3424, 'In 10 mins', 3, 2, 'Direct Kondapur ORR corridor · Verified women preferred', 'female_preferred'],
      [4, 'Hyderabad', 'bike', 'Yamaha FZ-S V4', 'TS 07 MK 1982', 'Madhapur (Durgam Cheruvu)', 17.4375, 78.3982, 'Banjara Hills (Rd No. 12)', 17.4126, 78.4400, 'Leaving now', 1, 1, 'Sanitized extra helmet included · Fast ride', 'any'],
      [5, 'Hyderabad', 'car', 'Tata Nexon EV', 'TS 09 EV 2026', 'LB Nagar Metro', 17.3457, 78.5522, 'Shamshabad (RGIA Airport)', 17.2403, 78.4294, 'In 15 mins', 3, 3, 'ORR direct to Airport · Boot space for luggage', 'any'],
      [6, 'Hyderabad', 'bike', 'Royal Enfield Hunter 350', 'TS 10 RE 6110', 'Ameerpet Metro', 17.4375, 78.4483, 'Hitech City (Cyber Towers)', 17.4504, 78.3808, 'In 6 mins', 1, 1, 'Extra ISI helmet ready · Beat Metro rush', 'any'],
      [2, 'Hyderabad', 'cab', 'Toyota Etios (White)', 'TS 09 TX 8821', 'Uppal Metro', 17.4018, 78.5602, 'Secunderabad Junction', 17.4344, 78.5013, 'In 12 mins', 3, 2, 'Tarnaka–Mettuguda direct · 15% cheaper', 'any'],

      // Warangal
      [3, 'Warangal', 'car', 'Hyundai i20 (Blue)', 'TS 03 AB 4110', 'Hanamkonda Chowrasta', 18.0072, 79.5584, 'Kazipet Railway Junction', 17.9784, 79.5050, 'In 10 mins', 3, 2, 'Via NIT Warangal · AC on', 'any'],
      [4, 'Warangal', 'bike', 'TVS Apache RTR 160', 'TS 03 BK 2291', 'NIT Warangal Campus', 17.9835, 79.5308, 'Warangal Fort & Bus Stand', 17.9689, 79.5941, 'Leaving now', 1, 1, 'Extra helmet ready', 'any'],

      // Karimnagar
      [5, 'Karimnagar', 'car', 'Maruti Baleno (White)', 'TS 02 CR 7721', 'Karimnagar Bus Station', 18.4386, 79.1288, 'Lower Manair Dam', 18.3991, 79.1380, 'In 15 mins', 3, 2, 'Smooth bypass route', 'any'],

      // Nizamabad
      [6, 'Nizamabad', 'car', 'Kia Sonet (Grey)', 'TS 16 NZ 3091', 'Nizamabad Bus Stand', 18.6725, 78.0941, 'Dichpally NH44', 18.5877, 78.1652, 'In 12 mins', 3, 2, 'NH44 quick drop', 'any'],

      // Khammam
      [2, 'Khammam', 'cab', 'Maruti Dzire (White)', 'TS 04 KM 5582', 'Khammam Railway Station', 17.2512, 80.1456, 'Lakaram Tank Bund', 17.2625, 80.1652, 'In 9 mins', 3, 2, 'Direct city link', 'any'],
    ];

    for (const r of localSeeds) {
      const [
        hostId,
        city,
        vType,
        vModel,
        vPlate,
        pName,
        pLat,
        pLng,
        dName,
        dLat,
        dLng,
        dep,
        sTotal,
        sAvail,
        notes,
        gPref,
      ] = r;
      const dist = calculateDistanceKm(pLat, pLng, dLat, dLng);
      const fares = estimateFares(dist, vType);
      insertLocal.run(
        hostId,
        city,
        vType,
        vModel,
        vPlate,
        pName,
        pLat,
        pLng,
        dName,
        dLat,
        dLng,
        dep,
        sTotal,
        sAvail,
        dist,
        fares.competitorFare,
        fares.onTheGoFare,
        gPref,
        notes
      );
    }
  }

  const intercityCnt = db
    .prepare("SELECT COUNT(*) AS cnt FROM rides WHERE trip_scope = 'intercity'")
    .get();
  if (intercityCnt.cnt < 5) {
    if (intercityCnt.cnt > 0) {
      db.exec(`
        DELETE FROM messages WHERE ride_id IN (SELECT id FROM rides WHERE trip_scope = 'intercity');
        DELETE FROM bookings WHERE ride_id IN (SELECT id FROM rides WHERE trip_scope = 'intercity');
        DELETE FROM rides WHERE trip_scope = 'intercity';
      `);
    }
    const insertIntercity = db.prepare(`
      INSERT INTO rides (
        host_user_id, city, trip_scope, vehicle_type, vehicle_model, vehicle_plate,
        pickup_name, pickup_lat, pickup_lng, drop_name, drop_lat, drop_lng,
        departure_label, seats_total, seats_available, distance_km, competitor_fare,
        price_per_seat, gender_preference, verified_only, notes, status
      ) VALUES (?, 'Intercity', 'intercity', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'open')
    `);

    const telanganaDistrictSeeds = [
      [2, 'car', 'Mahindra XUV700 (Navy)', 'TS 09 XW 8100', 'Hyderabad', 17.3850, 78.4867, 'Warangal District', 17.9689, 79.5941, 'Today, 5:30 PM', 4, 3, 'NH163 via Yadadri & Jangaon · UPI accepted', 'any'],
      [3, 'cab', 'Toyota Innova Crysta', 'TS 08 IN 4509', 'Hyderabad', 17.3850, 78.4867, 'Karimnagar District', 18.4386, 79.1288, 'Today, 6:15 PM', 4, 3, 'Rajiv Rahadari via Siddipet · AC SUV split', 'female_preferred'],
      [6, 'car', 'Tata Harrier (White)', 'TS 09 HR 2026', 'Hyderabad', 17.3850, 78.4867, 'Nizamabad District', 18.6725, 78.0941, 'Tomorrow, 7:00 AM', 3, 2, 'NH44 Express via Medchal & Kamareddy', 'any'],
      [5, 'car', 'Hyundai Creta (Silver)', 'TS 07 CR 6621', 'Hyderabad', 17.3850, 78.4867, 'Khammam District', 17.2473, 80.1514, 'Today, 6:45 PM', 3, 2, 'NH65 via Suryapet · FastTag toll included', 'any'],
      [4, 'bike', 'Royal Enfield Himalayan', 'TS 09 HM 9921', 'Hyderabad', 17.3850, 78.4867, 'Yadadri Bhuvanagiri', 17.5150, 78.8886, 'Tomorrow, 6:00 AM', 1, 1, 'Temple highway morning ride · Extra helmet', 'any'],
      [2, 'car', 'Honda Elevate (Grey)', 'TS 06 EL 3318', 'Hyderabad', 17.3850, 78.4867, 'Mahabubnagar District', 16.7488, 78.0035, 'Today, 5:00 PM', 3, 2, 'NH44 via Shamshabad & Shadnagar', 'any'],
      [6, 'cab', 'Maruti Ertiga (White)', 'TS 05 ER 7740', 'Hyderabad', 17.3850, 78.4867, 'Nalgonda District', 17.0575, 79.2690, 'Tomorrow, 8:00 AM', 4, 3, 'Choutuppal–Narketpally route · Comfortable seats', 'any'],
      [3, 'car', 'Skoda Slavia (Blue)', 'TS 03 SL 2190', 'Warangal District', 17.9689, 79.5941, 'Karimnagar District', 18.4386, 79.1288, 'Today, 4:30 PM', 3, 2, 'Huzurabad corridor · 15% cheaper than cabs', 'any'],
      [5, 'car', 'Kia Seltos (White)', 'TS 16 KS 5510', 'Nizamabad District', 18.6725, 78.0941, 'Adilabad District', 19.6641, 78.5320, 'Tomorrow, 6:30 AM', 3, 2, 'NH44 via Nirmal · Smooth highway ride', 'any'],
      [2, 'cab', 'Toyota Etios (White)', 'TS 04 ET 4211', 'Khammam District', 17.2473, 80.1514, 'Bhadradri Kothagudem', 17.5544, 80.6197, 'Today, 6:00 PM', 3, 2, 'Direct Paloncha–Kothagudem route', 'any'],
      [4, 'car', 'Maruti Brezza (Silver)', 'TS 22 BR 1104', 'Karimnagar District', 18.4386, 79.1288, 'Mancherial District', 18.8679, 79.4639, 'Tomorrow, 7:30 AM', 3, 2, 'Via Peddapalli & Godavarikhani', 'any'],
    ];

    for (const r of telanganaDistrictSeeds) {
      const [
        hostId,
        vType,
        vModel,
        vPlate,
        pName,
        pLat,
        pLng,
        dName,
        dLat,
        dLng,
        dep,
        sTotal,
        sAvail,
        notes,
        gPref,
      ] = r;
      const dist = calculateDistanceKm(pLat, pLng, dLat, dLng);
      const fares = estimateFares(dist, vType);
      insertIntercity.run(
        hostId,
        vType,
        vModel,
        vPlate,
        pName,
        pLat,
        pLng,
        dName,
        dLat,
        dLng,
        dep,
        sTotal,
        sAvail,
        dist,
        fares.competitorFare,
        fares.onTheGoFare,
        gPref,
        notes
      );
    }
  }
}

seedDatabase();
