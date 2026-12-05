import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { pool, testConnection } from './db.js';

const app = express();
const port = Number(process.env.PORT || 4000);
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim());

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const isValidDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
const jwtSecret = process.env.JWT_SECRET || 'local-development-secret-change-before-deploying';
const qrEncryptionKey = createHash('sha256').update(process.env.QR_SECRET || jwtSecret).digest();
const adminWhatsappNumber = process.env.ADMIN_WHATSAPP_NUMBER || '6281367285893';
function createCheckInToken(booking) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', qrEncryptionKey, iv);
  const payload = JSON.stringify({
    bookingId: Number(booking.id),
    voucherCode: `SRMP-${String(booking.id).padStart(6, '0')}`,
    userId: Number(booking.userId),
    customerName: booking.customerName,
    spotId: Number(booking.spotId),
    date: booking.date,
    startTime: String(booking.startTime).slice(0, 5),
    endTime: String(booking.endTime).slice(0, 5),
    nonce: randomBytes(16).toString('hex')
  });
  const ciphertext = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  return `SRMPQR1.${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${ciphertext.toString('base64url')}`;
}

function decryptCheckInToken(token) {
  const [version, encodedIv, encodedTag, encodedPayload, ...rest] = String(token).split('.');
  if (version !== 'SRMPQR1' || !encodedIv || !encodedTag || !encodedPayload || rest.length) {
    throw new Error('QR check-in tidak valid.');
  }
  const decipher = createDecipheriv('aes-256-gcm', qrEncryptionKey, Buffer.from(encodedIv, 'base64url'));
  decipher.setAuthTag(Buffer.from(encodedTag, 'base64url'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(encodedPayload, 'base64url')),
    decipher.final()
  ]).toString('utf8');
  return JSON.parse(plaintext);
}
const defaultPaymentDetails = {
  bank_bca: { destination: '8275109482', accountName: 'SerumpunSpot Babel' },
  bank_bri: { destination: '011401004829503', accountName: 'SerumpunSpot Babel' },
  bank_bni: { destination: '1482904712', accountName: 'SerumpunSpot Babel' },
  bank_mandiri: { destination: '1130014829104', accountName: 'SerumpunSpot Babel' },
  bank_sumselbabel: { destination: '1400904821', accountName: 'SerumpunSpot Babel' },
  wallet_dana: { destination: '081367285893', accountName: 'SerumpunSpot' },
  wallet_ovo: { destination: '081367285893', accountName: 'SerumpunSpot' },
  wallet_gopay: { destination: '081367285893', accountName: 'SerumpunSpot' },
  wallet_shopeepay: { destination: '081367285893', accountName: 'SerumpunSpot' }
};
const configuredPaymentMethods = [
  {
    id: 'qris', group: 'QRIS', label: 'QRIS All Payment',
    description: 'NMID ID1026008943210 · a.n. SerumpunSpot Babel. QR pembayaran belum tersedia; pilih transfer atau e-wallet.',
    destination: process.env.PAYMENT_QRIS_DESTINATION || 'ID1026008943210',
    accountName: process.env.PAYMENT_QRIS_MERCHANT || 'SerumpunSpot Babel',
    imageUrl: '',
    configured: false
  },
  ...[
    ['bca', 'BCA'], ['bri', 'BRI'], ['bni', 'BNI'], ['mandiri', 'Mandiri'], ['sumselbabel', 'Bank Sumsel Babel']
  ].map(([id, label]) => ({
    id: `bank_${id}`, group: 'Transfer Bank', label: `Transfer ${label}`,
    description: 'Virtual Account / transfer bank.',
    destination: process.env[`PAYMENT_${id.toUpperCase()}_ACCOUNT`] || defaultPaymentDetails[`bank_${id}`].destination,
    accountName: process.env[`PAYMENT_${id.toUpperCase()}_NAME`] || defaultPaymentDetails[`bank_${id}`].accountName
  })),
  ...[
    ['dana', 'DANA'], ['ovo', 'OVO'], ['gopay', 'GoPay'], ['shopeepay', 'ShopeePay']
  ].map(([id, label]) => ({
    id: `wallet_${id}`, group: 'E-Wallet', label,
    description: `Pembayaran ${label}.`,
    destination: process.env[`PAYMENT_${id.toUpperCase()}_NUMBER`] || defaultPaymentDetails[`wallet_${id}`].destination,
    accountName: process.env[`PAYMENT_${id.toUpperCase()}_NAME`] || defaultPaymentDetails[`wallet_${id}`].accountName
  })),
  {
    id: 'cash', group: 'Bayar di Tempat', label: 'Bayar di Tempat / Cash On Location',
    description: 'Bayar langsung di kasir lokasi dengan menunjukkan kode E-Voucher.',
    destination: 'Pembayaran langsung di kasir lokasi; tunjukkan kode E-Voucher.',
    accountName: '', configured: true
  }
].map((method) => ({
  ...method,
  configured: method.configured ?? Boolean(method.destination && (method.id === 'qris' || method.accountName))
}));
const paymentMethodById = new Map(configuredPaymentMethods.map((method) => [method.id, method]));
const paymentMethodFromNote = (note) => String(note || '').match(/\[Metode:\s*(.+?)\s*-\s*Menunggu Verifikasi Admin\]/i)?.[1] || null;
const paymentStatusFor = (status, note) => {
  if (['terkonfirmasi', 'selesai'].includes(status)) return 'paid';
  if (status === 'dibatalkan') return 'cancelled';
  if (paymentMethodFromNote(note)) return 'awaiting_verification';
  if (status === 'patungan_berjalan') return 'split_open';
  return 'waiting';
};
const requireAuth = (req, res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
  try {
    req.user = jwt.verify(token, jwtSecret);
    next();
  } catch {
    res.status(401).json({ error: 'Sesi tidak valid atau sudah berakhir. Silakan masuk kembali.' });
  }
};
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'Akses tidak diizinkan untuk akun ini.' });
  next();
};

app.get('/api/health', asyncRoute(async (_req, res) => {
  try {
    await testConnection();
    res.json({ ok: true, database: 'connected', service: 'SerumpunSpot API' });
  } catch (error) {
    res.status(503).json({ ok: false, database: 'disconnected', error: error.message });
  }
}));

app.get('/api/payment-methods', (_req, res) => {
  res.json({ adminWhatsappNumber, methods: configuredPaymentMethods });
});

app.get('/api/categories', asyncRoute(async (_req, res) => {
  const [rows] = await pool.query('SELECT category_id id, category_name name, icon_slug icon, description FROM categories ORDER BY category_id');
  res.json(rows);
}));

app.get('/api/clusters', asyncRoute(async (_req, res) => {
  const [rows] = await pool.query(`SELECT cluster_id id, nama_kampus name, singkatan, alamat_kampus address,
    ST_Longitude(koordinat) longitude, ST_Latitude(koordinat) latitude
    FROM kampus_clusters
    ORDER BY FIELD(cluster_id, 1, 2, 3, 4, 5, 6, 10, 9, 7, 8, 11, 14, 13, 12)`);
  res.json(rows);
}));

app.get('/api/regions', asyncRoute(async (_req, res) => {
  const [rows] = await pool.query(`SELECT wilayah_id id, kabupaten_kota city, kecamatan district,
    ST_AsGeoJSON(batas_wilayah) geometry FROM wilayah_babel ORDER BY wilayah_id`);
  res.json(rows.map((region) => ({
    ...region,
    geometry: typeof region.geometry === 'string' ? JSON.parse(region.geometry) : region.geometry
  })));
}));

const spotSelect = `
  SELECT s.spot_id id, s.spot_name name, s.description, s.address,
         s.price_per_hour price, s.capacity, s.facilities_json facilities,
         s.category_id categoryId, c.category_name category,
         m.business_name business, w.kabupaten_kota city, w.kecamatan district,
         ST_Longitude(s.koordinat) longitude, ST_Latitude(s.koordinat) latitude,
         COALESCE(AVG(r.rating), 4.8) rating, COALESCE(AVG(r.wifi_score), 4.5) wifi,
         COUNT(DISTINCT r.review_id) reviewCount,
         (SELECT image_path FROM spot_images WHERE spot_id = s.spot_id ORDER BY image_id LIMIT 1) imagePath
  FROM spots s
  JOIN categories c ON c.category_id = s.category_id
  JOIN mitra_owners m ON m.mitra_id = s.mitra_id
  JOIN wilayah_babel w ON w.wilayah_id = s.wilayah_id
  LEFT JOIN spot_reviews r ON r.spot_id = s.spot_id
`;

