-- Data-only, repeatable update for the 25 seeded spots.
-- Keeps spot IDs unchanged so bookings, images, and related rows remain linked.
-- Coordinates use WGS 84 POINT(longitude latitude), axis-order=long-lat.
START TRANSACTION;

UPDATE spots SET spot_name = 'Lapangan Olahraga Desa Balunijuk', description = 'Lapangan olahraga untuk futsal dan bola voli di kawasan Desa Balunijuk. Jadwal dan tarif mengikuti pilihan slot yang tersedia.', address = 'Area Desa Balunijuk, Kec. Merawang, Kab. Bangka', wilayah_id = 3, koordinat = ST_GeomFromText('POINT(106.0881 -2.0762)', 4326, 'axis-order=long-lat') WHERE spot_id = 1;
UPDATE spots SET spot_name = 'GOR Badminton Pelangi Gabek', description = 'Gedung olahraga untuk badminton di kawasan Gabek. Tersedia beberapa lapangan dan fasilitas pendukung olahraga.', address = 'Kawasan Gabek, Kec. Gabek, Kota Pangkalpinang', wilayah_id = 1, koordinat = ST_GeomFromText('POINT(106.1120 -2.0945)', 4326, 'axis-order=long-lat') WHERE spot_id = 2;
UPDATE spots SET spot_name = 'D''Lab Coffee & Eatery Selindung', description = 'Kafe dan tempat bersantap di Selindung untuk bekerja kelompok, menikmati kopi, atau bertemu komunitas.', address = 'Kawasan Selindung, Kec. Gabek, Kota Pangkalpinang', wilayah_id = 1, koordinat = ST_GeomFromText('POINT(106.1155 -2.0978)', 4326, 'axis-order=long-lat') WHERE spot_id = 3;
UPDATE spots SET category_id = 4, facilities_json = JSON_OBJECT('wifi', TRUE, 'wifi_speed_mbps', 100, 'ac', TRUE, 'proyektor', FALSE, 'colokan_banyak', TRUE, 'parkir_luas', TRUE, 'kantin', TRUE, 'mushola', FALSE, 'buka_malam', TRUE, 'harga_mahasiswa', TRUE) WHERE spot_id = 3;
UPDATE spots SET spot_name = 'Warung Kopi Tung Tau Rangkui', description = 'Warung kopi untuk bersantai dan menikmati minuman serta hidangan lokal di kawasan Rangkui.', address = 'Kec. Rangkui, Kota Pangkalpinang', wilayah_id = 2, koordinat = ST_GeomFromText('POINT(106.1080 -2.1255)', 4326, 'axis-order=long-lat') WHERE spot_id = 4;
UPDATE spots SET spot_name = 'Bangka Futsal Center (BFC)', description = 'Lapangan futsal di area Kampus Terpadu UBB, Balunijuk, untuk kegiatan olahraga mahasiswa dan masyarakat.', address = 'Area Kampus Terpadu UBB, Desa Balunijuk, Kec. Merawang, Kab. Bangka', wilayah_id = 3, koordinat = ST_GeomFromText('POINT(106.0825 -2.0800)', 4326, 'axis-order=long-lat') WHERE spot_id = 5;
UPDATE spots SET spot_name = 'Gajah Mada Futsal Pangkalpinang', description = 'Lapangan futsal di Kota Pangkalpinang untuk latihan dan permainan bersama. Ketersediaan mengikuti jadwal yang ditampilkan.', address = 'Kota Pangkalpinang', wilayah_id = 1, koordinat = ST_GeomFromText('POINT(106.1220 -2.0945)', 4326, 'axis-order=long-lat') WHERE spot_id = 6;
UPDATE spots SET spot_name = 'Orom Mini Soccer & Futsal Sungailiat', description = 'Tempat bermain mini soccer dan futsal di Kecamatan Sungailiat, sesuai untuk kegiatan olahraga kelompok.', address = 'Kec. Sungailiat, Kab. Bangka', wilayah_id = 4, koordinat = ST_GeomFromText('POINT(106.1190 -1.8610)', 4326, 'axis-order=long-lat') WHERE spot_id = 7;
UPDATE spots SET spot_name = 'GOR Sahabudin Bangka Belitung', description = 'Gedung olahraga di kawasan perkantoran pemerintah Provinsi Kepulauan Bangka Belitung, Air Itam.', address = 'Kawasan Perkantoran Pemprov, Air Itam, Kota Pangkalpinang', wilayah_id = 8, koordinat = ST_GeomFromText('POINT(106.1529 -2.1417)', 4326, 'axis-order=long-lat') WHERE spot_id = 8;
UPDATE spots SET spot_name = 'Lapangan Voli Taman Dealova', description = 'Lapangan bola voli di kawasan Taman Dealova untuk latihan dan pertandingan komunitas.', address = 'Kawasan Taman Dealova, Kec. Rangkui, Kota Pangkalpinang', wilayah_id = 2, koordinat = ST_GeomFromText('POINT(106.1080 -2.1300)', 4326, 'axis-order=long-lat') WHERE spot_id = 9;
UPDATE spots SET spot_name = 'Area Voli Pantai Tanjung Pendam', description = 'Area terbuka di sekitar Pantai Tanjung Pendam untuk permainan bola voli dan aktivitas luar ruang.', address = 'Kawasan Pantai Tanjung Pendam, Kec. Tanjungpandan, Kab. Belitung', wilayah_id = 5, koordinat = ST_GeomFromText('POINT(107.6350 -2.7460)', 4326, 'axis-order=long-lat') WHERE spot_id = 10;
UPDATE spots SET spot_name = 'GOR Badminton Kacang Pedang', description = 'Gedung olahraga untuk badminton di kawasan Kacang Pedang, Kota Pangkalpinang.', address = 'Kacang Pedang, Kec. Gerunggang, Kota Pangkalpinang', wilayah_id = 7, koordinat = ST_GeomFromText('POINT(106.1250 -2.1100)', 4326, 'axis-order=long-lat') WHERE spot_id = 11;
UPDATE spots SET spot_name = 'GOR Bina Satria Sungailiat', description = 'Gedung olahraga untuk badminton di Kecamatan Sungailiat, Kabupaten Bangka.', address = 'Kec. Sungailiat, Kab. Bangka', wilayah_id = 4, koordinat = ST_GeomFromText('POINT(106.1250 -1.8580)', 4326, 'axis-order=long-lat') WHERE spot_id = 12;
UPDATE spots SET spot_name = 'GOR Tanjungpandan Belitung', description = 'Gedung olahraga badminton di Kecamatan Tanjungpandan dengan area untuk kegiatan olahraga komunitas.', address = 'Kec. Tanjungpandan, Kab. Belitung', wilayah_id = 5, koordinat = ST_GeomFromText('POINT(107.6460 -2.7500)', 4326, 'axis-order=long-lat') WHERE spot_id = 13;
UPDATE spots SET spot_name = 'Kopi Paman Balunijuk', description = 'Kedai kopi di Desa Balunijuk yang menyediakan suasana santai untuk belajar dan berkumpul.', address = 'Desa Balunijuk, Kec. Merawang, Kab. Bangka', wilayah_id = 3, koordinat = ST_GeomFromText('POINT(106.0780 -2.0760)', 4326, 'axis-order=long-lat') WHERE spot_id = 14;
UPDATE spots SET spot_name = 'Kopi Janji Jiwa & Toast Selindung', description = 'Kafe di kawasan Selindung untuk menikmati kopi, makanan ringan, dan bekerja dengan perangkat pribadi.', address = 'Selindung, Kec. Gabek, Kota Pangkalpinang', wilayah_id = 1, koordinat = ST_GeomFromText('POINT(106.1190 -2.1010)', 4326, 'axis-order=long-lat') WHERE spot_id = 15;
UPDATE spots SET spot_name = 'Area Kafe Alun-Alun Taman Merdeka', description = 'Area kafe di sekitar Alun-Alun Taman Merdeka, Kecamatan Taman Sari, untuk bersantai dan berkumpul.', address = 'Kawasan Alun-Alun Taman Merdeka, Kec. Taman Sari, Kota Pangkalpinang', wilayah_id = 6, koordinat = ST_GeomFromText('POINT(106.1090 -2.1080)', 4326, 'axis-order=long-lat') WHERE spot_id = 16;
UPDATE spots SET spot_name = 'Kong Djie Coffee Siburik Tanjungpandan', description = 'Kedai kopi di kawasan Siburik, Tanjungpandan, untuk menikmati kopi dan berkumpul.', address = 'Siburik, Kec. Tanjungpandan, Kab. Belitung', wilayah_id = 5, koordinat = ST_GeomFromText('POINT(107.6410 -2.7390)', 4326, 'axis-order=long-lat') WHERE spot_id = 17;
UPDATE spots SET spot_name = 'Meeting Room Hotel Santika Bangka', description = 'Ruang pertemuan di kawasan Hotel Santika Bangka, Pangkalan Baru, untuk rapat dan acara kelompok.', address = 'Jl. Soekarno Hatta, Kec. Pangkalanbaru, Kab. Bangka Tengah', wilayah_id = 9, koordinat = ST_GeomFromText('POINT(106.1000 -2.1600)', 4326, 'axis-order=long-lat') WHERE spot_id = 18;
UPDATE spots SET spot_name = 'Meeting Room Cordela Hotel Pangkalpinang', description = 'Ruang pertemuan hotel di Kota Pangkalpinang untuk rapat, diskusi, dan kegiatan kelompok.', address = 'Jl. Hamidah, kawasan Batin Tikal, Kota Pangkalpinang', wilayah_id = 2, koordinat = ST_GeomFromText('POINT(106.1020 -2.1240)', 4326, 'axis-order=long-lat') WHERE spot_id = 19;
UPDATE spots SET spot_name = 'Gedung Balai Besar Peradaban (BBP) UBB', description = 'Gedung kegiatan dan pertemuan di Kampus Terpadu Universitas Bangka Belitung, Balunijuk.', address = 'Kampus Terpadu UBB, Desa Balunijuk, Kec. Merawang, Kab. Bangka', wilayah_id = 3, koordinat = ST_GeomFromText('POINT(106.0870 -2.0820)', 4326, 'axis-order=long-lat') WHERE spot_id = 20;
UPDATE spots SET spot_name = 'Novotel Bangka Hotel & Convention Center', description = 'Hotel dan pusat konvensi di kawasan Jalan Soekarno Hatta, Pangkalan Baru, untuk kegiatan dan acara.', address = 'Jl. Soekarno Hatta Km. 5, Kec. Pangkalanbaru, Kab. Bangka Tengah', wilayah_id = 9, koordinat = ST_GeomFromText('POINT(106.1050 -2.1650)', 4326, 'axis-order=long-lat') WHERE spot_id = 21;
UPDATE spots SET spot_name = 'Studio Musik & Rekaman Bukit Intan', description = 'Studio untuk latihan musik dan rekaman di Kecamatan Bukit Intan, Kota Pangkalpinang.', address = 'Kec. Bukit Intan, Kota Pangkalpinang', wilayah_id = 8, koordinat = ST_GeomFromText('POINT(106.1270 -2.1600)', 4326, 'axis-order=long-lat') WHERE spot_id = 22;
UPDATE spots SET spot_name = 'Warung Kopi Akiong Balunijuk', description = 'Warung kopi di Desa Balunijuk untuk menikmati minuman dan berkumpul dengan suasana santai.', address = 'Desa Balunijuk, Kec. Merawang, Kab. Bangka', wilayah_id = 3, koordinat = ST_GeomFromText('POINT(106.0730 -2.0850)', 4326, 'axis-order=long-lat') WHERE spot_id = 23;
UPDATE spots SET spot_name = 'Warkop Tung Tau Sungailiat', description = 'Warung kopi di Kecamatan Sungailiat untuk menikmati minuman dan hidangan lokal.', address = 'Kec. Sungailiat, Kab. Bangka', wilayah_id = 4, koordinat = ST_GeomFromText('POINT(106.1110 -1.8670)', 4326, 'axis-order=long-lat') WHERE spot_id = 24;
UPDATE spots SET spot_name = 'Kopi Ake Tanjungpandan', description = 'Kedai kopi di kawasan Tanjungpandan, Belitung, untuk menikmati kopi dan bersantai.', address = 'Kawasan Tanjungpandan, Kab. Belitung', wilayah_id = 5, koordinat = ST_GeomFromText('POINT(107.6300 -2.7550)', 4326, 'axis-order=long-lat') WHERE spot_id = 25;

