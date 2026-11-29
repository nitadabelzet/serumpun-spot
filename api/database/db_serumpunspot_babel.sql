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
(3, 'Universitas Bangka Belitung', 'UBB', 'Kampus Terpadu UBB, Balunijuk, Kec. Merawang, Kab. Bangka', ST_GeomFromText('POINT(106.0858 -2.0785)', 4326, 'axis-order=long-lat')),
(1, 'Institut Sains dan Bisnis Atma Luhur', 'ISB Atma Luhur', 'Jl. Jend. Sudirman, Selindung Baru, Kec. Gabek, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1147 -2.0964)', 4326, 'axis-order=long-lat')),
(7, 'Universitas Anak Bangsa', 'UNABA', 'Kacang Pedang, Kec. Gerunggang, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1280 -2.1080)', 4326, 'axis-order=long-lat')),
(9, 'Universitas Muhammadiyah Bangka Belitung', 'Unmuh Babel', 'Pangkalanbaru, Kab. Bangka Tengah', ST_GeomFromText('POINT(106.0932851 -2.1459202)', 4326, 'axis-order=long-lat')),
(10, 'Institut Agama Islam Negeri Syaikh Abdurrahman Siddik', 'IAIN SAS Babel', 'Petaling, Kec. Mendo Barat, Kab. Bangka', ST_GeomFromText('POINT(105.9510 -2.0580)', 4326, 'axis-order=long-lat')),
(6, 'Poltekkes Kemenkes Pangkalpinang', 'Poltekkes Babel', 'Padang Baru, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1060 -2.1100)', 4326, 'axis-order=long-lat')),
(2, 'Sekolah Tinggi Ilmu Hukum Pertiba', 'STIH Pertiba', 'Jl. Adhyaksa, Kec. Rangkui, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1037957 -2.1254201)', 4326, 'axis-order=long-lat')),
(8, 'Institut Citra Internasional', 'ICI', 'Kec. Bukit Intan, Kota Pangkalpinang', ST_GeomFromText('POINT(106.1250 -2.1580)', 4326, 'axis-order=long-lat')),
(6, 'UPBJJ Universitas Terbuka Pangkalpinang', 'UT Babel', 'Pangkalpinang, Provinsi Kepulauan Bangka Belitung', ST_GeomFromText('POINT(106.1080 -2.1050)', 4326, 'axis-order=long-lat')),
(4, 'Politeknik Manufaktur Negeri Bangka Belitung', 'Polman Babel', 'Kawasan Industri Air Kantung, Sungailiat, Kab. Bangka', ST_GeomFromText('POINT(106.1313889 -1.8525665)', 4326, 'axis-order=long-lat')),
(4, 'STISIPOL Pahlawan 12', 'STISIPOL Pahlawan 12', 'Sungailiat, Kab. Bangka', ST_GeomFromText('POINT(106.1150 -1.8600)', 4326, 'axis-order=long-lat')),
(5, 'Akademi Manajemen Belitung', 'AMB', 'Tanjungpandan, Kab. Belitung', ST_GeomFromText('POINT(107.6385 -2.7418)', 4326, 'axis-order=long-lat')),
(5, 'Politeknik Belitung', 'Polbel', 'Tanjungpandan, Kab. Belitung', ST_GeomFromText('POINT(107.6520 -2.7580)', 4326, 'axis-order=long-lat')),
(11, 'Sentra Layanan Universitas Terbuka Belitung Timur', 'SALUT Belitung Timur', 'Manggar, Kab. Belitung Timur', ST_GeomFromText('POINT(108.2774696 -2.8658602)', 4326, 'axis-order=long-lat'));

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
(1, 'Qonita Zalfa Zahiya', 'qonita@serumpunspot.id', '$2y$10$hashedpasswordadmin01', '081271001105', 1, 500, 'admin'),
(NULL, 'Budi Santoso', 'budi.gor@serumpunspot.id', '$2y$10$hashedpasswordmitra01', '081367002211', 0, 0, 'mitra'),
(NULL, 'Sari Melati', 'sari.kopi@serumpunspot.id', '$2y$10$hashedpasswordmitra02', '081367003322', 0, 0, 'mitra'),
(1, 'Rizky Pratama', 'rizky.mhs@ubb.ac.id', '$2y$10$hashedpasswordmhs01', '085268004433', 1, 120, 'mahasiswa'),
(NULL, 'Dina Maharani', 'dina.umum@serumpunspot.id', '$2y$10$hashedpasswordumum01', '085379005544', 0, 0, 'umum');

