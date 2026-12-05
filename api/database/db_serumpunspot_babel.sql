-- =========================================================================
-- DATABASE: db_serumpunspot_babel
-- DESKRIPSI: Platform Direktori, Pemesanan Ruang, & Eksplorasi Lokasi
--            Berbasis Geospasial di Provinsi Kepulauan Bangka Belitung
-- DBMS: MySQL 8.4+ (SRID 4326 / WGS 84)
-- =========================================================================

-- One-time install; importing this file drops and recreates the database.
DROP DATABASE IF EXISTS `db_serumpunspot_babel`;
CREATE DATABASE `db_serumpunspot_babel` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `db_serumpunspot_babel`;

-- -------------------------------------------------------------------------
-- 1. TABEL: wilayah_babel (Batas Wilayah Administratif Poligon SRID 4326)
-- -------------------------------------------------------------------------
CREATE TABLE `wilayah_babel` (
    `wilayah_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `kode_kemendagri` VARCHAR(15) NOT NULL,
    `kabupaten_kota` VARCHAR(100) NOT NULL,
    `kecamatan` VARCHAR(100) NOT NULL,
    `batas_wilayah` POLYGON NOT NULL SRID 4326,
    SPATIAL INDEX `idx_batas_wilayah` (`batas_wilayah`)
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 2. TABEL: kampus_clusters (Titik Koordinat Klaster Perguruan Tinggi)
-- -------------------------------------------------------------------------
CREATE TABLE `kampus_clusters` (
    `cluster_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `wilayah_id` BIGINT UNSIGNED NOT NULL,
    `nama_kampus` VARCHAR(150) NOT NULL,
    `singkatan` VARCHAR(30) NOT NULL,
    `alamat_kampus` TEXT NOT NULL,
    `koordinat` POINT NOT NULL SRID 4326,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    SPATIAL INDEX `idx_koordinat_kampus` (`koordinat`),
    CONSTRAINT `fk_kampus_wilayah` FOREIGN KEY (`wilayah_id`) REFERENCES `wilayah_babel`(`wilayah_id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 3. TABEL: users (Mahasiswa, Masyarakat Umum, Mitra, & Admin)
-- -------------------------------------------------------------------------
CREATE TABLE `users` (
    `user_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `cluster_id` BIGINT UNSIGNED NULL,
    `full_name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(150) NOT NULL UNIQUE,
    `password` VARCHAR(255) NOT NULL,
    `phone_number` VARCHAR(20) NOT NULL,
    `nim_ktm_verified` TINYINT(1) DEFAULT 0,
    `points` INT UNSIGNED DEFAULT 0,
    `role` ENUM('mahasiswa', 'umum', 'mitra', 'admin') NOT NULL DEFAULT 'umum',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_users_cluster` FOREIGN KEY (`cluster_id`) REFERENCES `kampus_clusters`(`cluster_id`) ON DELETE SET NULL
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 4. TABEL: mitra_owners (Pengelola Lapangan, Kafe, Gedung Event, & UMKM)
-- -------------------------------------------------------------------------
CREATE TABLE `mitra_owners` (
    `mitra_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `business_name` VARCHAR(150) NOT NULL,
    `business_address` TEXT NOT NULL,
    `phone_number` VARCHAR(20) NOT NULL,
    `bank_account` VARCHAR(100) NULL,
    `is_verified` TINYINT(1) DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_mitra_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 5. TABEL: categories (Kategori Ruang & Lokasi)
-- -------------------------------------------------------------------------
CREATE TABLE `categories` (
    `category_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `category_name` VARCHAR(100) NOT NULL,
    `icon_slug` VARCHAR(50) NOT NULL,
    `description` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 6. TABEL: spots (Direktori Lapangan, Ruang Rapat, Gedung Event, Hidden Gem)
-- -------------------------------------------------------------------------
CREATE TABLE `spots` (
    `spot_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `mitra_id` BIGINT UNSIGNED NOT NULL,
    `category_id` BIGINT UNSIGNED NOT NULL,
    `wilayah_id` BIGINT UNSIGNED NOT NULL,
    `spot_name` VARCHAR(150) NOT NULL,
    `description` TEXT NULL,
    `address` TEXT NOT NULL,
    `koordinat` POINT NOT NULL SRID 4326,
    `price_per_hour` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `capacity` INT UNSIGNED NOT NULL DEFAULT 1,
    `facilities_json` JSON NULL,
    `is_active` TINYINT(1) DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    SPATIAL INDEX `idx_koordinat_spot` (`koordinat`),
    CONSTRAINT `fk_spots_mitra` FOREIGN KEY (`mitra_id`) REFERENCES `mitra_owners`(`mitra_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_spots_category` FOREIGN KEY (`category_id`) REFERENCES `categories`(`category_id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_spots_wilayah` FOREIGN KEY (`wilayah_id`) REFERENCES `wilayah_babel`(`wilayah_id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 7. TABEL: bookings (Transaksi Pemesanan & Penguncian Jadwal Real-Time)
-- -------------------------------------------------------------------------
CREATE TABLE `bookings` (
    `booking_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `spot_id` BIGINT UNSIGNED NOT NULL,
    `booking_date` DATE NOT NULL,
    `start_time` TIME NOT NULL,
    `end_time` TIME NOT NULL,
    `total_price` DECIMAL(12, 2) NOT NULL,
    `booking_type` ENUM('reguler', 'patungan_mahasiswa', 'walkin_mitra') NOT NULL DEFAULT 'reguler',
    `split_code` VARCHAR(20) NULL UNIQUE,
    `status` ENUM('menunggu_pembayaran', 'patungan_berjalan', 'terkonfirmasi', 'selesai', 'dibatalkan') NOT NULL DEFAULT 'menunggu_pembayaran',
    `admin_note` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_bookings_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_bookings_spot` FOREIGN KEY (`spot_id`) REFERENCES `spots`(`spot_id`) ON DELETE CASCADE,
    INDEX `idx_booking_slot` (`spot_id`, `booking_date`, `status`, `start_time`, `end_time`)
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 8. TABEL: spot_images (Galeri Foto Fasilitas & Kondisi Tempat)
-- -------------------------------------------------------------------------
CREATE TABLE `spot_images` (
    `image_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `spot_id` BIGINT UNSIGNED NOT NULL,
    `image_path` VARCHAR(255) NOT NULL,
    `image_type` ENUM('utama', 'fasilitas', 'denah_ruang') NOT NULL DEFAULT 'utama',
    `uploaded_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_images_spot` FOREIGN KEY (`spot_id`) REFERENCES `spots`(`spot_id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 9. TABEL: spot_reviews (Ulasan Mahasiswa & Pengunjung)
-- -------------------------------------------------------------------------
CREATE TABLE `spot_reviews` (
    `review_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `spot_id` BIGINT UNSIGNED NOT NULL,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `rating` TINYINT UNSIGNED NOT NULL,
    `wifi_score` TINYINT UNSIGNED NULL,
    `comment` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_reviews_spot` FOREIGN KEY (`spot_id`) REFERENCES `spots`(`spot_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_reviews_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 10. TABEL: booking_logs (Riwayat Perubahan Status Pemesanan)
-- -------------------------------------------------------------------------
CREATE TABLE `booking_logs` (
    `log_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `booking_id` BIGINT UNSIGNED NOT NULL,
    `changed_by_user_id` BIGINT UNSIGNED NOT NULL,
    `status` VARCHAR(50) NOT NULL,
    `notes` TEXT NULL,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_logs_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`booking_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_logs_user` FOREIGN KEY (`changed_by_user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 11. TABEL: split_payments (Modul Bisnis 1: Patungan Sewa Mahasiswa)
-- -------------------------------------------------------------------------
CREATE TABLE `split_payments` (
    `split_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `booking_id` BIGINT UNSIGNED NOT NULL,
    `user_id` BIGINT UNSIGNED NULL,
    `participant_name` VARCHAR(100) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `platform_fee` DECIMAL(10, 2) NOT NULL DEFAULT 1000.00,
    `payment_status` ENUM('pending', 'paid') NOT NULL DEFAULT 'pending',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_split_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`booking_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_split_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 12. TABEL: geo_ads (Modul Bisnis 2: Sewa Alat Event, Geo-Catering, Promoted Pin)
-- -------------------------------------------------------------------------
CREATE TABLE `geo_ads` (
    `ad_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `mitra_id` BIGINT UNSIGNED NOT NULL,
    `wilayah_id` BIGINT UNSIGNED NOT NULL,
    `business_name` VARCHAR(150) NOT NULL,
    `service_type` ENUM('sewa_perlengkapan', 'geo_catering', 'hidden_gem_promo') NOT NULL,
    `item_name` VARCHAR(150) NOT NULL,
    `price` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `description` TEXT NULL,
    `phone_number` VARCHAR(20) NOT NULL,
    `location` POINT NOT NULL SRID 4326,
    `is_active` TINYINT(1) DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    SPATIAL INDEX `idx_location_ads` (`location`),
    CONSTRAINT `fk_ads_mitra` FOREIGN KEY (`mitra_id`) REFERENCES `mitra_owners`(`mitra_id`) ON DELETE CASCADE,
    CONSTRAINT `fk_ads_wilayah` FOREIGN KEY (`wilayah_id`) REFERENCES `wilayah_babel`(`wilayah_id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- -------------------------------------------------------------------------
-- 13. TABEL: vouchers (Modul Bisnis 3: Kupon Diskon KTM & Penukaran Poin)
-- -------------------------------------------------------------------------
CREATE TABLE `vouchers` (
    `voucher_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `merchant_name` VARCHAR(150) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `ktm_only` TINYINT(1) DEFAULT 1,
    `points_required` INT UNSIGNED NOT NULL DEFAULT 0,
    `quota` INT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- =========================================================================
-- SEED DATA AWAL (WILAYAH, KAMPUS, KATEGORI, USER, MITRA, SPOTS, & BISNIS)
-- WGS84 is explicitly stored in longitude-latitude order (X/Y), compatible
-- with Leaflet and MySQL spatial distance/containment operations.
-- =========================================================================

-- 1. Seed wilayah demonstrasi; polygon disederhanakan, koordinat kampus/spot
--    tersimpan dalam urutan longitude latitude sesuai axis-order=long-lat.
INSERT INTO `wilayah_babel` (`kode_kemendagri`, `kabupaten_kota`, `kecamatan`, `batas_wilayah`) VALUES
('19.71.03', 'Kota Pangkalpinang', 'Gabek', ST_GeomFromText('POLYGON((106.0800 -2.1150, 106.1500 -2.1150, 106.1500 -2.0800, 106.0800 -2.0800, 106.0800 -2.1150))', 4326, 'axis-order=long-lat')),
('19.71.05', 'Kota Pangkalpinang', 'Rangkui', ST_GeomFromText('POLYGON((106.0800 -2.1450, 106.1300 -2.1450, 106.1300 -2.1150, 106.0800 -2.1150, 106.0800 -2.1450))', 4326, 'axis-order=long-lat')),
('19.01.05', 'Kabupaten Bangka', 'Merawang (Balunijuk)', ST_GeomFromText('POLYGON((106.0500 -2.1000, 106.1100 -2.1000, 106.1100 -2.0400, 106.0500 -2.0400, 106.0500 -2.1000))', 4326, 'axis-order=long-lat')),
('19.01.01', 'Kabupaten Bangka', 'Sungailiat', ST_GeomFromText('POLYGON((106.0950 -1.8850, 106.1500 -1.8850, 106.1500 -1.8400, 106.0950 -1.8400, 106.0950 -1.8850))', 4326, 'axis-order=long-lat')),
('19.02.01', 'Kabupaten Belitung', 'Tanjungpandan', ST_GeomFromText('POLYGON((107.6100 -2.7800, 107.6900 -2.7800, 107.6900 -2.7200, 107.6100 -2.7200, 107.6100 -2.7800))', 4326, 'axis-order=long-lat')),
('19.71.02', 'Kota Pangkalpinang', 'Taman Sari', ST_GeomFromText('POLYGON((106.0900 -2.1150, 106.1200 -2.1150, 106.1200 -2.0850, 106.0900 -2.0850, 106.0900 -2.1150))', 4326, 'axis-order=long-lat')),
('19.71.04', 'Kota Pangkalpinang', 'Gerunggang', ST_GeomFromText('POLYGON((106.1200 -2.1300, 106.1600 -2.1300, 106.1600 -2.0800, 106.1200 -2.0800, 106.1200 -2.1300))', 4326, 'axis-order=long-lat')),
('19.71.06', 'Kota Pangkalpinang', 'Bukit Intan', ST_GeomFromText('POLYGON((106.1000 -2.1800, 106.1600 -2.1800, 106.1600 -2.1400, 106.1000 -2.1400, 106.1000 -2.1800))', 4326, 'axis-order=long-lat')),
('19.04.04', 'Kabupaten Bangka Tengah', 'Pangkalanbaru', ST_GeomFromText('POLYGON((106.0600 -2.1800, 106.1100 -2.1800, 106.1100 -2.1400, 106.0600 -2.1400, 106.0600 -2.1800))', 4326, 'axis-order=long-lat')),
('19.01.07', 'Kabupaten Bangka', 'Mendo Barat', ST_GeomFromText('POLYGON((105.9000 -2.1000, 106.0000 -2.1000, 106.0000 -2.0000, 105.9000 -2.0000, 105.9000 -2.1000))', 4326, 'axis-order=long-lat')),
('19.06.01', 'Kabupaten Belitung Timur', 'Manggar', ST_GeomFromText('POLYGON((108.2500 -2.9000, 108.3100 -2.9000, 108.3100 -2.8400, 108.2500 -2.8400, 108.2500 -2.9000))', 4326, 'axis-order=long-lat'));

-- 2. Seed 14 kampus. Beberapa titik kampus yang tidak memiliki node publik
--    khusus diposisikan pada alamat/kecamatan yang diberikan pemilik proyek.
INSERT INTO `kampus_clusters` (`wilayah_id`, `nama_kampus`, `singkatan`, `alamat_kampus`, `koordinat`) VALUES
(3, 'Universitas Bangka Belitung', 'UBB', 'Kampus Terpadu UBB, Balunijuk, Kec. Merawang, Kab. Bangka', ST_GeomFromText('POINT(106.0787598 -2.0709276)', 4326, 'axis-order=long-lat')),
(1, 'Institut Sains dan Bisnis Atma Luhur', 'ISB Atma Luhur', 'Jl. Jend. Sudirman, Selindung Baru, Kec. Pangkal Balam, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1114848 -2.0869352)', 4326, 'axis-order=long-lat')),
(7, 'Universitas Anak Bangsa', 'UNABA', 'Jl. Pinus I No. 693, Kacang Pedang, Kec. Gerunggang, Kota Pangkalpinang', ST_GeomFromText('POINT(106.0961249 -2.1209087)', 4326, 'axis-order=long-lat')),
(9, 'Universitas Muhammadiyah Bangka Belitung', 'Unmuh Babel', 'Pangkalan Baru, Kab. Bangka Tengah', ST_GeomFromText('POINT(106.0933108 -2.1458622)', 4326, 'axis-order=long-lat')),
(10, 'Institut Agama Islam Negeri Syaikh Abdurrahman Siddik Bangka Belitung', 'IAIN SAS Babel', 'Jalan Petaling Km. 13, Petaling, Kec. Mendo Barat, Kab. Bangka', ST_GeomFromText('POINT(106.0152632 -2.1158566)', 4326, 'axis-order=long-lat')),
(9, 'Politeknik Kesehatan Kemenkes Pangkalpinang', 'Poltekkes Kemenkes', 'Komplek Perkantoran Pemprov, Jl. Pulau Bangka, Padang Baru, Kec. Pangkalan Baru, Kab. Bangka Tengah', ST_GeomFromText('POINT(106.1609878 -2.1654973)', 4326, 'axis-order=long-lat')),
(2, 'Sekolah Tinggi Ilmu Hukum Pertiba Pangkalpinang', 'STIH Pertiba', 'Jl. Usman Ambon No. 9, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1037848 -2.1250995)', 4326, 'axis-order=long-lat')),
(2, 'Sekolah Tinggi Ilmu Ekonomi Pertiba Pangkalpinang', 'STIE Pertiba', 'Jl. Adhyaksa No. 9, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1037412 -2.1256678)', 4326, 'axis-order=long-lat')),
(9, 'Universitas Terbuka Pangkalpinang', 'UT Pangkalpinang', 'Komplek Perkantoran Pemprov, Jl. Pulau Bangka, Padang Baru, Kec. Pangkalan Baru, Kab. Bangka Tengah', ST_GeomFromText('POINT(106.1657409 -2.1591321)', 4326, 'axis-order=long-lat')),
(4, 'Politeknik Manufaktur Negeri Bangka Belitung', 'Polman Babel', 'Jalan Politeknik Manufaktur Timah, Sungailiat, Kab. Bangka', ST_GeomFromText('POINT(106.1308945 -1.8523584)', 4326, 'axis-order=long-lat')),
(4, 'Sekolah Tinggi Ilmu Sosial dan Ilmu Politik Pahlawan 12', 'STISIPOL Pahlawan 12', 'Jl. Diponegoro No. 16, Parit Padang, Sungailiat, Kab. Bangka', ST_GeomFromText('POINT(106.1015373 -1.8836620)', 4326, 'axis-order=long-lat')),
(5, 'Akademi Manajemen Belitung', 'Akademi Manajemen Belitung', 'Jl. Telex II No. 1, Air Merbau, Kec. Tanjungpandan, Kab. Belitung', ST_GeomFromText('POINT(107.6526562 -2.7367066)', 4326, 'axis-order=long-lat')),
(8, 'Akademi Kebidanan Bangka Belitung', 'AKBID Babel', 'V575+HW6, Air Itam, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1597551 -2.1360923)', 4326, 'axis-order=long-lat')),
(8, 'Akademi Keperawatan Pemerintah Kota Pangkalpinang', 'AKPER Pangkalpinang', 'V43X+QV9, Jalan Pulau Bangka, Perkantoran Gubernur, Air Itam, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1497478 -2.1455904)', 4326, 'axis-order=long-lat'));

-- 3. Seed Kategori Tempat
INSERT INTO `categories` (`category_name`, `icon_slug`, `description`) VALUES
('Lapangan Futsal', 'futsal', 'Lapangan futsal dan mini soccer dengan jadwal sewa per jam'),
('Lapangan Bola Voli', 'voli', 'Lapangan bola voli indoor maupun outdoor untuk latihan dan tanding'),
('Lapangan Badminton', 'badminton', 'GOR dan lapangan bulu tangkis dengan sistem booking slot jam'),
('Tempat Kerja Kelompok', 'coworking', 'Meja diskusi, kafe ramah laptop, dan ruang belajar bersama Wi-Fi kencang'),
('Ruangan Rapat', 'meeting-room', 'Ruang rapat privat ber-AC untuk organisasi mahasiswa dan komunitas'),
('Gedung Event Kampus', 'event-hall', 'Aula, gedung serbaguna, dan area outdoor untuk seminar atau bazar kampus'),
('Hidden Gem', 'hidden-gem', 'Tempat makan hemat, kedai kopi tersembunyi, dan spot nongkrong mahasiswa');

-- 4. Seed Users (Admin, Mitra, & Mahasiswa)
INSERT INTO `users` (`cluster_id`, `full_name`, `email`, `password`, `phone_number`, `nim_ktm_verified`, `points`, `role`) VALUES
(1, 'Qonita Zalfa Zahiya', 'qonita@serumpunspot.id', '$2a$10$zHND5yzcIinEARBcyGGHMOJN5pslvaHE3BisGeqJFtDsCHpfKWr2S', '081271001105', 1, 500, 'admin'),
(NULL, 'Budi Santoso', 'budi.gor@serumpunspot.id', '$2a$10$zHND5yzcIinEARBcyGGHMOJN5pslvaHE3BisGeqJFtDsCHpfKWr2S', '081367002211', 0, 0, 'mitra'),
(NULL, 'Sari Melati', 'sari.kopi@serumpunspot.id', '$2a$10$zHND5yzcIinEARBcyGGHMOJN5pslvaHE3BisGeqJFtDsCHpfKWr2S', '081367003322', 0, 0, 'mitra'),
(1, 'Rizky Pratama', 'rizky.mhs@ubb.ac.id', '$2a$10$zHND5yzcIinEARBcyGGHMOJN5pslvaHE3BisGeqJFtDsCHpfKWr2S', '085268004433', 1, 120, 'mahasiswa'),
(NULL, 'Dina Maharani', 'dina.umum@serumpunspot.id', '$2a$10$zHND5yzcIinEARBcyGGHMOJN5pslvaHE3BisGeqJFtDsCHpfKWr2S', '085379005544', 0, 0, 'umum');

-- 5. Seed Mitra Owners
INSERT INTO `mitra_owners` (`user_id`, `business_name`, `business_address`, `phone_number`, `bank_account`, `is_verified`) VALUES
(2, 'Mitra Lapangan & GOR Bangka Belitung', 'Area Desa Balunijuk, Kec. Merawang, Kab. Bangka', '081367002211', 'BCA - 1234567890', 1),
(3, 'Mitra Kafe & Ruang Kerja Bangka Belitung', 'Selindung, Kec. Gabek, Kota Pangkalpinang', '081367003322', 'BRI - 0987654321', 1);

-- 6. Seed Spots (Titik Lokasi SRID 4326)
INSERT INTO `spots` (`mitra_id`, `category_id`, `wilayah_id`, `spot_name`, `description`, `address`, `koordinat`, `price_per_hour`, `capacity`, `facilities_json`, `is_active`) VALUES
(1, 1, 3, 'Lapangan Olahraga Desa Balunijuk', 'Lapangan olahraga untuk futsal dan bola voli di kawasan Desa Balunijuk. Jadwal dan tarif mengikuti pilihan slot yang tersedia.', 'Area Desa Balunijuk, Kec. Merawang, Kab. Bangka', ST_GeomFromText('POINT(106.0881 -2.0762)', 4326, 'axis-order=long-lat'), 90000.00, 14, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"rompi_gratis":true,"tipe_lapangan":"sintetis"}', 1),
(1, 3, 1, 'GOR Badminton Pelangi Gabek', 'Gedung olahraga untuk badminton di kawasan Gabek. Tersedia beberapa lapangan dan fasilitas pendukung olahraga.', 'Kawasan Gabek, Kec. Gabek, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1120 -2.0945)', 4326, 'axis-order=long-lat'), 45000.00, 8, '{"wifi":true,"wifi_speed_mbps":25,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"jumlah_line":4,"sewa_raket":true}', 1),
(2, 4, 1, 'D''Lab Coffee & Eatery Selindung', 'Kafe dan tempat bersantap di Selindung untuk bekerja kelompok, menikmati kopi, atau bertemu komunitas.', 'Kawasan Selindung, Kec. Gabek, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1155 -2.0978)', 4326, 'axis-order=long-lat'), 35000.00, 15, '{"wifi":true,"wifi_speed_mbps":100,"ac":true,"proyektor":false,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 7, 2, 'Warung Kopi Tung Tau Rangkui', 'Warung kopi untuk bersantai dan menikmati minuman serta hidangan lokal di kawasan Rangkui.', 'Kec. Rangkui, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1080 -2.1255)', 4326, 'axis-order=long-lat'), 0.00, 30, '{"wifi":true,"wifi_speed_mbps":20,"ac":false,"proyektor":false,"colokan_banyak":true,"parkir_luas":false,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(1, 1, 3, 'Bangka Futsal Center (BFC)', 'Lapangan futsal di area Kampus Terpadu UBB, Balunijuk, untuk kegiatan olahraga mahasiswa dan masyarakat.', 'Area Kampus Terpadu UBB, Desa Balunijuk, Kec. Merawang, Kab. Bangka', ST_GeomFromText('POINT(106.0825 -2.0800)', 4326, 'axis-order=long-lat'), 80000, 12, '{"wifi":true,"wifi_speed_mbps":30,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"vinyl"}', 1),
(1, 1, 1, 'Gajah Mada Futsal Pangkalpinang', 'Lapangan futsal di Kota Pangkalpinang untuk latihan dan permainan bersama. Ketersediaan mengikuti jadwal yang ditampilkan.', 'Kota Pangkalpinang', ST_GeomFromText('POINT(106.1220 -2.0945)', 4326, 'axis-order=long-lat'), 95000, 14, '{"wifi":true,"wifi_speed_mbps":35,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"sintetis"}', 1),
(1, 1, 4, 'Orom Mini Soccer & Futsal Sungailiat', 'Tempat bermain mini soccer dan futsal di Kecamatan Sungailiat, sesuai untuk kegiatan olahraga kelompok.', 'Kec. Sungailiat, Kab. Bangka', ST_GeomFromText('POINT(106.1190 -1.8610)', 4326, 'axis-order=long-lat'), 85000, 12, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"vinyl"}', 1),
(1, 2, 8, 'GOR Sahabudin Bangka Belitung', 'Gedung olahraga di kawasan perkantoran pemerintah Provinsi Kepulauan Bangka Belitung, Air Itam.', 'Kawasan Perkantoran Pemprov, Air Itam, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1529 -2.1417)', 4326, 'axis-order=long-lat'), 70000, 14, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"indoor"}', 1),
(1, 2, 2, 'Lapangan Voli Taman Dealova', 'Lapangan bola voli di kawasan Taman Dealova untuk latihan dan pertandingan komunitas.', 'Kawasan Taman Dealova, Kec. Rangkui, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1080 -2.1300)', 4326, 'axis-order=long-lat'), 50000, 16, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":false,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"outdoor"}', 1),
(1, 2, 5, 'Area Voli Pantai Tanjung Pendam', 'Area terbuka di sekitar Pantai Tanjung Pendam untuk permainan bola voli dan aktivitas luar ruang.', 'Kawasan Pantai Tanjung Pendam, Kec. Tanjungpandan, Kab. Belitung', ST_GeomFromText('POINT(107.6350 -2.7460)', 4326, 'axis-order=long-lat'), 60000, 16, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"outdoor"}', 1),
(1, 3, 7, 'GOR Badminton Kacang Pedang', 'Gedung olahraga untuk badminton di kawasan Kacang Pedang, Kota Pangkalpinang.', 'Kacang Pedang, Kec. Gerunggang, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1250 -2.1100)', 4326, 'axis-order=long-lat'), 50000, 6, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"jumlah_line":3}', 1),
(1, 3, 4, 'GOR Bina Satria Sungailiat', 'Gedung olahraga untuk badminton di Kecamatan Sungailiat, Kabupaten Bangka.', 'Kec. Sungailiat, Kab. Bangka', ST_GeomFromText('POINT(106.1250 -1.8580)', 4326, 'axis-order=long-lat'), 40000, 6, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":false,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"jumlah_line":2}', 1),
(1, 3, 5, 'GOR Tanjungpandan Belitung', 'Gedung olahraga badminton di Kecamatan Tanjungpandan dengan area untuk kegiatan olahraga komunitas.', 'Kec. Tanjungpandan, Kab. Belitung', ST_GeomFromText('POINT(107.6460 -2.7500)', 4326, 'axis-order=long-lat'), 50000, 8, '{"wifi":true,"wifi_speed_mbps":25,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"jumlah_line":4}', 1),
(2, 4, 3, 'Kopi Paman Balunijuk', 'Kedai kopi di Desa Balunijuk yang menyediakan suasana santai untuk belajar dan berkumpul.', 'Desa Balunijuk, Kec. Merawang, Kab. Bangka', ST_GeomFromText('POINT(106.0780 -2.0760)', 4326, 'axis-order=long-lat'), 20000, 12, '{"wifi":true,"wifi_speed_mbps":100,"ac":true,"proyektor":false,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 4, 1, 'Kopi Janji Jiwa & Toast Selindung', 'Kafe di kawasan Selindung untuk menikmati kopi, makanan ringan, dan bekerja dengan perangkat pribadi.', 'Selindung, Kec. Gabek, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1190 -2.1010)', 4326, 'axis-order=long-lat'), 25000, 18, '{"wifi":true,"wifi_speed_mbps":150,"ac":true,"proyektor":false,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 4, 6, 'Area Kafe Alun-Alun Taman Merdeka', 'Area kafe di sekitar Alun-Alun Taman Merdeka, Kecamatan Taman Sari, untuk bersantai dan berkumpul.', 'Kawasan Alun-Alun Taman Merdeka, Kec. Taman Sari, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1090 -2.1080)', 4326, 'axis-order=long-lat'), 30000, 16, '{"wifi":true,"wifi_speed_mbps":120,"ac":true,"proyektor":false,"colokan_banyak":true,"parkir_luas":false,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 4, 5, 'Kong Djie Coffee Siburik Tanjungpandan', 'Kedai kopi di kawasan Siburik, Tanjungpandan, untuk menikmati kopi dan berkumpul.', 'Siburik, Kec. Tanjungpandan, Kab. Belitung', ST_GeomFromText('POINT(107.6410 -2.7390)', 4326, 'axis-order=long-lat'), 25000, 14, '{"wifi":true,"wifi_speed_mbps":80,"ac":true,"proyektor":false,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 5, 9, 'Meeting Room Hotel Santika Bangka', 'Ruang pertemuan di kawasan Hotel Santika Bangka, Pangkalan Baru, untuk rapat dan acara kelompok.', 'Jl. Soekarno Hatta, Kec. Pangkalanbaru, Kab. Bangka Tengah', ST_GeomFromText('POINT(106.1000 -2.1600)', 4326, 'axis-order=long-lat'), 75000, 12, '{"wifi":true,"wifi_speed_mbps":100,"ac":true,"proyektor":true,"colokan_banyak":true,"parkir_luas":true,"kantin":false,"mushola":false,"buka_malam":true,"harga_mahasiswa":true,"papan_tulis":true}', 1),
(2, 5, 2, 'Meeting Room Cordela Hotel Pangkalpinang', 'Ruang pertemuan hotel di Kota Pangkalpinang untuk rapat, diskusi, dan kegiatan kelompok.', 'Jl. Hamidah, kawasan Batin Tikal, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1020 -2.1240)', 4326, 'axis-order=long-lat'), 65000, 10, '{"wifi":true,"wifi_speed_mbps":75,"ac":true,"proyektor":true,"colokan_banyak":true,"parkir_luas":false,"kantin":false,"mushola":false,"buka_malam":true,"harga_mahasiswa":true,"papan_tulis":true}', 1),
(2, 6, 3, 'Gedung Balai Besar Peradaban (BBP) UBB', 'Gedung kegiatan dan pertemuan di Kampus Terpadu Universitas Bangka Belitung, Balunijuk.', 'Kampus Terpadu UBB, Desa Balunijuk, Kec. Merawang, Kab. Bangka', ST_GeomFromText('POINT(106.0870 -2.0820)', 4326, 'axis-order=long-lat'), 350000, 150, '{"wifi":true,"wifi_speed_mbps":100,"ac":true,"proyektor":true,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"area_bazar":true}', 1),
(1, 6, 9, 'Novotel Bangka Hotel & Convention Center', 'Hotel dan pusat konvensi di kawasan Jalan Soekarno Hatta, Pangkalan Baru, untuk kegiatan dan acara.', 'Jl. Soekarno Hatta Km. 5, Kec. Pangkalanbaru, Kab. Bangka Tengah', ST_GeomFromText('POINT(106.1050 -2.1650)', 4326, 'axis-order=long-lat'), 650000, 300, '{"wifi":true,"wifi_speed_mbps":150,"ac":true,"proyektor":true,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":false,"area_bazar":true}', 1),
(1, 6, 8, 'Studio Musik & Rekaman Bukit Intan', 'Studio untuk latihan musik dan rekaman di Kecamatan Bukit Intan, Kota Pangkalpinang.', 'Kec. Bukit Intan, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1270 -2.1600)', 4326, 'axis-order=long-lat'), 150000, 20, '{"wifi":true,"wifi_speed_mbps":100,"ac":true,"proyektor":true,"colokan_banyak":true,"parkir_luas":true,"kantin":false,"mushola":false,"buka_malam":true,"harga_mahasiswa":true,"studio_konten":true}', 1),
(2, 7, 3, 'Warung Kopi Akiong Balunijuk', 'Warung kopi di Desa Balunijuk untuk menikmati minuman dan berkumpul dengan suasana santai.', 'Desa Balunijuk, Kec. Merawang, Kab. Bangka', ST_GeomFromText('POINT(106.0730 -2.0850)', 4326, 'axis-order=long-lat'), 0, 30, '{"wifi":true,"wifi_speed_mbps":35,"ac":false,"proyektor":false,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 7, 4, 'Warkop Tung Tau Sungailiat', 'Warung kopi di Kecamatan Sungailiat untuk menikmati minuman dan hidangan lokal.', 'Kec. Sungailiat, Kab. Bangka', ST_GeomFromText('POINT(106.1110 -1.8670)', 4326, 'axis-order=long-lat'), 0, 28, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 7, 5, 'Kopi Ake Tanjungpandan', 'Kedai kopi di kawasan Tanjungpandan, Belitung, untuk menikmati kopi dan bersantai.', 'Kawasan Tanjungpandan, Kab. Belitung', ST_GeomFromText('POINT(107.6300 -2.7550)', 4326, 'axis-order=long-lat'), 0, 26, '{"wifi":true,"wifi_speed_mbps":40,"ac":false,"proyektor":false,"colokan_banyak":true,"parkir_luas":false,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1);

-- Canonical Google Maps coordinates, stored as POINT(longitude latitude).
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.0858 -2.0628)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 1;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1032 -2.0965)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 2;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1089 -2.0886)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 3;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1135 -2.1264)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 4;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.0812 -2.0695)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 5;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1172 -2.1338)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 6;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1185 -1.8632)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 7;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1436 -2.1489)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 8;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1098 -2.1198)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 9;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(107.6258 -2.7426)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 10;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1014 -2.1225)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 11;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1142 -1.8554)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 12;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(107.6384 -2.7392)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 13;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.0834 -2.0668)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 14;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1095 -2.0872)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 15;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1144 -2.1232)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 16;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(107.6322 -2.7415)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 17;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1356 -2.1728)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 18;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1156 -2.1258)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 19;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.0748 -2.0724)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 20;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1342 -2.1712)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 21;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1368 -2.1422)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 22;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.0846 -2.0645)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 23;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(106.1165 -1.8578)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 24;
UPDATE `spots` SET `koordinat` = ST_GeomFromText('POINT(107.6315 -2.7405)', 4326, 'axis-order=long-lat') WHERE `spot_id` = 25;

