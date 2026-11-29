# SerumpunSpot

SerumpunSpot is a full-stack directory and booking prototype for activity spaces, study rooms, campus venues, and local hidden gems in Bangka Belitung.

## Requirements

- Node.js 20+ and npm
- MySQL 8.4+ (the spatial SQL uses SRID 4326 and explicit `axis-order=long-lat`)

## One-time database installation

Import `api/database/db_serumpunspot_babel.sql` once using MySQL Workbench, HeidiSQL, phpMyAdmin, or:

```powershell
cmd.exe /c "mysql -u root -p < api\database\db_serumpunspot_babel.sql"
```

**Warning:** the SQL starts with `DROP DATABASE IF EXISTS db_serumpunspot_babel`. Importing it again deletes and recreates that database and its data. Back up any existing data first. The seed includes 13 application tables, 14 campus clusters, all seven categories, 25 sample spots, reviews, locally bundled spot photos, and bookings for today/tomorrow.

The supplied seed data is demo data. Seeded demo accounts use `SerumpunDemo2026!` for email/password login; one-click demo login remains available by default for local development (`DEMO_MODE=true`). New customer registrations and logins use bcrypt-hashed passwords stored in MySQL. Demo sessions use signed JWTs and role guards for booking and admin endpoints. Set a private `JWT_SECRET` and disable demo login (`DEMO_MODE=false`) before exposing the service publicly.

The spot gallery is served from 25 locally bundled Unsplash photographs under `frontend-serumpunspot/public/photos`, so cards and detail pages work offline. Spot image records in the seed point to those local assets; failed image loads fall back to a local photo for that category.

For an existing database, do not re-import the full seed unless you intend to drop and recreate it. To update the original sample gallery paths and only reset unchanged placeholder passwords for seeded demo users, run:

```sql
UPDATE spot_images
SET image_path = CONCAT('/photos/spot-', LPAD(spot_id, 2, '0'), '.jpg')
WHERE spot_id BETWEEN 1 AND 25 AND image_type = 'utama';

UPDATE users
SET password = '$2a$10$zHND5yzcIinEARBcyGGHMOJN5pslvaHE3BisGeqJFtDsCHpfKWr2S'
WHERE email IN (
  'qonita@serumpunspot.id', 'budi.gor@serumpunspot.id',
  'sari.kopi@serumpunspot.id', 'rizky.mhs@ubb.ac.id',
  'dina.umum@serumpunspot.id'
) AND password LIKE '$2y$10$hashedpassword%';
```

## Run the API

In terminal 1:

```powershell
cd api
npm.cmd install
Copy-Item .env.example .env
# Set DB_HOST, DB_PORT, DB_USER, DB_PASSWORD in .env to match your local MySQL.
npm.cmd run dev
```

API: `http://localhost:4000`; health check: `http://localhost:4000/api/health`.

### Configure payment destinations

The checkout supports QRIS, five bank-transfer options, four e-wallets, and cash on location. Payment destinations are intentionally blank in `.env.example`; do not ask customers to transfer until the real merchant QRIS/rekening details are set in `api/.env`. Configure `PAYMENT_QRIS_DESTINATION` and its optional merchant/image fields, and the matching `PAYMENT_<BANK>_ACCOUNT` / `_NAME` or `PAYMENT_<WALLET>_NUMBER` / `_NAME` values. Incomplete methods are visibly marked as not configured and cannot be submitted as a payment confirmation. Cash on location remains available for DP arrangements with the admin.

The WhatsApp contact defaults to `081367285893` (`ADMIN_WHATSAPP_NUMBER=6281367285893`). After a customer confirms a configured method, the API records it in `bookings.admin_note` and writes a `booking_logs` entry; the booking remains awaiting admin verification until an admin/mitra accepts it. This adds no database tables or columns and preserves the 13-table schema.

## Run the frontend

In terminal 2:

```powershell
cd frontend-serumpunspot
npm.cmd install
npm.cmd run dev
```

Frontend: `http://localhost:5173`. To use another API host, set `VITE_API_URL` to the API base URL (including `/api`) before starting Vite.

## Implemented functionality