app.get('/api/spots', asyncRoute(async (req, res) => {
  const { category, q, lat, lng, radius, clusterId, priceRange, capacity, facilities, sort, date } = req.query;
  const where = ['s.is_active = 1'];
  const params = {};
  if (category) {
    where.push('s.category_id = :category');
    params.category = Number(category);
  }
  if (q) {
    where.push('(s.spot_name LIKE :query OR s.address LIKE :query OR c.category_name LIKE :query)');
    params.query = `%${String(q).slice(0, 100)}%`;
  }
  if (Number(clusterId) > 0) {
    where.push(`ST_Distance_Sphere(s.koordinat,
      (SELECT koordinat FROM kampus_clusters WHERE cluster_id = :clusterId)) <= 15000`);
    params.clusterId = Number(clusterId);
  }
  if (priceRange === 'free') where.push('s.price_per_hour = 0');
  if (priceRange === 'under50') where.push('s.price_per_hour > 0 AND s.price_per_hour < 50000');
  if (priceRange === '50to100') where.push('s.price_per_hour BETWEEN 50000 AND 100000');
  if (priceRange === 'over100') where.push('s.price_per_hour > 100000');
  if (capacity === '2to5') where.push('s.capacity BETWEEN 2 AND 5');
  if (capacity === '6to15') where.push('s.capacity BETWEEN 6 AND 15');
  if (capacity === 'over20') where.push('s.capacity > 20');
  const facilityExpressions = {
    wifi_fast: `(JSON_EXTRACT(s.facilities_json, '$.wifi') = true
      OR CAST(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.wifi_speed_mbps')) AS UNSIGNED) >= 50
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.wifi')), '')) LIKE '%wifi%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.wifi')), '')) LIKE '%wi-fi kencang%'
      OR EXISTS (SELECT 1 FROM spot_reviews wr WHERE wr.spot_id = s.spot_id AND wr.wifi_score >= 4))`,
    plugs: `(JSON_EXTRACT(s.facilities_json, '$.colokan_banyak') = true
      OR JSON_EXTRACT(s.facilities_json, '$.colokan') = true
      OR JSON_EXTRACT(s.facilities_json, '$.stopkontak') = true
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.colokan')), '')) LIKE '%colokan%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.colokan')), '')) LIKE '%stopkontak%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.colokan_banyak')), '')) LIKE '%colokan%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.stopkontak')), '')) LIKE '%stopkontak%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.stopkontak')), '')) LIKE '%colokan%')`,
    ac: `(JSON_EXTRACT(s.facilities_json, '$.ac') = true
      OR JSON_EXTRACT(s.facilities_json, '$.full_ac') = true
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.ac')), '')) LIKE '%full ac%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.full_ac')), '')) LIKE '%full ac%')`,
    projector: `(JSON_EXTRACT(s.facilities_json, '$.proyektor') = true
      OR JSON_EXTRACT(s.facilities_json, '$.projector') = true
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.proyektor')), '')) LIKE '%proyektor%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.projector')), '')) LIKE '%projector%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.proyektor')), '')) LIKE '%lcd%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.projector')), '')) LIKE '%lcd%')`,
    night: `(JSON_EXTRACT(s.facilities_json, '$.buka_malam') = true
      OR JSON_EXTRACT(s.facilities_json, '$.malam') = true
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.buka_malam')), '')) LIKE '%malam%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.buka_malam')), '')) LIKE '%24 jam%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.buka_malam')), '')) LIKE '%22:00%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.malam')), '')) LIKE '%malam%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.jam_operasional')), '')) LIKE '%22:00%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.jam_operasional')), '')) LIKE '%24 jam%')`,
    ktm: `(JSON_EXTRACT(s.facilities_json, '$.harga_mahasiswa') = true
      OR JSON_EXTRACT(s.facilities_json, '$.promo_ktm') = true
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.harga_mahasiswa')), '')) LIKE '%diskon ktm%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.promo_ktm')), '')) LIKE '%promo ktm%'
      OR LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.facilities_json, '$.promo_ktm')), '')) LIKE '%diskon ktm%')`
  };
  const selectedFacilities = String(facilities || '').split(',').filter((item) => Object.hasOwn(facilityExpressions, item));
  selectedFacilities.forEach((facility) => where.push(facilityExpressions[facility]));
  let distanceField = '';
  if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
    distanceField = `, ST_Distance_Sphere(s.koordinat, ST_GeomFromText(CONCAT('POINT(', :lng, ' ', :lat, ')'), 4326, 'axis-order=long-lat')) distanceMeters`;
    params.lat = Number(lat);
    params.lng = Number(lng);
    if (Number(radius) > 0) where.push(`ST_Distance_Sphere(s.koordinat, ST_GeomFromText(CONCAT('POINT(', :lng, ' ', :lat, ')'), 4326, 'axis-order=long-lat')) <= :radius`);
    if (Number(radius) > 0) params.radius = Math.min(Number(radius), 100000);
  } else if (sort === 'distance' && Number(clusterId) > 0) {
    distanceField = `, ST_Distance_Sphere(s.koordinat,
      (SELECT koordinat FROM kampus_clusters WHERE cluster_id = :clusterId)) distanceMeters`;
  }
  const orderBy = sort === 'price_asc' ? 'price ASC, s.spot_id'
    : sort === 'rating_desc' ? 'rating DESC, s.spot_id'
      : distanceField && sort === 'distance' ? 'distanceMeters ASC, s.spot_id'
        : 's.spot_id';
  const [rows] = await pool.query(
    `${spotSelect.replace('FROM spots s', ` ${distanceField} FROM spots s`)} WHERE ${where.join(' AND ')} GROUP BY s.spot_id ORDER BY ${orderBy}`,
    params
  );
  const result = rows.map((spot) => ({
    ...spot,
    price: Number(spot.price),
    rating: Number(spot.rating),
    wifi: Number(spot.wifi),
    longitude: Number(spot.longitude),
    latitude: Number(spot.latitude),
    distanceKm: spot.distanceMeters == null ? null : Number(spot.distanceMeters) / 1000,
    facilities: typeof spot.facilities === 'string' ? JSON.parse(spot.facilities) : spot.facilities
  }));
  if (sort === 'availability_desc' && result.length) {
    const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))
      ? date
      : (await pool.query('SELECT DATE_FORMAT(CURRENT_DATE, "%Y-%m-%d") today'))[0][0].today;
    const [booked] = await pool.query(`SELECT spot_id spotId, start_time startTime, end_time endTime
      FROM bookings WHERE booking_date = :date
      AND status <> 'dibatalkan' AND (status <> 'selesai' OR booking_date >= CURRENT_DATE)
      AND spot_id IN (:spotIds)`, { date: targetDate, spotIds: result.map((spot) => Number(spot.id)) });
    const [[clock]] = await pool.query('SELECT DATE_FORMAT(CURRENT_DATE, "%Y-%m-%d") today, TIME_FORMAT(CURRENT_TIME, "%H:%i") currentTime');
    const toMinutes = (value) => Number(String(value).slice(0, 2)) * 60 + Number(String(value).slice(3, 5));
    const slots = Array.from({ length: 14 }, (_, index) => 8 * 60 + index * 60)
      .filter((start) => targetDate > clock.today || (targetDate === clock.today && start > toMinutes(clock.currentTime)));
    const counts = new Map(result.map((spot) => [Number(spot.id), slots.filter((start) =>
      !booked.some((booking) => Number(booking.spotId) === Number(spot.id) &&
        toMinutes(booking.startTime) < start + 60 && toMinutes(booking.endTime) > start)
    ).length]));
    result.sort((first, second) => counts.get(Number(second.id)) - counts.get(Number(first.id)));
  }
  res.json(result);
}));

app.get('/api/spots/:id', asyncRoute(async (req, res) => {
  const [rows] = await pool.query(`${spotSelect} WHERE s.spot_id = :id AND s.is_active = 1 GROUP BY s.spot_id`, { id: Number(req.params.id) });
  if (!rows.length) return res.status(404).json({ error: 'Spot tidak ditemukan.' });
  const [images] = await pool.query('SELECT image_path path, image_type type FROM spot_images WHERE spot_id = :id', { id: Number(req.params.id) });
  const [reviews] = await pool.query('SELECT r.rating, r.wifi_score wifi, r.comment, u.full_name name FROM spot_reviews r JOIN users u ON u.user_id = r.user_id WHERE r.spot_id = :id ORDER BY r.created_at DESC LIMIT 10', { id: Number(req.params.id) });
  res.json({ ...rows[0], price: Number(rows[0].price), longitude: Number(rows[0].longitude), latitude: Number(rows[0].latitude), facilities: typeof rows[0].facilities === 'string' ? JSON.parse(rows[0].facilities) : rows[0].facilities, images, reviews });
}));