UPDATE spot_images SET image_path = '/photos/spot-04.jpg' WHERE spot_id = 3 AND image_type = 'utama' AND image_path = '/photos/spot-03.jpg';

UPDATE mitra_owners SET business_name = 'Mitra Lapangan & GOR Bangka Belitung', business_address = 'Area Desa Balunijuk, Kec. Merawang, Kab. Bangka' WHERE user_id = 2 AND business_name = 'GOR Serumpun Sport Center';
UPDATE mitra_owners SET business_name = 'Mitra Kafe & Ruang Kerja Bangka Belitung', business_address = 'Selindung, Kec. Gabek, Kota Pangkalpinang' WHERE user_id = 3 AND business_name = 'Kedai Kopi Sudut Kampus & Ruang Diskusi';

-- Only refresh the original demo-review examples; user-written reviews stay intact.
UPDATE spot_reviews SET comment = CASE spot_id
  WHEN 1 THEN 'Lapangan desa cocok untuk olahraga bersama dan lokasinya mudah ditemukan di Balunijuk.'
  WHEN 2 THEN 'Lapangan badminton di Gabek nyaman untuk bermain bersama teman.'
  WHEN 3 THEN 'Suasana kafe Selindung nyaman untuk bertemu dan bekerja bersama.'
  WHEN 4 THEN 'Tempat singgah yang santai untuk menikmati kopi di Rangkui.'
  WHEN 5 THEN 'Lapangan futsal dekat kampus memudahkan kami mengatur kegiatan olahraga.'
  WHEN 6 THEN 'Pilihan lapangan futsal yang praktis untuk bermain di Pangkalpinang.'
  WHEN 7 THEN 'Tempat mini soccer dan futsal yang pas untuk bermain dalam kelompok.'
  WHEN 8 THEN 'Lokasi gedung olahraga mudah dijangkau dari kawasan Air Itam.'
  WHEN 9 THEN 'Lapangan voli terbuka cocok untuk latihan bersama komunitas.'
  WHEN 10 THEN 'Area pantai memberi suasana berbeda untuk bermain bola voli.'
  WHEN 11 THEN 'Lapangan badminton di kawasan Kacang Pedang cocok untuk latihan rutin.'
  WHEN 12 THEN 'Tempat bermain badminton yang nyaman di Sungailiat.'
  WHEN 13 THEN 'GOR badminton mudah dijangkau saat berada di Tanjungpandan.'
  WHEN 14 THEN 'Kopi dan suasana kedai Balunijuk cocok untuk belajar bersama.'
  WHEN 15 THEN 'Tempat nyaman untuk menikmati kopi dan bekerja di kawasan Selindung.'
  WHEN 16 THEN 'Area sekitar Taman Merdeka enak untuk bersantai setelah beraktivitas.'
  WHEN 17 THEN 'Kedai kopi di Siburik nyaman untuk bertemu teman.'
  WHEN 18 THEN 'Ruang pertemuan hotel cocok untuk rapat dan kegiatan kelompok.'
  WHEN 19 THEN 'Lokasi ruang pertemuan praktis untuk agenda di Pangkalpinang.'
  WHEN 20 THEN 'Gedung kampus mendukung kegiatan dan pertemuan komunitas.'
  WHEN 21 THEN 'Lokasi hotel dan convention center sesuai untuk acara berskala besar.'
  WHEN 22 THEN 'Studio musik membantu sesi latihan dan rekaman berjalan nyaman.'
  WHEN 23 THEN 'Warung kopi Balunijuk nyaman untuk beristirahat dan berkumpul.'
  WHEN 24 THEN 'Warkop di Sungailiat cocok untuk singgah dan menikmati hidangan lokal.'
  WHEN 25 THEN 'Kedai kopi di Tanjungpandan memberi tempat santai untuk melepas penat.'
  ELSE comment