-- 5. Seed Mitra Owners
INSERT INTO `mitra_owners` (`user_id`, `business_name`, `business_address`, `phone_number`, `bank_account`, `is_verified`) VALUES
(2, 'GOR Serumpun Sport Center', 'Jl. Raya Balunijuk No. 18, Merawang, Bangka', '081367002211', 'BCA - 1234567890', 1),
(3, 'Kedai Kopi Sudut Kampus & Ruang Diskusi', 'Jl. Jend. Sudirman, Selindung, Pangkalpinang', '081367003322', 'BRI - 0987654321', 1);

-- 6. Seed Spots (Titik Lokasi SRID 4326)
INSERT INTO `spots` (`mitra_id`, `category_id`, `wilayah_id`, `spot_name`, `description`, `address`, `koordinat`, `price_per_hour`, `capacity`, `facilities_json`, `is_active`) VALUES
(1, 1, 3, 'Lapangan Futsal & Voli Balunijuk Arena', 'Lapangan sintetis standar turnamen, tarif siang Rp90.000 dan malam Rp125.000 per jam.', 'Jl. Raya Balunijuk No. 18, Merawang', ST_GeomFromText('POINT(106.0881 -2.0762)', 4326, 'axis-order=long-lat'), 90000.00, 14, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"rompi_gratis":true,"tipe_lapangan":"sintetis"}', 1),
(1, 3, 1, 'GOR Badminton Gabek Smash', 'Empat line karpet standar dengan pencahayaan LED anti-silau, tersedia sewa raket.', 'Jl. Raya Gabek Permai, Pangkalpinang', ST_GeomFromText('POINT(106.1120 -2.0945)', 4326, 'axis-order=long-lat'), 45000.00, 8, '{"wifi":true,"wifi_speed_mbps":25,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"jumlah_line":4,"sewa_raket":true}', 1),
(2, 5, 1, 'Ruang Rapat & Kerja Kelompok Sudut Selindung', 'Ruang privat full AC dengan proyektor, papan tulis, dan Wi-Fi 100 Mbps.', 'Jl. Jend. Sudirman No. 45, Selindung', ST_GeomFromText('POINT(106.1155 -2.0978)', 4326, 'axis-order=long-lat'), 35000.00, 15, '{"wifi":true,"wifi_speed_mbps":100,"ac":true,"proyektor":true,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true,"papan_tulis":true}', 1),
(2, 7, 2, 'Warung Kopi & Nasi Bakar Hidden Gem Rangkui', 'Tempat makan hemat paket mahasiswa mulai Rp12.000 dengan suasana tenang.', 'Gg. Melati II, Rangkui, Pangkalpinang', ST_GeomFromText('POINT(106.1080 -2.1255)', 4326, 'axis-order=long-lat'), 0.00, 30, '{"wifi":true,"wifi_speed_mbps":20,"ac":false,"proyektor":false,"colokan_banyak":true,"parkir_luas":false,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(1, 1, 3, 'Vinyl Futsal UBB Corner', 'Lapangan vinyl indoor dekat kampus, tarif siang Rp80.000 dan malam Rp110.000.', 'Kampus Terpadu UBB, Balunijuk', ST_GeomFromText('POINT(106.0825 -2.0800)', 4326, 'axis-order=long-lat'), 80000, 12, '{"wifi":true,"wifi_speed_mbps":30,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"vinyl"}', 1),
(1, 1, 1, 'Gabek Five Futsal', 'Lapangan sintetis berpenerangan malam, tarif malam Rp120.000 per jam.', 'Selindung Baru, Gabek, Pangkalpinang', ST_GeomFromText('POINT(106.1220 -2.0945)', 4326, 'axis-order=long-lat'), 95000, 14, '{"wifi":true,"wifi_speed_mbps":35,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"sintetis"}', 1),
(1, 1, 4, 'Sungailiat Mini Soccer & Futsal', 'Lapangan vinyl multifungsi dengan tarif siang dan malam yang terjangkau.', 'Sungailiat, Kab. Bangka', ST_GeomFromText('POINT(106.1190 -1.8610)', 4326, 'axis-order=long-lat'), 85000, 12, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"vinyl"}', 1),
(1, 2, 3, 'Voli Indoor Balunijuk Smash', 'Lapangan indoor dekat kampus dengan net standar, bola, dan ruang ganti.', 'Balunijuk, Merawang, Kab. Bangka', ST_GeomFromText('POINT(106.0900 -2.0740)', 4326, 'axis-order=long-lat'), 70000, 14, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"indoor"}', 1),
(1, 2, 2, 'Lapangan Voli Taman Rangkui', 'Lapangan outdoor teduh untuk latihan komunitas dan pertandingan persahabatan.', 'Kec. Rangkui, Pangkalpinang', ST_GeomFromText('POINT(106.1050 -2.1300)', 4326, 'axis-order=long-lat'), 50000, 16, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":false,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"outdoor"}', 1),
(1, 2, 5, 'Voli Pantai Tanjungpandan', 'Lapangan outdoor dengan penyewaan bola dan area duduk komunitas.', 'Tanjungpandan, Kab. Belitung', ST_GeomFromText('POINT(107.6350 -2.7460)', 4326, 'axis-order=long-lat'), 60000, 16, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true,"tipe_lapangan":"outdoor"}', 1),
(1, 3, 6, 'Taman Sari Badminton Hall', 'Tiga line badminton indoor, tersedia sewa raket dan shuttlecock.', 'Kec. Taman Sari, Pangkalpinang', ST_GeomFromText('POINT(106.1090 -2.1030)', 4326, 'axis-order=long-lat'), 50000, 6, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"jumlah_line":3}', 1),
(1, 3, 4, 'Sungailiat Shuttle Arena', 'Dua line badminton dengan lantai vinyl dan parkir luas.', 'Sungailiat, Kab. Bangka', ST_GeomFromText('POINT(106.1250 -1.8580)', 4326, 'axis-order=long-lat'), 40000, 6, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":false,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"jumlah_line":2}', 1),
(1, 3, 5, 'GOR Belitung Smash Point', 'Empat line badminton dekat pusat Tanjungpandan dengan tribun kecil.', 'Tanjungpandan, Kab. Belitung', ST_GeomFromText('POINT(107.6460 -2.7500)', 4326, 'axis-order=long-lat'), 50000, 8, '{"wifi":true,"wifi_speed_mbps":25,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"jumlah_line":4}', 1),
(2, 4, 3, 'Ruang Nugas Balunijuk', 'Ruang kerja kelompok dengan Wi-Fi 100 Mbps, colokan setiap meja, dan kopi lokal.', 'Balunijuk, Merawang, Kab. Bangka', ST_GeomFromText('POINT(106.0780 -2.0760)', 4326, 'axis-order=long-lat'), 20000, 12, '{"wifi":true,"wifi_speed_mbps":100,"ac":true,"proyektor":false,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 4, 1, 'Selindung Study Cafe', 'Kafe ramah laptop dengan Wi-Fi 150 Mbps, banyak colokan, dan menu mahasiswa.', 'Selindung Baru, Gabek, Pangkalpinang', ST_GeomFromText('POINT(106.1190 -2.1010)', 4326, 'axis-order=long-lat'), 25000, 18, '{"wifi":true,"wifi_speed_mbps":150,"ac":true,"proyektor":false,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 4, 6, 'Taman Sari Co-Study Space', 'Area belajar tenang dengan ruang diskusi, Wi-Fi cepat, dan minuman ringan.', 'Kec. Taman Sari, Pangkalpinang', ST_GeomFromText('POINT(106.1050 -2.1080)', 4326, 'axis-order=long-lat'), 30000, 16, '{"wifi":true,"wifi_speed_mbps":120,"ac":true,"proyektor":false,"colokan_banyak":true,"parkir_luas":false,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 4, 5, 'Belitung Work & Brew', 'Kafe kerja dekat pusat Tanjungpandan dengan Wi-Fi 80 Mbps dan meja komunal.', 'Tanjungpandan, Kab. Belitung', ST_GeomFromText('POINT(107.6410 -2.7390)', 4326, 'axis-order=long-lat'), 25000, 14, '{"wifi":true,"wifi_speed_mbps":80,"ac":true,"proyektor":false,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 5, 7, 'Meeting Room Gerunggang Pro', 'Ruang rapat privat AC dengan proyektor, papan tulis, dan kapasitas 12 orang.', 'Kacang Pedang, Gerunggang, Pangkalpinang', ST_GeomFromText('POINT(106.1320 -2.1090)', 4326, 'axis-order=long-lat'), 75000, 12, '{"wifi":true,"wifi_speed_mbps":100,"ac":true,"proyektor":true,"colokan_banyak":true,"parkir_luas":true,"kantin":false,"mushola":false,"buka_malam":true,"harga_mahasiswa":true,"papan_tulis":true}', 1),
(2, 5, 2, 'Ruang Rapat Rangkui Corner', 'Ruang rapat ber-AC dengan proyektor, papan tulis, dan fasilitas air minum.', 'Kec. Rangkui, Pangkalpinang', ST_GeomFromText('POINT(106.1020 -2.1240)', 4326, 'axis-order=long-lat'), 65000, 10, '{"wifi":true,"wifi_speed_mbps":75,"ac":true,"proyektor":true,"colokan_banyak":true,"parkir_luas":false,"kantin":false,"mushola":false,"buka_malam":true,"harga_mahasiswa":true,"papan_tulis":true}', 1),
(2, 6, 3, 'Aula Serumpun UBB', 'Aula seminar kapasitas 150 orang dengan panggung, layar proyektor, dan area registrasi.', 'Balunijuk, Merawang, Kab. Bangka', ST_GeomFromText('POINT(106.0870 -2.0820)', 4326, 'axis-order=long-lat'), 350000, 150, '{"wifi":true,"wifi_speed_mbps":100,"ac":true,"proyektor":true,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":true,"area_bazar":true}', 1),
(1, 6, 6, 'Pangkalpinang Convention Hall', 'Gedung acara kapasitas 300 orang, cocok untuk seminar, pameran, dan bazar.', 'Kec. Taman Sari, Pangkalpinang', ST_GeomFromText('POINT(106.1110 -2.1010)', 4326, 'axis-order=long-lat'), 650000, 300, '{"wifi":true,"wifi_speed_mbps":150,"ac":true,"proyektor":true,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":true,"buka_malam":true,"harga_mahasiswa":false,"area_bazar":true}', 1),
(1, 6, 8, 'Bukit Intan Music & Content Studio', 'Studio musik dan konten kreatif dengan ruang tunggu dan kapasitas produksi 20 orang.', 'Kec. Bukit Intan, Pangkalpinang', ST_GeomFromText('POINT(106.1270 -2.1600)', 4326, 'axis-order=long-lat'), 150000, 20, '{"wifi":true,"wifi_speed_mbps":100,"ac":true,"proyektor":true,"colokan_banyak":true,"parkir_luas":true,"kantin":false,"mushola":false,"buka_malam":true,"harga_mahasiswa":true,"studio_konten":true}', 1),
(2, 7, 3, 'Warung Kopi Kebun Balunijuk', 'Kedai tersembunyi dengan kopi lokal dan menu mahasiswa mulai Rp12.000.', 'Balunijuk, Merawang, Kab. Bangka', ST_GeomFromText('POINT(106.0730 -2.0850)', 4326, 'axis-order=long-lat'), 0, 30, '{"wifi":true,"wifi_speed_mbps":35,"ac":false,"proyektor":false,"colokan_banyak":true,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 7, 4, 'Kedai Lada Kecil Sungailiat', 'Kuliner lokal sederhana dengan porsi ramah kantong dan area duduk rindang.', 'Sungailiat, Kab. Bangka', ST_GeomFromText('POINT(106.1110 -1.8670)', 4326, 'axis-order=long-lat'), 0, 28, '{"wifi":false,"wifi_speed_mbps":0,"ac":false,"proyektor":false,"colokan_banyak":false,"parkir_luas":true,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1),
(2, 7, 5, 'Kopi Senja Belitung', 'Kedai kopi kecil di gang lokal dengan menu mahasiswa dan suasana sore yang tenang.', 'Tanjungpandan, Kab. Belitung', ST_GeomFromText('POINT(107.6300 -2.7550)', 4326, 'axis-order=long-lat'), 0, 26, '{"wifi":true,"wifi_speed_mbps":40,"ac":false,"proyektor":false,"colokan_banyak":true,"parkir_luas":false,"kantin":true,"mushola":false,"buka_malam":true,"harga_mahasiswa":true}', 1);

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
(1, '/illustrations/futsal.svg', 'utama'), (2, '/illustrations/badminton.svg', 'utama'),
(3, '/illustrations/meeting.svg', 'utama'), (4, '/illustrations/hidden-gem.svg', 'utama'),
(5, '/illustrations/futsal.svg', 'utama'), (6, '/illustrations/futsal.svg', 'utama'),
(7, '/illustrations/futsal.svg', 'utama'), (8, '/illustrations/voli.svg', 'utama'),
(9, '/illustrations/voli.svg', 'utama'), (10, '/illustrations/voli.svg', 'utama'),
(11, '/illustrations/badminton.svg', 'utama'), (12, '/illustrations/badminton.svg', 'utama'),
(13, '/illustrations/badminton.svg', 'utama'), (14, '/illustrations/coworking.svg', 'utama'),
(15, '/illustrations/coworking.svg', 'utama'), (16, '/illustrations/coworking.svg', 'utama'),
(17, '/illustrations/coworking.svg', 'utama'), (18, '/illustrations/meeting.svg', 'utama'),
(19, '/illustrations/meeting.svg', 'utama'), (20, '/illustrations/event.svg', 'utama'),
(21, '/illustrations/event.svg', 'utama'), (22, '/illustrations/event.svg', 'utama'),
(23, '/illustrations/hidden-gem.svg', 'utama'), (24, '/illustrations/hidden-gem.svg', 'utama'),
(25, '/illustrations/hidden-gem.svg', 'utama');

INSERT INTO `spot_reviews` (`spot_id`, `user_id`, `rating`, `wifi_score`, `comment`) VALUES
(1, 4, 5, 4, 'Lapangan rapi dan dekat kampus.'), (2, 5, 5, 4, 'Empat line dan pencahayaan bagus.'),
(3, 4, 5, 5, 'Proyektor dan papan tulis berfungsi baik.'), (4, 5, 4, 4, 'Tempat makan hemat dan suasananya tenang.'),
(5, 4, 4, 4, 'Vinyl nyaman untuk main bareng.'), (6, 5, 5, 4, 'Lampu malam terang dan parkir luas.'),
(7, 4, 4, 3, 'Tarifnya ramah mahasiswa.'), (8, 5, 5, 4, 'Lapangan voli indoor nyaman.'),
(9, 4, 4, 3, 'Cocok untuk latihan komunitas.'), (10, 5, 4, 3, 'Area outdoor cukup luas.'),
(11, 4, 5, 4, 'GOR bersih dan perlengkapan cukup.'), (12, 5, 4, 3, 'Lokasi tengah kota, mudah dijangkau.'),
(13, 4, 4, 3, 'Harga bersahabat dan line cukup.'), (14, 5, 5, 5, 'Wi-Fi kencang dan colokan banyak.'),
(15, 4, 5, 5, 'Enak untuk nugas dan diskusi.'), (16, 5, 4, 5, 'Suasananya tenang untuk belajar.'),
(17, 4, 5, 4, 'Meja komunalnya nyaman.'),
(18, 4, 5, 5, 'Ruang meeting privat dan lengkap.'), (19, 5, 4, 4, 'Ruang rapat tenang dan nyaman.'),
(20, 4, 5, 5, 'Aula cocok untuk seminar kampus.'), (21, 5, 5, 5, 'Kapasitas besar dan area bazar membantu.'),
(22, 4, 5, 5, 'Studio nyaman untuk produksi konten.'),
(23, 5, 5, 4, 'Kopi lokal enak dan suasananya asri.'), (24, 4, 4, 3, 'Kuliner lokal dengan harga ramah.'),
(25, 5, 5, 4, 'Hidden gem santai untuk sore hari.');

-- 8. Seed Geo Ads (Sewa Alat Event, Geo-Catering, & Promoted Pin UMKM)
INSERT INTO `geo_ads` (`mitra_id`, `wilayah_id`, `business_name`, `service_type`, `item_name`, `price`, `description`, `phone_number`, `location`, `is_active`) VALUES
(1, 3, 'Balunijuk Event & Sport Rental', 'sewa_perlengkapan', 'Paket Sound System & Proyektor Seminar', 250000.00, 'Gratis antar-jemput radius 5 km sekitar kampus.', '081367002211', ST_GeomFromText('POINT(106.0875 -2.0770)', 4326, 'axis-order=long-lat'), 1),
(2, 1, 'Dapur Katering Mahasiswa Babel', 'geo_catering', 'Paket Nasi Kotak Rapat & Seminar (Min. 20 Box)', 15000.00, 'Pengantaran tepat waktu ke lokasi gedung acara atau ruang rapat.', '081367003322', ST_GeomFromText('POINT(106.1150 -2.0980)', 4326, 'axis-order=long-lat'), 1);

-- 9. Seed Vouchers
INSERT INTO `vouchers` (`merchant_name`, `title`, `ktm_only`, `points_required`, `quota`) VALUES
('Kedai Kopi Sudut Kampus', 'Diskon 25% Paket Nugas + Es Kopi Susu (Khusus KTM)', 1, 50, 100),
('GOR Serumpun Sport Center', 'Potongan Rp20.000 Sewa Lapangan Futsal/Voli Jam Siang', 1, 100, 50);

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