async function getSlotStatuses(spotId, date) {
  const [bookings] = await pool.query(`SELECT booking_id id, start_time startTime, end_time endTime,
    booking_type type, status, split_code splitCode FROM bookings
    WHERE spot_id = :spotId AND booking_date = :date
      AND status <> 'dibatalkan' AND (status <> 'selesai' OR booking_date >= CURRENT_DATE)`,
  { spotId, date });
  const [[clock]] = await pool.query('SELECT DATE_FORMAT(CURRENT_DATE, "%Y-%m-%d") today, TIME_FORMAT(CURRENT_TIME, "%H:%i") currentTime');
  const toMinutes = (time) => Number(String(time).slice(0, 2)) * 60 + Number(String(time).slice(3, 5));
  const slots = Array.from({ length: 14 }, (_, index) => {
    const start = 8 * 60 + index * 60;
    const time = `${String(Math.floor(start / 60)).padStart(2, '0')}:00`;
    const end = start + 60;
    const booking = bookings.find((item) => toMinutes(item.startTime) < end && toMinutes(item.endTime) > start);
    const passed = date < clock.today || (date === clock.today && start <= toMinutes(clock.currentTime));
    const status = passed ? 'passed'
      : booking?.type === 'patungan_mahasiswa' && booking.status === 'patungan_berjalan' ? 'open_split'
        : booking ? 'booked' : 'available';
    return {
      time,
      status,
      available: status === 'available',
      canJoin: status === 'open_split',
      bookingId: booking && status === 'open_split' ? Number(booking.id) : null,
      splitCode: booking && status === 'open_split' ? booking.splitCode : null,
      label: status === 'open_split' ? 'Slot Patungan Terbuka'
        : status === 'booked' ? 'Terisi / Sudah Dibooking'
          : status === 'passed' ? 'Jam Terlewat' : 'Tersedia'
    };
  });
  return slots;
}

app.get('/api/spots/:id/slots', asyncRoute(async (req, res) => {
  const { date } = req.query;
  if (!isValidDate(date)) return res.status(400).json({ error: 'Tanggal harus menggunakan format YYYY-MM-DD yang valid.' });
  const spotId = Number(req.params.id);
  if (!Number.isInteger(spotId) || spotId < 1) return res.status(400).json({ error: 'ID spot tidak valid.' });
  const [[spot]] = await pool.query('SELECT spot_id FROM spots WHERE spot_id = :spotId AND is_active = 1', { spotId });
  if (!spot) return res.status(404).json({ error: 'Spot tidak ditemukan.' });
  res.json({ date, slots: await getSlotStatuses(spotId, date) });
}));

app.get('/api/spots/:id/availability', asyncRoute(async (req, res) => {
  const { date } = req.query;
  if (!isValidDate(date)) return res.status(400).json({ error: 'Tanggal harus menggunakan format YYYY-MM-DD yang valid.' });
  const spotId = Number(req.params.id);
  const [[spot]] = await pool.query('SELECT spot_id FROM spots WHERE spot_id = :spotId AND is_active = 1', { spotId });
  if (!spot) return res.status(404).json({ error: 'Spot tidak ditemukan.' });
  const slots = await getSlotStatuses(spotId, date);
  res.json({ date, slots: slots.filter((slot) => ['15:00', '16:00', '19:00'].includes(slot.time)).map((slot) => ({ ...slot, available: slot.status === 'available' })) });
}));

app.get('/api/ads', asyncRoute(async (_req, res) => {
  const [rows] = await pool.query(`SELECT ad_id id, business_name business, service_type type, item_name item,
    price, description, phone_number phone, ST_Longitude(location) longitude, ST_Latitude(location) latitude
    FROM geo_ads WHERE is_active = 1 ORDER BY ad_id`);
  res.json(rows.map((row) => ({ ...row, price: Number(row.price), longitude: Number(row.longitude), latitude: Number(row.latitude) })));
}));

app.get('/api/vouchers', asyncRoute(async (_req, res) => {
  const [rows] = await pool.query('SELECT voucher_id id, merchant_name merchant, title, ktm_only ktmOnly, points_required points, quota FROM vouchers ORDER BY voucher_id');
  res.json(rows);
}));

app.post('/api/demo-login', asyncRoute(async (req, res) => {
  if ((process.env.DEMO_MODE || 'true') !== 'true') return res.status(403).json({ error: 'Mode demo dinonaktifkan.' });
  const idsByRole = { admin: 1, mitra: 2, mahasiswa: 4, umum: 5 };
  const userId = idsByRole[req.body.role];
  if (!userId) return res.status(400).json({ error: 'Role demo tidak dikenal.' });
  const [rows] = await pool.query('SELECT user_id id, full_name name, email, role, points, nim_ktm_verified verified FROM users WHERE user_id = :userId', { userId });
  if (!rows.length) return res.status(503).json({ error: 'Akun demo tidak tersedia. Impor database seed terlebih dahulu.' });
  const user = rows[0];
  res.json({ ...user, token: jwt.sign({ id: user.id, role: user.role }, jwtSecret, { expiresIn: '8h' }) });
}));

app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const fullName = String(req.body.full_name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const phoneNumber = String(req.body.phone_number || '').trim();
  const role = req.body.role;
  const clusterId = req.body.cluster_id == null || req.body.cluster_id === '' ? null : Number(req.body.cluster_id);
  if (fullName.length < 2 || fullName.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150 ||
      password.length < 8 || password.length > 72 ||
      phoneNumber.length < 6 || phoneNumber.length > 20 ||
      !['mahasiswa', 'umum'].includes(role) ||
      (clusterId !== null && (!Number.isInteger(clusterId) || clusterId < 1))) {
    return res.status(400).json({ error: 'Data pendaftaran tidak valid. Pastikan semua kolom terisi dan kata sandi minimal 8 karakter.' });
  }
  if (clusterId !== null) {
    const [[cluster]] = await pool.query('SELECT cluster_id FROM kampus_clusters WHERE cluster_id = :clusterId', { clusterId });
    if (!cluster) return res.status(400).json({ error: 'Klaster kampus tidak ditemukan.' });
  }
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const [result] = await pool.query(`INSERT INTO users
      (cluster_id, full_name, email, password, phone_number, nim_ktm_verified, points, role)
      VALUES (:clusterId, :fullName, :email, :password, :phoneNumber, 0, 0, :role)`,
    { clusterId, fullName, email, password: passwordHash, phoneNumber, role });
    const user = { id: result.insertId, name: fullName, email, role, points: 0, verified: 0 };
    return res.status(201).json({ ...user, token: jwt.sign({ id: user.id, role: user.role }, jwtSecret, { expiresIn: '8h' }) });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email tersebut sudah terdaftar.' });
    throw error;
  }
}));

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
  const [[user]] = await pool.query(`SELECT user_id id, full_name name, email, password, role, points,
    nim_ktm_verified verified FROM users WHERE email = :email LIMIT 1`, { email });
  if (!user || !await bcrypt.compare(password, user.password)) {
    return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
  }
  const { password: _password, ...userData } = user;
  res.json({ ...userData, token: jwt.sign({ id: user.id, role: user.role }, jwtSecret, { expiresIn: '8h' }) });
}));

app.get('/api/splits', asyncRoute(async (_req, res) => {
  const [rows] = await pool.query(`SELECT b.booking_id id, b.spot_id spotId, s.spot_name spot, s.category_id categoryId,
    c.category_name category, s.capacity maxParticipants, DATE_FORMAT(b.booking_date, '%Y-%m-%d') date, b.start_time startTime,
    b.end_time endTime, b.total_price total, b.split_code splitCode, COUNT(sp.split_id) participants
    FROM bookings b JOIN spots s ON s.spot_id = b.spot_id
    JOIN categories c ON c.category_id = s.category_id
    LEFT JOIN split_payments sp ON sp.booking_id = b.booking_id
    WHERE b.booking_type = 'patungan_mahasiswa' AND b.status = 'patungan_berjalan'
      AND s.category_id IN (1, 2, 3, 5)
      AND (b.booking_date > CURRENT_DATE OR (b.booking_date = CURRENT_DATE AND b.start_time > CURRENT_TIME))
    GROUP BY b.booking_id
    HAVING participants < maxParticipants
    ORDER BY b.booking_date, b.start_time`);
  res.json(rows.map((row) => ({
    ...row,
    total: Number(row.total),
    participants: Number(row.participants),
    maxParticipants: Number(row.maxParticipants),
    remaining: Math.max(0, Number(row.maxParticipants) - Number(row.participants)),
    perPerson: Math.ceil(Number(row.total) / Number(row.maxParticipants)) + 1000
  })));
}));