-- 7. Booking sampel hari ini, besok, dan satu booking selesai untuk alur ulasan.
INSERT INTO `bookings` (`user_id`, `spot_id`, `booking_date`, `start_time`, `end_time`, `total_price`, `booking_type`, `split_code`, `status`, `admin_note`) VALUES
(4, 1, CURDATE(), '16:00:00', '18:00:00', 180000, 'patungan_mahasiswa', 'SRMP-BB001', 'patungan_berjalan', 'Contoh slot patungan terbuka.'),
(5, 3, CURDATE(), '19:00:00', '20:00:00', 35000, 'reguler', NULL, 'terkonfirmasi', 'Contoh slot sudah dibooking.'),
(5, 6, CURDATE(), '18:00:00', '20:00:00', 190000, 'reguler', NULL, 'menunggu_pembayaran', 'Contoh booking menunggu pembayaran.'),
(4, 2, CURDATE(), '15:00:00', '16:00:00', 45000, 'reguler', NULL, 'terkonfirmasi', 'Contoh slot badminton terisi.'),
(5, 10, CURDATE(), '20:00:00', '21:00:00', 60000, 'reguler', NULL, 'terkonfirmasi', 'Contoh booking malam.'),
(4, 19, CURDATE(), '21:00:00', '22:00:00', 65000, 'patungan_mahasiswa', 'SRMP-BB002', 'patungan_berjalan', 'Patungan ruang rapat terbuka.'),
(5, 17, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '09:00:00', '11:00:00', 50000, 'reguler', NULL, 'terkonfirmasi', 'Booking besok pagi.'),
(5, 18, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00', '16:00:00', 150000, 'patungan_mahasiswa', 'SRMP-BB003', 'patungan_berjalan', 'Patungan ruang rapat terbuka.'),
(5, 23, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '18:00:00', '20:00:00', 0, 'reguler', NULL, 'terkonfirmasi', 'Kunjungan hidden gem.'),
(4, 7, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:00:00', '11:00:00', 85000, 'reguler', NULL, 'terkonfirmasi', 'Futsal Sungailiat.'),
(4, 2, DATE_SUB(CURDATE(), INTERVAL 1 DAY), '17:00:00', '18:00:00', 45000, 'reguler', NULL, 'selesai', 'Booking selesai untuk contoh ulasan.');

INSERT INTO `split_payments` (`booking_id`, `user_id`, `participant_name`, `amount`, `platform_fee`, `payment_status`) VALUES
(1, 4, 'Rizky Pratama', 12858, 1000, 'pending'),
(6, 4, 'Rizky Pratama', 6500, 1000, 'pending'),
(8, 5, 'Dina Maharani', 12500, 1000, 'pending');

INSERT INTO `spot_images` (`spot_id`, `image_path`, `image_type`) VALUES
(1, '/photos/spot-01.jpg', 'utama'), (2, '/photos/spot-02.jpg', 'utama'),
(3, '/photos/spot-03.jpg', 'utama'), (4, '/photos/spot-04.jpg', 'utama'),
(5, '/photos/spot-05.jpg', 'utama'), (6, '/photos/spot-06.jpg', 'utama'),
(7, '/photos/spot-07.jpg', 'utama'), (8, '/photos/spot-08.jpg', 'utama'),
(9, '/photos/spot-09.jpg', 'utama'), (10, '/photos/spot-10.jpg', 'utama'),
(11, '/photos/spot-11.jpg', 'utama'), (12, '/photos/spot-12.jpg', 'utama'),
(13, '/photos/spot-13.jpg', 'utama'), (14, '/photos/spot-14.jpg', 'utama'),
(15, '/photos/spot-15.jpg', 'utama'), (16, '/photos/spot-16.jpg', 'utama'),
(17, '/photos/spot-17.jpg', 'utama'), (18, '/photos/spot-18.jpg', 'utama'),
(19, '/photos/spot-19.jpg', 'utama'), (20, '/photos/spot-20.jpg', 'utama'),
(21, '/photos/spot-21.jpg', 'utama'), (22, '/photos/spot-22.jpg', 'utama'),
(23, '/photos/spot-23.jpg', 'utama'), (24, '/photos/spot-24.jpg', 'utama'),
(25, '/photos/spot-25.jpg', 'utama');

INSERT INTO `spot_reviews` (`spot_id`, `user_id`, `rating`, `wifi_score`, `comment`) VALUES
(1, 4, 5, 4, 'Lapangan desa cocok untuk olahraga bersama dan lokasinya mudah ditemukan di Balunijuk.'),
(2, 5, 5, 4, 'Lapangan badminton di Gabek nyaman untuk bermain bersama teman.'),
(3, 4, 5, 5, 'Suasana kafe Selindung nyaman untuk bertemu dan bekerja bersama.'),
(4, 5, 4, 4, 'Tempat singgah yang santai untuk menikmati kopi di Rangkui.'),
(5, 4, 4, 4, 'Lapangan futsal dekat kampus memudahkan kami mengatur kegiatan olahraga.'),
(6, 5, 5, 4, 'Pilihan lapangan futsal yang praktis untuk bermain di Pangkalpinang.'),
(7, 4, 4, 3, 'Tempat mini soccer dan futsal yang pas untuk bermain dalam kelompok.'),
(8, 5, 5, 4, 'Lokasi gedung olahraga mudah dijangkau dari kawasan Air Itam.'),
(9, 4, 4, 3, 'Lapangan voli terbuka cocok untuk latihan bersama komunitas.'),
(10, 5, 4, 3, 'Area pantai memberi suasana berbeda untuk bermain bola voli.'),
(11, 4, 5, 4, 'Lapangan badminton di kawasan Kacang Pedang cocok untuk latihan rutin.'),
(12, 5, 4, 3, 'Tempat bermain badminton yang nyaman di Sungailiat.'),
(13, 4, 4, 3, 'GOR badminton mudah dijangkau saat berada di Tanjungpandan.'),
(14, 5, 5, 5, 'Kopi dan suasana kedai Balunijuk cocok untuk belajar bersama.'),
(15, 4, 5, 5, 'Tempat nyaman untuk menikmati kopi dan bekerja di kawasan Selindung.'),
(16, 5, 4, 5, 'Area sekitar Taman Merdeka enak untuk bersantai setelah beraktivitas.'),
(17, 4, 5, 4, 'Kedai kopi di Siburik nyaman untuk bertemu teman.'),
(18, 4, 5, 5, 'Ruang pertemuan hotel cocok untuk rapat dan kegiatan kelompok.'),
(19, 5, 4, 4, 'Lokasi ruang pertemuan praktis untuk agenda di Pangkalpinang.'),
(20, 4, 5, 5, 'Gedung kampus mendukung kegiatan dan pertemuan komunitas.'),
(21, 5, 5, 5, 'Lokasi hotel dan convention center sesuai untuk acara berskala besar.'),
(22, 4, 5, 5, 'Studio musik membantu sesi latihan dan rekaman berjalan nyaman.'),
(23, 5, 5, 4, 'Warung kopi Balunijuk nyaman untuk beristirahat dan berkumpul.'),
(24, 4, 4, 3, 'Warkop di Sungailiat cocok untuk singgah dan menikmati hidangan lokal.'),
(25, 5, 5, 4, 'Kedai kopi di Tanjungpandan memberi tempat santai untuk melepas penat.');

-- 8. Seed Geo Ads (Sewa Alat Event, Geo-Catering, & Promoted Pin UMKM)
INSERT INTO `geo_ads` (`mitra_id`, `wilayah_id`, `business_name`, `service_type`, `item_name`, `price`, `description`, `phone_number`, `location`, `is_active`) VALUES
(1, 3, 'Balunijuk Event & Sport Rental', 'sewa_perlengkapan', 'Paket Sound System & Proyektor Seminar', 250000.00, 'Gratis antar-jemput radius 5 km sekitar kampus.', '081367002211', ST_GeomFromText('POINT(106.0875 -2.0770)', 4326, 'axis-order=long-lat'), 1),
(2, 1, 'Dapur Katering Mahasiswa Babel', 'geo_catering', 'Paket Nasi Kotak Rapat & Seminar (Min. 20 Box)', 15000.00, 'Pengantaran tepat waktu ke lokasi gedung acara atau ruang rapat.', '081367003322', ST_GeomFromText('POINT(106.1150 -2.0980)', 4326, 'axis-order=long-lat'), 1);

-- 9. Seed Vouchers
INSERT INTO `vouchers` (`merchant_name`, `title`, `ktm_only`, `points_required`, `quota`) VALUES
('Kopi Paman Balunijuk', 'Diskon 25% Paket Nugas + Es Kopi Susu (Khusus KTM)', 1, 50, 100),
('Lapangan Olahraga Desa Balunijuk', 'Potongan Rp20.000 Sewa Lapangan Futsal/Voli Jam Siang', 1, 100, 50);

-- =========================================================================
-- CONTOH QUERY GEOSPASIAL UTAMA (SIAP DIUJI DI PHPMYADMIN / HEIDISQL)
-- =========================================================================

-- Query 1: Mencari Spot Terdekat dalam Radius 10 KM dari Kampus UBB
-- SELECT s.spot_id, s.spot_name, c.category_name, s.price_per_hour,
--        ROUND(ST_Distance_Sphere(s.koordinat, ST_GeomFromText('POINT(106.0858 -2.0785)', 4326, 'axis-order=long-lat')) / 1000, 2) AS jarak_km
-- FROM spots s
-- JOIN categories c ON s.category_id = c.category_id
-- WHERE ST_Distance_Sphere(s.koordinat, ST_GeomFromText('POINT(106.0858 -2.0785)', 4326, 'axis-order=long-lat')) <= 10000
-- ORDER BY jarak_km ASC;

-- Query 2: Deteksi Otomatis Wilayah Kecamatan dari Titik Koordinat Spot
-- SELECT wilayah_id, kabupaten_kota, kecamatan
-- FROM wilayah_babel
-- WHERE ST_Contains(batas_wilayah, ST_GeomFromText('POINT(106.1155 -2.0978)', 4326, 'axis-order=long-lat'));