END
WHERE review_id = spot_id AND (
  (spot_id = 1 AND user_id = 4 AND comment = 'Lapangan rapi dan dekat kampus.')
  OR (spot_id = 2 AND user_id = 5 AND comment = 'Empat line dan pencahayaan bagus.')
  OR (spot_id = 3 AND user_id = 4 AND comment = 'Proyektor dan papan tulis berfungsi baik.')
  OR (spot_id = 4 AND user_id = 5 AND comment = 'Tempat makan hemat dan suasananya tenang.')
  OR (spot_id = 5 AND user_id = 4 AND comment = 'Vinyl nyaman untuk main bareng.')
  OR (spot_id = 6 AND user_id = 5 AND comment = 'Lampu malam terang dan parkir luas.')
  OR (spot_id = 7 AND user_id = 4 AND comment = 'Tarifnya ramah mahasiswa.')
  OR (spot_id = 8 AND user_id = 5 AND comment = 'Lapangan voli indoor nyaman.')
  OR (spot_id = 9 AND user_id = 4 AND comment = 'Cocok untuk latihan komunitas.')
  OR (spot_id = 10 AND user_id = 5 AND comment = 'Area outdoor cukup luas.')
  OR (spot_id = 11 AND user_id = 4 AND comment = 'GOR bersih dan perlengkapan cukup.')
  OR (spot_id = 12 AND user_id = 5 AND comment = 'Lokasi tengah kota, mudah dijangkau.')
  OR (spot_id = 13 AND user_id = 4 AND comment = 'Harga bersahabat dan line cukup.')
  OR (spot_id = 14 AND user_id = 5 AND comment = 'Wi-Fi kencang dan colokan banyak.')
  OR (spot_id = 15 AND user_id = 4 AND comment = 'Enak untuk nugas dan diskusi.')
  OR (spot_id = 16 AND user_id = 5 AND comment = 'Suasananya tenang untuk belajar.')
  OR (spot_id = 17 AND user_id = 4 AND comment = 'Meja komunalnya nyaman.')
  OR (spot_id = 18 AND user_id = 4 AND comment = 'Ruang meeting privat dan lengkap.')
  OR (spot_id = 19 AND user_id = 5 AND comment = 'Ruang rapat tenang dan nyaman.')
  OR (spot_id = 20 AND user_id = 4 AND comment = 'Aula cocok untuk seminar kampus.')
  OR (spot_id = 21 AND user_id = 5 AND comment = 'Kapasitas besar dan area bazar membantu.')
  OR (spot_id = 22 AND user_id = 4 AND comment = 'Studio nyaman untuk produksi konten.')
  OR (spot_id = 23 AND user_id = 5 AND comment = 'Kopi lokal enak dan suasananya asri.')
  OR (spot_id = 24 AND user_id = 4 AND comment = 'Kuliner lokal dengan harga ramah.')
  OR (spot_id = 25 AND user_id = 5 AND comment = 'Hidden gem santai untuk sore hari.')
);

UPDATE vouchers SET merchant_name = 'Kopi Paman Balunijuk' WHERE merchant_name = 'Kedai Kopi Sudut Kampus';
UPDATE vouchers SET merchant_name = 'Lapangan Olahraga Desa Balunijuk' WHERE merchant_name = 'GOR Serumpun Sport Center';

COMMIT;