app.post('/api/splits/:id/join', requireAuth, asyncRoute(async (req, res) => {
  const bookingId = Number(req.params.id);
  if (!Number.isInteger(bookingId) || bookingId < 1) return res.status(400).json({ error: 'ID patungan tidak valid.' });
  if (req.user.role !== 'mahasiswa') return res.status(403).json({ error: 'Patungan terbuka hanya dapat diikuti oleh akun mahasiswa.' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[booking]] = await connection.query(`SELECT b.booking_id id, b.status, b.booking_type type, b.booking_date date,
      b.total_price total, b.spot_id spotId, b.user_id ownerId, s.capacity, s.category_id categoryId, u.full_name ownerName
      FROM bookings b JOIN spots s ON s.spot_id = b.spot_id
      JOIN users u ON u.user_id = b.user_id WHERE b.booking_id = :bookingId
      AND b.booking_type = 'patungan_mahasiswa' AND s.category_id IN (1, 2, 3, 5)
      AND (b.booking_date > CURRENT_DATE OR (b.booking_date = CURRENT_DATE AND b.start_time > CURRENT_TIME))
      FOR UPDATE`,
    { bookingId });
    if (!booking || booking.status !== 'patungan_berjalan') {
      await connection.rollback();
      return res.status(404).json({ error: 'Patungan tidak tersedia atau sudah ditutup.' });
    }
    if (Number(booking.ownerId) === Number(req.user.id)) {
      await connection.rollback();
      return res.status(409).json({ error: 'Anda sudah menjadi pemesan utama patungan ini.' });
    }
    const [[alreadyJoined]] = await connection.query('SELECT split_id FROM split_payments WHERE booking_id = :bookingId AND user_id = :userId LIMIT 1', { bookingId, userId: Number(req.user.id) });
    if (alreadyJoined) {
      await connection.rollback();
      return res.status(409).json({ error: 'Anda sudah bergabung pada patungan ini.' });
    }
    const [[count]] = await connection.query('SELECT COUNT(*) total FROM split_payments WHERE booking_id = :bookingId', { bookingId });
    if (Number(count.total) >= Number(booking.capacity)) {
      await connection.rollback();
      return res.status(409).json({ error: 'Kuota patungan sudah penuh.' });
    }
    const [[participant]] = await connection.query('SELECT full_name name FROM users WHERE user_id = :userId', { userId: Number(req.user.id) });
    const amount = Math.ceil(Number(booking.total) / Number(booking.capacity));
    await connection.query(`INSERT INTO split_payments
      (booking_id, user_id, participant_name, amount, platform_fee, payment_status)
      VALUES (:bookingId, :userId, :name, :amount, 1000, 'pending')`,
    { bookingId, userId: Number(req.user.id), name: participant.name, amount });
    const splitIsFull = Number(count.total) + 1 >= Number(booking.capacity);
    const nextStatus = splitIsFull ? 'menunggu_pembayaran' : 'patungan_berjalan';
    if (splitIsFull) await connection.query("UPDATE bookings SET status = 'menunggu_pembayaran' WHERE booking_id = :bookingId", { bookingId });
    await connection.query(`INSERT INTO booking_logs (booking_id, changed_by_user_id, status, notes)
      VALUES (:bookingId, :userId, :status, :notes)`,
    {
      bookingId,
      userId: Number(req.user.id),
      status: nextStatus,
      notes: splitIsFull
        ? 'Kuota patungan penuh. Menunggu konfirmasi pembayaran dan verifikasi admin.'
        : 'Peserta bergabung melalui papan patungan terbuka.'
    });
    await connection.commit();
    res.status(201).json({ ok: true, bookingId, amount, platformFee: 1000 });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

app.get('/api/bookings', requireAuth, asyncRoute(async (req, res) => {
  const userId = Number(req.user.id);
  const adminOrPartner = ['admin', 'mitra'].includes(req.user.role);
  const scopedPartner = req.user.role === 'mitra'
    ? ' AND s.mitra_id = (SELECT mitra_id FROM mitra_owners WHERE user_id = :userId)'
    : '';
  const [rows] = await pool.query(`SELECT b.booking_id id, b.user_id userId, u.full_name customerName,
    b.spot_id spotId, s.spot_name spot, s.category_id categoryId, c.category_name category,
    (SELECT image_path FROM spot_images WHERE spot_id = s.spot_id ORDER BY image_id LIMIT 1) imagePath,
    DATE_FORMAT(b.booking_date, '%Y-%m-%d') date,
    b.start_time startTime, b.end_time endTime, b.total_price total, b.booking_type type, b.status, b.split_code splitCode,
    b.admin_note adminNote,
    EXISTS (SELECT 1 FROM spot_reviews r WHERE r.spot_id = b.spot_id AND r.user_id = b.user_id) reviewed
    FROM bookings b JOIN users u ON u.user_id = b.user_id
    JOIN spots s ON s.spot_id = b.spot_id JOIN categories c ON c.category_id = s.category_id
    WHERE ${adminOrPartner ? '1 = 1' : 'b.user_id = :userId'}${scopedPartner} ORDER BY b.booking_date DESC, b.start_time`,
    { userId });
  if (!rows.length) return res.json([]);
  const bookingIds = rows.map((row) => Number(row.id));
  const [participants] = await pool.query(`SELECT booking_id bookingId, participant_name name, amount, platform_fee platformFee,
    payment_status paymentStatus FROM split_payments WHERE booking_id IN (:bookingIds) ORDER BY split_id`,
  { bookingIds });
  const participantMap = new Map();
  participants.forEach((participant) => {
    const list = participantMap.get(Number(participant.bookingId)) || [];
    list.push({ ...participant, amount: Number(participant.amount), platformFee: Number(participant.platformFee) });
    participantMap.set(Number(participant.bookingId), list);
  });
  res.json(rows.map((row) => ({
    ...row,
    total: Number(row.total),
    paymentMethod: paymentMethodFromNote(row.adminNote),
    paymentStatus: paymentStatusFor(row.status, row.adminNote),
    participants: participantMap.get(Number(row.id)) || [],
    checkInToken: !adminOrPartner && row.status === 'terkonfirmasi' ? createCheckInToken(row) : null
  })));
}));

app.patch('/api/bookings/:id/confirm-payment', requireAuth, asyncRoute(async (req, res) => {
  const bookingId = Number(req.params.id);
  const method = paymentMethodById.get(String(req.body?.paymentMethod || ''));
  if (!Number.isInteger(bookingId) || bookingId < 1 || !method) {
    return res.status(400).json({ error: 'ID booking atau metode pembayaran tidak valid.' });
  }
  const paymentDetails = {};
  for (const [field, label] of [['payerName', 'Nama Pengirim'], ['reference', 'Referensi Transfer'], ['note', 'Catatan Pembayaran']]) {
    const value = req.body?.[field] ?? '';
    if (typeof value !== 'string' || value.length > 160) {
      return res.status(400).json({ error: `${label} harus berupa teks maksimal 160 karakter.` });
    }
    paymentDetails[field] = value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  if (!method.configured) {
    return res.status(409).json({ error: 'Tujuan pembayaran ini belum dikonfigurasi. Hubungi admin untuk detail pembayaran.' });
  }
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[booking]] = await connection.query(`SELECT booking_id id, user_id userId, status, admin_note adminNote
      FROM bookings WHERE booking_id = :bookingId FOR UPDATE`, { bookingId });
    if (!booking || Number(booking.userId) !== Number(req.user.id)) {
      await connection.rollback();
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    if (!['menunggu_pembayaran', 'patungan_berjalan'].includes(booking.status)) {
      await connection.rollback();
      return res.status(409).json({ error: 'Pembayaran hanya dapat dikonfirmasi untuk booking yang belum diproses atau dibatalkan.' });
    }
    const marker = `[Metode: ${method.label} - Menunggu Verifikasi Admin]`;
    const currentNote = String(booking.adminNote || '');
    const existingMethod = paymentMethodFromNote(currentNote);
    const noteWithoutOldMethod = currentNote.replace(/\s*\[Metode:.*? - Menunggu Verifikasi Admin\]/gi, '').trim();
    const noteWithoutOldDetails = noteWithoutOldMethod.replace(/\s*\[(?:Pengirim|Referensi Transfer|Catatan Pembayaran):[^\]]*\]/gi, '').trim();
    const detailMarkers = [
      paymentDetails.payerName && `[Pengirim: ${paymentDetails.payerName}]`,
      paymentDetails.reference && `[Referensi Transfer: ${paymentDetails.reference}]`,
      paymentDetails.note && `[Catatan Pembayaran: ${paymentDetails.note}]`
    ].filter(Boolean);
    const updatedNote = [noteWithoutOldDetails, marker, ...detailMarkers].filter(Boolean).join('\n');
    if (existingMethod === method.label && updatedNote === currentNote) {
      await connection.commit();
      return res.json({ ok: true, id: bookingId, paymentMethod: method.label, paymentStatus: 'awaiting_verification' });
    }
    await connection.query('UPDATE bookings SET admin_note = :adminNote WHERE booking_id = :bookingId',
      { bookingId, adminNote: updatedNote });
    await connection.query(`INSERT INTO booking_logs (booking_id, changed_by_user_id, status, notes)
      VALUES (:bookingId, :userId, :status, :notes)`, {
      bookingId, userId: Number(req.user.id), status: booking.status,
      notes: `Pelanggan memilih ${method.label} dan mengirim konfirmasi pembayaran. Menunggu verifikasi admin.${detailMarkers.length ? ` ${detailMarkers.join(' ')}` : ''}`
    });
    await connection.commit();
    res.json({ ok: true, id: bookingId, paymentMethod: method.label, paymentStatus: 'awaiting_verification' });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

app.patch('/api/bookings/:id/cancel', requireAuth, asyncRoute(async (req, res) => {
  const bookingId = Number(req.params.id);
  if (!Number.isInteger(bookingId) || bookingId < 1) return res.status(400).json({ error: 'ID booking tidak valid.' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[booking]] = await connection.query('SELECT booking_id id, user_id userId, status FROM bookings WHERE booking_id = :bookingId FOR UPDATE', { bookingId });
    if (!booking || Number(booking.userId) !== Number(req.user.id)) {
      await connection.rollback();
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    if (booking.status !== 'menunggu_pembayaran') {
      await connection.rollback();
      return res.status(409).json({ error: 'Pesanan hanya dapat dibatalkan saat masih menunggu pembayaran.' });
    }
    await connection.query("UPDATE bookings SET status = 'dibatalkan' WHERE booking_id = :bookingId", { bookingId });
    await connection.query(`INSERT INTO booking_logs (booking_id, changed_by_user_id, status, notes)
      VALUES (:bookingId, :userId, 'dibatalkan', 'Dibatalkan oleh pemesan sebelum pembayaran.')`,
    { bookingId, userId: Number(req.user.id) });
    await connection.commit();
    res.json({ ok: true, status: 'dibatalkan' });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

app.post('/api/spots/:id/reviews', requireAuth, asyncRoute(async (req, res) => {
  const spotId = Number(req.params.id);
  const rating = Number(req.body.rating);
  const wifiScore = req.body.wifiScore == null ? null : Number(req.body.wifiScore);
  const comment = String(req.body.comment || '').trim();
  if (!Number.isInteger(spotId) || spotId < 1 || !Number.isInteger(rating) || rating < 1 || rating > 5 ||
      (wifiScore !== null && (!Number.isInteger(wifiScore) || wifiScore < 1 || wifiScore > 5)) || comment.length > 500) {
    return res.status(400).json({ error: 'Rating, skor Wi-Fi, atau ulasan tidak valid.' });
  }
  const [[booking]] = await pool.query(`SELECT booking_id FROM bookings WHERE user_id = :userId AND spot_id = :spotId
    AND status = 'selesai' LIMIT 1`, { userId: Number(req.user.id), spotId });
  if (!booking) return res.status(403).json({ error: 'Ulasan hanya dapat ditulis setelah booking selesai.' });
  const [[existing]] = await pool.query('SELECT review_id FROM spot_reviews WHERE user_id = :userId AND spot_id = :spotId LIMIT 1',
    { userId: Number(req.user.id), spotId });
  if (existing) return res.status(409).json({ error: 'Anda sudah mengulas tempat ini.' });
  const [result] = await pool.query(`INSERT INTO spot_reviews (spot_id, user_id, rating, wifi_score, comment)
    VALUES (:spotId, :userId, :rating, :wifiScore, :comment)`,
  { spotId, userId: Number(req.user.id), rating, wifiScore, comment });
  res.status(201).json({ id: result.insertId });
}));

app.post('/api/admin/walkins', requireAuth, requireRole('admin', 'mitra'), asyncRoute(async (req, res) => {
  const { spotId, date, startTime, endTime } = req.body;
  if (!Number.isInteger(Number(spotId)) || !isValidDate(date) ||
      !/^\d{2}:\d{2}$/.test(startTime || '') || !/^\d{2}:\d{2}$/.test(endTime || '') ||
      startTime < '08:00' || endTime > '22:00' || startTime >= endTime) {
    return res.status(400).json({ error: 'Data penguncian jadwal walk-in tidak valid.' });
  }
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[spot]] = await connection.query(`SELECT s.spot_id id, s.mitra_id partnerId,
      s.price_per_hour price, m.user_id ownerUserId FROM spots s
      JOIN mitra_owners m ON m.mitra_id = s.mitra_id WHERE s.spot_id = :spotId AND s.is_active = 1 FOR UPDATE`,
      { spotId: Number(spotId) });
    if (!spot) {
      await connection.rollback();
      return res.status(404).json({ error: 'Spot tidak ditemukan.' });
    }
    if (req.user.role === 'mitra' && Number(spot.ownerUserId) !== Number(req.user.id)) {
      await connection.rollback();
      return res.status(403).json({ error: 'Mitra hanya dapat mengunci jadwal untuk spot miliknya.' });
    }
    const [[conflict]] = await connection.query(`SELECT booking_id FROM bookings WHERE spot_id = :spotId
      AND booking_date = :date AND status <> 'dibatalkan'
      AND (status <> 'selesai' OR booking_date >= CURRENT_DATE)
      AND start_time < :endTime AND end_time > :startTime LIMIT 1`,
      { spotId: Number(spotId), date, startTime, endTime });
    if (conflict) {
      await connection.rollback();
      return res.status(409).json({ error: 'Jadwal sudah terisi dan tidak dapat dikunci.' });
    }
    const minutes = (Number(endTime.slice(0, 2)) * 60 + Number(endTime.slice(3))) -
      (Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3)));
    const [result] = await connection.query(`INSERT INTO bookings
      (user_id, spot_id, booking_date, start_time, end_time, total_price, booking_type, status, admin_note)
      VALUES (:userId, :spotId, :date, :startTime, :endTime, :total, 'walkin_mitra', 'terkonfirmasi', 'Jadwal dikunci untuk walk-in mitra.')`,
      { userId: spot.ownerUserId, spotId: Number(spotId), date, startTime, endTime, total: Number(spot.price) * minutes / 60 });
    await connection.query(`INSERT INTO booking_logs (booking_id, changed_by_user_id, status, notes)
      VALUES (:bookingId, :userId, 'terkonfirmasi', 'Jadwal walk-in dikunci oleh pengelola.')`,
      { bookingId: result.insertId, userId: Number(req.user.id) });
    await connection.commit();
    res.status(201).json({ id: result.insertId, status: 'terkonfirmasi' });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

app.post('/api/bookings', requireAuth, asyncRoute(async (req, res) => {
  const { userId, spotId, date, startTime, endTime, type = 'reguler', addonIds = [] } = req.body;
  if (Number(userId) !== Number(req.user.id) || !Number.isInteger(Number(userId)) || !Number.isInteger(Number(spotId)) ||
      !isValidDate(date) || !/^\d{2}:\d{2}$/.test(startTime || '') ||
      !/^\d{2}:\d{2}$/.test(endTime || '') || startTime >= endTime ||
      startTime < '08:00' || endTime > '22:00' ||
      !['reguler', 'patungan_mahasiswa'].includes(type)) {
    return res.status(400).json({ error: 'Data pemesanan tidak valid.' });
  }
  if (type === 'patungan_mahasiswa' && req.user.role !== 'mahasiswa') {
    return res.status(403).json({ error: 'Patungan hanya tersedia untuk akun mahasiswa.' });
  }
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[spot]] = await connection.query('SELECT price_per_hour price, capacity, category_id categoryId FROM spots WHERE spot_id = :spotId AND is_active = 1 FOR UPDATE', { spotId: Number(spotId) });
    if (!spot) {
      await connection.rollback();
      return res.status(404).json({ error: 'Spot tidak ditemukan.' });
    }
    const [[today]] = await connection.query('SELECT DATE_FORMAT(CURRENT_DATE, "%Y-%m-%d") today');
    if (date < today.today || (date === today.today && startTime <= (await connection.query('SELECT TIME_FORMAT(CURRENT_TIME, "%H:%i") currentTime'))[0][0].currentTime)) {
      await connection.rollback();
      return res.status(400).json({ error: 'Jadwal yang sudah lewat tidak dapat dipesan.' });
    }
    if (type === 'patungan_mahasiswa' && (![1, 2, 3, 5].includes(Number(spot.categoryId)) || Number(spot.capacity) < 2)) {
      await connection.rollback();
      return res.status(400).json({ error: 'Tempat ini tidak mendukung patungan terbuka.' });
    }
    const [[conflict]] = await connection.query(`SELECT booking_id FROM bookings WHERE spot_id = :spotId
      AND booking_date = :date AND status <> 'dibatalkan'
      AND (status <> 'selesai' OR booking_date >= CURRENT_DATE)
      AND start_time < :endTime AND end_time > :startTime LIMIT 1`,
      { spotId: Number(spotId), date, startTime, endTime });
    if (conflict) {
      await connection.rollback();
      return res.status(409).json({ error: 'Jadwal sudah terisi. Silakan pilih slot lain.' });
    }
    const hours = (Number(endTime.slice(0, 2)) * 60 + Number(endTime.slice(3))) -
      (Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3)));
    if (!Array.isArray(addonIds) || addonIds.length > 10 || addonIds.some((id) => !Number.isInteger(Number(id)))) {
      await connection.rollback();
      return res.status(400).json({ error: 'Pilihan add-on tidak valid.' });
    }
    let addons = [];
    if (addonIds.length) {
      const [selectedAddons] = await connection.query(`SELECT ad_id id, item_name item, price FROM geo_ads
        WHERE is_active = 1 AND ad_id IN (?) AND ST_Distance_Sphere(location,
          (SELECT koordinat FROM spots WHERE spot_id = ?)) <= 3000`, [addonIds.map(Number), Number(spotId)]);
      if (selectedAddons.length !== new Set(addonIds.map(Number)).size) {
        await connection.rollback();
        return res.status(400).json({ error: 'Add-on harus aktif dan berada dalam radius 3 km dari spot.' });
      }
      addons = selectedAddons;
    }
    const basePrice = Number(spot.price) * hours / 60;
    const addonPrice = addons.reduce((sum, addon) => sum + Number(addon.price), 0);
    const price = basePrice + addonPrice;
    const splitCode = type === 'patungan_mahasiswa' ? `SRMP-${Date.now().toString(36).toUpperCase()}` : null;
    const addonNote = addons.length ? ` Add-on: ${addons.map((addon) => addon.item).join(', ')}.` : '';
    const [result] = await connection.query(`INSERT INTO bookings
      (user_id, spot_id, booking_date, start_time, end_time, total_price, booking_type, split_code, status, admin_note)
      VALUES (:userId, :spotId, :date, :startTime, :endTime, :price, :type, :splitCode, :status, :note)`,
      { userId: Number(userId), spotId: Number(spotId), date, startTime, endTime, price, type, splitCode, status: type === 'patungan_mahasiswa' ? 'patungan_berjalan' : 'menunggu_pembayaran', note: `Booking dibuat melalui SerumpunSpot.${addonNote}` });
    await connection.query('INSERT INTO booking_logs (booking_id, changed_by_user_id, status, notes) VALUES (:id, :userId, :status, :notes)',
      { id: result.insertId, userId: Number(userId), status: type === 'patungan_mahasiswa' ? 'patungan_berjalan' : 'menunggu_pembayaran', notes: 'Booking dibuat melalui SerumpunSpot.' });
    if (type === 'patungan_mahasiswa') {
      const [[owner]] = await connection.query('SELECT full_name name FROM users WHERE user_id = :userId', { userId: Number(userId) });
      await connection.query(`INSERT INTO split_payments
        (booking_id, user_id, participant_name, amount, platform_fee, payment_status)
        VALUES (:bookingId, :userId, :name, :amount, 1000, 'pending')`, {
        bookingId: result.insertId, userId: Number(userId), name: owner.name,
        amount: Math.ceil(price / Number(spot.capacity))
      });
    }
    await connection.commit();
    res.status(201).json({ id: result.insertId, total: price, splitCode, status: type === 'patungan_mahasiswa' ? 'patungan_berjalan' : 'menunggu_pembayaran' });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

app.get('/api/admin/bookings', requireAuth, requireRole('admin', 'mitra'), asyncRoute(async (req, res) => {
  const params = {};
  let partnerScope = '';
  if (req.user.role === 'mitra') {
    const [[owner]] = await pool.query('SELECT mitra_id id FROM mitra_owners WHERE user_id = :userId', { userId: req.user.id });
    if (!owner) return res.status(403).json({ error: 'Akun ini belum terhubung ke profil mitra.' });
    partnerScope = ' AND s.mitra_id = :partnerId';
    params.partnerId = Number(owner.id);
  }
  const [rows] = await pool.query(`SELECT b.booking_id id, b.user_id userId, u.full_name customerName, u.email customerEmail,
    u.phone_number customerPhone, b.spot_id spotId, s.spot_name spot, DATE_FORMAT(b.booking_date, '%Y-%m-%d') date,
    b.start_time startTime, b.end_time endTime, b.booking_type type, b.total_price total, b.status, b.admin_note adminNote,
    m.business_name partner FROM bookings b
    JOIN users u ON u.user_id = b.user_id
    JOIN spots s ON s.spot_id = b.spot_id
    JOIN mitra_owners m ON m.mitra_id = s.mitra_id
    WHERE 1 = 1${partnerScope}
    ORDER BY b.created_at DESC, b.booking_id DESC`, params);
  res.json(rows.map((row) => ({
    ...row,
    total: Number(row.total),
    paymentMethod: paymentMethodFromNote(row.adminNote),
    paymentStatus: paymentStatusFor(row.status, row.adminNote)
  })));
}));

app.patch('/api/admin/bookings/:id/status', requireAuth, requireRole('admin', 'mitra'), asyncRoute(async (req, res) => {
  const bookingId = Number(req.params.id);
  const { status } = req.body;
  const adminNote = String(req.body.admin_note || '').trim();
  if (!Number.isInteger(bookingId) || bookingId < 1 ||
      !['terkonfirmasi', 'dibatalkan'].includes(status) || adminNote.length > 1000 ||
      (status === 'dibatalkan' && !adminNote)) {
    return res.status(400).json({ error: 'Status atau catatan admin tidak valid. Alasan pembatalan wajib diisi.' });
  }
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[booking]] = await connection.query(`SELECT b.booking_id id, b.status, b.admin_note adminNote, s.mitra_id partnerId
      FROM bookings b JOIN spots s ON s.spot_id = b.spot_id
      WHERE b.booking_id = :bookingId FOR UPDATE`, { bookingId });
    if (!booking) {
      await connection.rollback();
      return res.status(404).json({ error: 'Booking tidak ditemukan.' });
    }
    if (req.user.role === 'mitra') {
      const [[owner]] = await connection.query('SELECT mitra_id id FROM mitra_owners WHERE user_id = :userId', { userId: req.user.id });
      if (!owner || Number(owner.id) !== Number(booking.partnerId)) {
        await connection.rollback();
        return res.status(403).json({ error: 'Mitra hanya dapat mengelola booking pada spot miliknya.' });
      }
    }
    const canAccept = ['menunggu_pembayaran', 'patungan_berjalan'].includes(booking.status);
    const canCancel = ['menunggu_pembayaran', 'patungan_berjalan', 'terkonfirmasi'].includes(booking.status);
    if ((status === 'terkonfirmasi' && !canAccept) || (status === 'dibatalkan' && !canCancel)) {
      await connection.rollback();
      return res.status(409).json({ error: 'Booking ini sudah diproses dan tidak dapat diubah lagi.' });
    }
    const roleLabel = req.user.role === 'admin' ? 'Admin Super' : 'Admin Mitra';
    const note = status === 'terkonfirmasi'
      ? `Pembayaran diverifikasi oleh ${roleLabel}.`
      : `Booking dibatalkan oleh ${roleLabel}. Alasan: ${adminNote}`;
    const updatedAdminNote = [String(booking.adminNote || '').trim(), note].filter(Boolean).join('\n');
    await connection.query('UPDATE bookings SET status = :status, admin_note = :adminNote WHERE booking_id = :bookingId',
      { bookingId, status, adminNote: updatedAdminNote });
    await connection.query(`INSERT INTO booking_logs (booking_id, changed_by_user_id, status, notes)
      VALUES (:bookingId, :userId, :status, :notes)`,
    { bookingId, userId: Number(req.user.id), status, notes: note });
    await connection.commit();
    res.json({ ok: true, id: bookingId, status, adminNote: updatedAdminNote });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

app.post('/api/admin/bookings/check-in', requireAuth, requireRole('admin', 'mitra'), asyncRoute(async (req, res) => {
  const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
  const voucherCode = typeof req.body.voucherCode === 'string' ? req.body.voucherCode.trim().toUpperCase() : '';
  let payload = null;
  let bookingId = 0;
  if (token) {
    try {
      payload = decryptCheckInToken(token);
    } catch {
      return res.status(400).json({ error: 'QR check-in tidak valid atau rusak.' });
    }
    bookingId = Number(payload.bookingId);
  } else {
    const match = voucherCode.match(/^SRMP-(\d{6})$/);
    if (!match) return res.status(400).json({ error: 'Masukkan QR atau kode E-Voucher SRMP-000000 yang valid.' });
    bookingId = Number(match[1]);
  }
  if (!Number.isSafeInteger(bookingId) || bookingId < 1) {
    return res.status(400).json({ error: 'QR check-in tidak memuat booking yang valid.' });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[booking]] = await connection.query(`SELECT b.booking_id id, b.user_id userId, u.full_name customerName,
      b.spot_id spotId, s.spot_name spot, s.mitra_id partnerId,
      DATE_FORMAT(b.booking_date, '%Y-%m-%d') date, TIME_FORMAT(b.start_time, '%H:%i') startTime,
      TIME_FORMAT(b.end_time, '%H:%i') endTime, b.status
      FROM bookings b JOIN users u ON u.user_id = b.user_id
      JOIN spots s ON s.spot_id = b.spot_id
      WHERE b.booking_id = :bookingId FOR UPDATE`, { bookingId });
    if (!booking) {
      await connection.rollback();
      return res.status(404).json({ error: 'Booking untuk QR ini tidak ditemukan.' });
    }
    if (req.user.role === 'mitra') {
      const [[owner]] = await connection.query('SELECT mitra_id id FROM mitra_owners WHERE user_id = :userId', { userId: req.user.id });
      if (!owner || Number(owner.id) !== Number(booking.partnerId)) {
        await connection.rollback();
        return res.status(403).json({ error: 'Mitra hanya dapat memverifikasi QR untuk spot miliknya.' });
      }
    }
    const expectedCode = `SRMP-${String(booking.id).padStart(6, '0')}`;
    if (payload && (
      Number(payload.userId) !== Number(booking.userId) ||
      Number(payload.spotId) !== Number(booking.spotId) ||
      payload.voucherCode !== expectedCode ||
      payload.date !== booking.date ||
      payload.startTime !== booking.startTime ||
      payload.endTime !== booking.endTime ||
      payload.customerName !== booking.customerName
    )) {
      await connection.rollback();
      return res.status(400).json({ error: 'Data QR tidak sesuai dengan booking di database.' });
    }
    if (voucherCode && voucherCode !== expectedCode) {
      await connection.rollback();
      return res.status(400).json({ error: 'Kode E-Voucher tidak cocok dengan QR booking.' });
    }
    if (booking.status !== 'terkonfirmasi') {
      await connection.rollback();
      return res.status(409).json({
        error: booking.status === 'selesai' ? 'QR ini sudah pernah digunakan untuk check-in.' : 'Booking belum dikonfirmasi pembayarannya.'
      });
    }
    const note = `Check-in QR tervalidasi oleh ${req.user.role === 'admin' ? 'Admin Super' : 'Admin Mitra'}.`;
    await connection.query("UPDATE bookings SET status = 'selesai', admin_note = CONCAT_WS('\\n', NULLIF(admin_note, ''), :note) WHERE booking_id = :bookingId",
      { bookingId, note });
    await connection.query(`INSERT INTO booking_logs (booking_id, changed_by_user_id, status, notes)
      VALUES (:bookingId, :userId, 'selesai', :notes)`,
    { bookingId, userId: Number(req.user.id), notes: note });
    await connection.commit();
    res.json({
      ok: true,
      bookingId,
      voucherCode: expectedCode,
      customerName: booking.customerName,
      spot: booking.spot,
      date: booking.date,
      startTime: booking.startTime,
      endTime: booking.endTime,
      status: 'selesai'
    });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

app.get('/api/admin/summary', requireAuth, requireRole('admin', 'mitra'), asyncRoute(async (req, res) => {
  let spots;
  let bookings;
  let partners;
  let recent;
  let paidStats;
  if (req.user.role === 'mitra') {
    const [[owner]] = await pool.query('SELECT mitra_id id FROM mitra_owners WHERE user_id = :userId', { userId: req.user.id });
    if (!owner) return res.status(403).json({ error: 'Akun ini belum terhubung ke profil mitra.' });
    [[spots]] = await pool.query('SELECT COUNT(*) total FROM spots WHERE mitra_id = :id', { id: owner.id });
    [[bookings]] = await pool.query('SELECT COUNT(*) total FROM bookings b JOIN spots s ON s.spot_id = b.spot_id WHERE s.mitra_id = :id', { id: owner.id });
    [[paidStats]] = await pool.query(`SELECT COUNT(*) paidBookings, COALESCE(SUM(b.total_price), 0) paidTotal
      FROM bookings b JOIN spots s ON s.spot_id = b.spot_id
      WHERE s.mitra_id = :id AND b.status IN ('terkonfirmasi', 'selesai')`, { id: owner.id });
    [[partners]] = await pool.query('SELECT COUNT(*) total FROM mitra_owners WHERE mitra_id = :id AND is_verified = 1', { id: owner.id });
    [recent] = await pool.query(`SELECT b.booking_id id, s.spot_name spot, DATE_FORMAT(b.booking_date, '%Y-%m-%d') date, b.status
      FROM bookings b JOIN spots s ON s.spot_id = b.spot_id WHERE s.mitra_id = :id ORDER BY b.created_at DESC LIMIT 6`, { id: owner.id });
  } else {
    [[spots]] = await pool.query('SELECT COUNT(*) total FROM spots');
    [[bookings]] = await pool.query('SELECT COUNT(*) total FROM bookings');
    [[paidStats]] = await pool.query(`SELECT COUNT(*) paidBookings, COALESCE(SUM(total_price), 0) paidTotal
      FROM bookings WHERE status IN ('terkonfirmasi', 'selesai')`);
    [[partners]] = await pool.query('SELECT COUNT(*) total FROM mitra_owners WHERE is_verified = 1');
    [recent] = await pool.query(`SELECT b.booking_id id, s.spot_name spot, DATE_FORMAT(b.booking_date, '%Y-%m-%d') date, b.status
      FROM bookings b JOIN spots s ON s.spot_id = b.spot_id ORDER BY b.created_at DESC LIMIT 6`);
  }
  const [[students]] = await pool.query("SELECT COUNT(*) total FROM users WHERE role = 'mahasiswa' AND nim_ktm_verified = 1");
  res.json({
    spots: spots.total,
    bookings: bookings.total,
    paidBookings: Number(paidStats.paidBookings),
    paidTotal: Number(paidStats.paidTotal),
    students: students.total,
    partners: partners.total,
    recent
  });
}));

app.post('/api/admin/spots', requireAuth, requireRole('admin', 'mitra'), asyncRoute(async (req, res) => {
  const { name, description = '', address, categoryId, partnerId, wilayahId = 1, longitude, latitude, price = 0, capacity = 1 } = req.body;
  if (!name || !address || !Number.isFinite(Number(longitude)) || Number(longitude) < -180 || Number(longitude) > 180 ||
      !Number.isFinite(Number(latitude)) || Number(latitude) < -90 || Number(latitude) > 90) {
    return res.status(400).json({ error: 'Nama, alamat, dan koordinat wajib diisi.' });
  }
  let effectivePartnerId = partnerId || 1;
  if (req.user.role === 'mitra') {
    const [[owner]] = await pool.query('SELECT mitra_id id FROM mitra_owners WHERE user_id = :userId', { userId: req.user.id });
    if (!owner) return res.status(403).json({ error: 'Akun ini belum terhubung ke profil mitra.' });
    effectivePartnerId = owner.id;
  }
  const [region] = await pool.query(`SELECT wilayah_id id FROM wilayah_babel
    WHERE ST_Contains(batas_wilayah, ST_GeomFromText(:point, 4326, 'axis-order=long-lat')) LIMIT 1`,
    { point: `POINT(${Number(longitude)} ${Number(latitude)})` });
  const [result] = await pool.query(`INSERT INTO spots
    (mitra_id, category_id, wilayah_id, spot_name, description, address, koordinat, price_per_hour, capacity, facilities_json)
    VALUES (:partnerId, :categoryId, :wilayahId, :name, :description, :address,
      ST_GeomFromText(:point, 4326, 'axis-order=long-lat'), :price, :capacity, JSON_OBJECT())`,
    { partnerId: effectivePartnerId, categoryId, wilayahId: region[0]?.id || wilayahId, name, description, address, point: `POINT(${Number(longitude)} ${Number(latitude)})`, price, capacity });
  res.status(201).json({ id: result.insertId, regionDetected: Boolean(region[0]) });
}));

app.patch('/api/admin/spots/:id', requireAuth, requireRole('admin', 'mitra'), asyncRoute(async (req, res) => {
  const { name, description = '', address, categoryId, longitude, latitude, price = 0, capacity = 1 } = req.body;
  const spotId = Number(req.params.id);
  if (!Number.isInteger(spotId) || !name?.trim() || !address?.trim() ||
      !Number.isInteger(Number(categoryId)) || !Number.isFinite(Number(longitude)) ||
      Number(longitude) < -180 || Number(longitude) > 180 || !Number.isFinite(Number(latitude)) ||
      Number(latitude) < -90 || Number(latitude) > 90 || !Number.isFinite(Number(price)) ||
      Number(price) < 0 || !Number.isInteger(Number(capacity)) || Number(capacity) < 1) {
    return res.status(400).json({ error: 'Data spot tidak valid.' });
  }
  const [[existing]] = await pool.query(`SELECT s.wilayah_id wilayahId, m.user_id ownerUserId
    FROM spots s JOIN mitra_owners m ON m.mitra_id = s.mitra_id WHERE s.spot_id = :spotId`,
    { spotId });
  if (!existing) return res.status(404).json({ error: 'Spot tidak ditemukan.' });
  if (req.user.role === 'mitra' && Number(existing.ownerUserId) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Mitra hanya dapat mengubah spot miliknya.' });
  }
  const [region] = await pool.query(`SELECT wilayah_id id FROM wilayah_babel
    WHERE ST_Contains(batas_wilayah, ST_GeomFromText(:point, 4326, 'axis-order=long-lat')) LIMIT 1`,
    { point: `POINT(${Number(longitude)} ${Number(latitude)})` });
  await pool.query(`UPDATE spots SET category_id = :categoryId, wilayah_id = :wilayahId,
    spot_name = :name, description = :description, address = :address,
    koordinat = ST_GeomFromText(:point, 4326, 'axis-order=long-lat'),
    price_per_hour = :price, capacity = :capacity WHERE spot_id = :spotId`,
  { categoryId: Number(categoryId), wilayahId: region[0]?.id || existing.wilayahId, name: name.trim(), description, address: address.trim(), point: `POINT(${Number(longitude)} ${Number(latitude)})`, price: Number(price), capacity: Number(capacity), spotId });
  res.json({ ok: true, regionDetected: Boolean(region[0]) });
}));

app.post('/api/admin/ads', requireAuth, requireRole('admin', 'mitra'), asyncRoute(async (req, res) => {
  const { item, serviceType, description = '', price = 0, longitude, latitude, partnerId = 1, wilayahId = 1 } = req.body;
  const allowedTypes = ['sewa_perlengkapan', 'geo_catering', 'hidden_gem_promo'];
  if (!item?.trim() || !allowedTypes.includes(serviceType) ||
      !Number.isFinite(Number(longitude)) || Number(longitude) < -180 || Number(longitude) > 180 ||
      !Number.isFinite(Number(latitude)) || Number(latitude) < -90 || Number(latitude) > 90 ||
      !Number.isFinite(Number(price)) || Number(price) < 0) {
    return res.status(400).json({ error: 'Data layanan atau koordinat tidak valid.' });
  }
  const [[owner]] = await pool.query(`SELECT mitra_id id, business_name business, phone_number phone
    FROM mitra_owners WHERE ${req.user.role === 'mitra' ? 'user_id = :userId' : 'mitra_id = :partnerId'}`,
  req.user.role === 'mitra' ? { userId: req.user.id } : { partnerId: Number(partnerId) });
  if (!owner) return res.status(400).json({ error: 'Mitra pengelola tidak ditemukan.' });
  const [region] = await pool.query(`SELECT wilayah_id id FROM wilayah_babel
    WHERE ST_Contains(batas_wilayah, ST_GeomFromText(:point, 4326, 'axis-order=long-lat')) LIMIT 1`,
    { point: `POINT(${Number(longitude)} ${Number(latitude)})` });
  const [result] = await pool.query(`INSERT INTO geo_ads
    (mitra_id, wilayah_id, business_name, service_type, item_name, price, description, phone_number, location)
    VALUES (:mitraId, :wilayahId, :business, :serviceType, :item, :price, :description, :phone,
      ST_GeomFromText(:point, 4326, 'axis-order=long-lat'))`,
  { mitraId: owner.id, wilayahId: region[0]?.id || Number(wilayahId), business: owner.business, serviceType, item: item.trim(), price: Number(price), description, phone: owner.phone, point: `POINT(${Number(longitude)} ${Number(latitude)})` });
  res.status(201).json({ id: result.insertId, regionDetected: Boolean(region[0]) });
}));

app.get('/api/admin/partners', requireAuth, requireRole('admin'), asyncRoute(async (_req, res) => {
  const [rows] = await pool.query(`SELECT m.mitra_id id, m.business_name business, m.is_verified verified, u.email
    FROM mitra_owners m JOIN users u ON u.user_id = m.user_id ORDER BY m.mitra_id`);
  res.json(rows);
}));

app.get('/api/admin/students', requireAuth, requireRole('admin'), asyncRoute(async (_req, res) => {
  const [rows] = await pool.query(`SELECT user_id id, full_name name, email, nim_ktm_verified verified, points
    FROM users WHERE role = 'mahasiswa' ORDER BY full_name`);
  res.json(rows);
}));

app.patch('/api/admin/categories/:id', requireAuth, requireRole('admin'), asyncRoute(async (req, res) => {
  const { name, icon = 'pin', description = '' } = req.body;
  if (!name?.trim() || !icon?.trim()) return res.status(400).json({ error: 'Nama kategori dan ikon wajib diisi.' });
  const [[category]] = await pool.query('SELECT category_id FROM categories WHERE category_id = :id', { id: Number(req.params.id) });
  if (!category) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
  await pool.query(`UPDATE categories SET category_name = :name, icon_slug = :icon,
    description = :description WHERE category_id = :id`,
  { name: name.trim(), icon: icon.trim(), description, id: Number(req.params.id) });
  res.json({ ok: true });
}));

app.patch('/api/admin/partners/:id/verify', requireAuth, requireRole('admin'), asyncRoute(async (req, res) => {
  const [result] = await pool.query('UPDATE mitra_owners SET is_verified = :verified WHERE mitra_id = :id',
    { id: Number(req.params.id), verified: req.body.verified ? 1 : 0 });
  if (!result.affectedRows) return res.status(404).json({ error: 'Mitra tidak ditemukan.' });
  res.json({ ok: true });
}));

app.post('/api/admin/vouchers', requireAuth, requireRole('admin'), asyncRoute(async (req, res) => {
  const { merchant, title, ktmOnly = true, points = 0, quota = 0 } = req.body;
  if (!merchant?.trim() || !title?.trim() || !Number.isInteger(Number(points)) || Number(points) < 0 ||
      !Number.isInteger(Number(quota)) || Number(quota) < 0) {
    return res.status(400).json({ error: 'Merchant, judul, poin, dan kuota harus valid.' });
  }
  const [result] = await pool.query(`INSERT INTO vouchers (merchant_name, title, ktm_only, points_required, quota)
    VALUES (:merchant, :title, :ktmOnly, :points, :quota)`, {
    merchant: merchant.trim(), title: title.trim(), ktmOnly: ktmOnly ? 1 : 0, points: Number(points), quota: Number(quota)
  });
  res.status(201).json({ id: result.insertId });
}));

app.patch('/api/admin/users/:id/verify', requireAuth, requireRole('admin'), asyncRoute(async (req, res) => {
  const [result] = await pool.query("UPDATE users SET nim_ktm_verified = :verified WHERE user_id = :id AND role = 'mahasiswa'",
    { id: Number(req.params.id), verified: req.body.verified ? 1 : 0 });
  if (!result.affectedRows) return res.status(404).json({ error: 'Mahasiswa tidak ditemukan.' });
  res.json({ ok: true });
}));

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'Terjadi kesalahan pada server.', detail: process.env.NODE_ENV === 'production' ? undefined : error.message });
});

app.listen(port, () => console.log(`SerumpunSpot API listening at http://localhost:${port}`));