- Traveloka-inspired responsive home, category search, promotions, spot cards, and Leaflet/OpenStreetMap map + list results.
- Demo login for admin, mitra, student, and public users.
- Spot detail data, reviews/images endpoint, local geo ads/vouchers, booking modal, regular and student split booking.
- Spot detail modal with facility list, micro-map, reviews, and nearby geo-ad add-ons (server-validated within 3 km).
- Booking endpoint checks overlapping time slots in a database transaction while locking the spot row; conflicting bookings return HTTP 409. Split booking creates participant shares with the configured Rp1,000 fee.
- Admin summary, partner and student verification, voucher creation, spot and category editing, and spot form with map coordinate selection and spatial district detection.
- Partner dashboard to lock walk-in time slots and register location-based rental, catering, or hidden-gem services.
- Campus-cluster and adjustable-radius filtering with MySQL spatial distance queries; search map draws the database district polygons.
- Advanced filters for all 14 campus clusters, category, price, capacity, facilities, and sorting by distance, price, rating, or remaining slots.
- A complete 08:00–22:00 hourly availability view with `available`, `booked`, `open_split`, and `passed` states on cards, details, and checkout.
- Open split-bill board with capacity tracking, per-person estimates, authenticated joining, booking history/e-voucher codes, cancellation while awaiting payment, and post-completion ratings.
- Customer email/password registration and login with bcrypt hashes, optional campus cluster, and unique email validation.
- Admin Super and partner-scoped booking activity, with transactional accept/cancel actions and booking-log audit notes.
- Customer payment instructions with configurable QRIS/bank/e-wallet destinations, one-click copy, payment confirmation, WhatsApp deep link, and payment history access from Pesanan Saya.
- Admin/mitra payment-method and verification badges, paid-booking/revenue totals, and 15-second booking-summary refresh.
- Centered hero headline: “Your Spot, Your Activity” with “Whatever your plan, we've got the spot!”
- Facility filters match normalized JSON boolean fields, aliases, text values, and high Wi-Fi review scores.
- Compare up to three spots and category-specific local photography with offline fallbacks.
- MySQL health, categories, campus clusters, spots, geo ads, vouchers, booking, and admin endpoints.

## Database notes

The supplied schema contains all 13 requested tables and all seven categories. The original seed used latitude-longitude WKT ordering despite EPSG:4326's axis conventions and standard map coordinate usage. The project SQL now uses longitude-latitude WKT consistently with MySQL's explicit `axis-order=long-lat` option. API map coordinates are returned as longitude/latitude and sent to Leaflet as latitude/longitude.

The sample regional polygons are simplified demonstration boundaries, not authoritative administrative GIS boundaries. Several campus coordinates without a dedicated public map feature are approximate placements within the supplied address area; verify those points and replace the sample polygons with authoritative GIS data before relying on district assignment in production. Test database import and spatial functions against the selected MySQL version; MySQL 8.4 is the target.

## API routes

- `GET /api/health`, `/api/categories`, `/api/clusters`, `/api/regions`, `/api/spots`, `/api/spots/:id`, `/api/spots/:id/slots?date=YYYY-MM-DD`, `/api/spots/:id/availability`, `/api/ads`, `/api/vouchers`, `/api/splits`
- Public: `GET /api/payment-methods`
- `POST /api/demo-login`, `/api/auth/register`, `/api/auth/login`
- Authenticated: `GET /api/bookings`, `POST /api/bookings`, `PATCH /api/bookings/:id/cancel`, `PATCH /api/bookings/:id/confirm-payment`, `POST /api/spots/:id/reviews`, `POST /api/splits/:id/join`
- Admin/mitra: `GET /api/admin/summary`, `GET /api/admin/bookings`, `PATCH /api/admin/bookings/:id/status`, `POST /api/admin/spots`, `PATCH /api/admin/spots/:id`, `POST /api/admin/ads`, `POST /api/admin/walkins`
- Admin-only: `GET /api/admin/partners`, `GET /api/admin/students`, `POST /api/admin/vouchers`, `PATCH /api/admin/categories/:id`, `PATCH /api/admin/partners/:id/verify`, `PATCH /api/admin/users/:id/verify`
