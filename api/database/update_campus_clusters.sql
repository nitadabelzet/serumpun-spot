START TRANSACTION;

UPDATE `kampus_clusters`
SET `wilayah_id` = 3,
    `nama_kampus` = 'Universitas Bangka Belitung',
    `singkatan` = 'UBB',
    `alamat_kampus` = 'Kampus Terpadu UBB, Balunijuk, Kec. Merawang, Kab. Bangka',
    `koordinat` = ST_GeomFromText('POINT(106.0787598 -2.0709276)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 1;

UPDATE `kampus_clusters`
SET `wilayah_id` = 1,
    `nama_kampus` = 'Institut Sains dan Bisnis Atma Luhur',
    `singkatan` = 'ISB Atma Luhur',
    `alamat_kampus` = 'Jl. Jend. Sudirman, Selindung Baru, Kec. Pangkal Balam, Kota Pangkalpinang',
    `koordinat` = ST_GeomFromText('POINT(106.1114848 -2.0869352)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 2;

UPDATE `kampus_clusters`
SET `wilayah_id` = 7,
    `nama_kampus` = 'Universitas Anak Bangsa',
    `singkatan` = 'UNABA',
    `alamat_kampus` = 'Jl. Pinus I No. 693, Kacang Pedang, Kec. Gerunggang, Kota Pangkalpinang',
    `koordinat` = ST_GeomFromText('POINT(106.0961249 -2.1209087)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 3;

UPDATE `kampus_clusters`
SET `wilayah_id` = 9,
    `nama_kampus` = 'Universitas Muhammadiyah Bangka Belitung',
    `singkatan` = 'Unmuh Babel',
    `alamat_kampus` = 'Pangkalan Baru, Kab. Bangka Tengah',
    `koordinat` = ST_GeomFromText('POINT(106.0933108 -2.1458622)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 4;

UPDATE `kampus_clusters`
SET `wilayah_id` = 10,
    `nama_kampus` = 'Institut Agama Islam Negeri Syaikh Abdurrahman Siddik Bangka Belitung',
    `singkatan` = 'IAIN SAS Babel',
    `alamat_kampus` = 'Jalan Petaling Km. 13, Petaling, Kec. Mendo Barat, Kab. Bangka',
    `koordinat` = ST_GeomFromText('POINT(106.0152632 -2.1158566)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 5;

UPDATE `kampus_clusters`
SET `wilayah_id` = 9,
    `nama_kampus` = 'Politeknik Kesehatan Kemenkes Pangkalpinang',
    `singkatan` = 'Poltekkes Kemenkes',
    `alamat_kampus` = 'Komplek Perkantoran Pemprov, Jl. Pulau Bangka, Padang Baru, Kec. Pangkalan Baru, Kab. Bangka Tengah',
    `koordinat` = ST_GeomFromText('POINT(106.1609878 -2.1654973)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 6;

UPDATE `kampus_clusters`
SET `wilayah_id` = 2,
    `nama_kampus` = 'Sekolah Tinggi Ilmu Hukum Pertiba Pangkalpinang',
    `singkatan` = 'STIH Pertiba',
    `alamat_kampus` = 'Jl. Usman Ambon No. 9, Kota Pangkalpinang',
    `koordinat` = ST_GeomFromText('POINT(106.1037848 -2.1250995)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 7;

UPDATE `kampus_clusters`
SET `wilayah_id` = 2,
    `nama_kampus` = 'Sekolah Tinggi Ilmu Ekonomi Pertiba Pangkalpinang',
    `singkatan` = 'STIE Pertiba',
    `alamat_kampus` = 'Jl. Adhyaksa No. 9, Kota Pangkalpinang',
    `koordinat` = ST_GeomFromText('POINT(106.1037412 -2.1256678)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 8;

UPDATE `kampus_clusters`
SET `wilayah_id` = 9,
    `nama_kampus` = 'Universitas Terbuka Pangkalpinang',
    `singkatan` = 'UT Pangkalpinang',
    `alamat_kampus` = 'Komplek Perkantoran Pemprov, Jl. Pulau Bangka, Padang Baru, Kec. Pangkalan Baru, Kab. Bangka Tengah',
    `koordinat` = ST_GeomFromText('POINT(106.1657409 -2.1591321)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 9;

UPDATE `kampus_clusters`
SET `wilayah_id` = 4,
    `nama_kampus` = 'Politeknik Manufaktur Negeri Bangka Belitung',
    `singkatan` = 'Polman Babel',
    `alamat_kampus` = 'Jalan Politeknik Manufaktur Timah, Sungailiat, Kab. Bangka',
    `koordinat` = ST_GeomFromText('POINT(106.1308945 -1.8523584)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 10;

UPDATE `kampus_clusters`
SET `wilayah_id` = 4,
    `nama_kampus` = 'Sekolah Tinggi Ilmu Sosial dan Ilmu Politik Pahlawan 12',
    `singkatan` = 'STISIPOL Pahlawan 12',
    `alamat_kampus` = 'Jl. Diponegoro No. 16, Parit Padang, Sungailiat, Kab. Bangka',
    `koordinat` = ST_GeomFromText('POINT(106.1015373 -1.8836620)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 11;

UPDATE `kampus_clusters`
SET `wilayah_id` = 5,
    `nama_kampus` = 'Akademi Manajemen Belitung',
    `singkatan` = 'Akademi Manajemen Belitung',
    `alamat_kampus` = 'Jl. Telex II No. 1, Air Merbau, Kec. Tanjungpandan, Kab. Belitung',
    `koordinat` = ST_GeomFromText('POINT(107.6526562 -2.7367066)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 12;

UPDATE `kampus_clusters`
SET `wilayah_id` = 8,
    `nama_kampus` = 'Akademi Kebidanan Bangka Belitung',
    `singkatan` = 'AKBID Babel',
    `alamat_kampus` = 'V575+HW6, Air Itam, Kota Pangkalpinang',
    `koordinat` = ST_GeomFromText('POINT(106.1597551 -2.1360923)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 13;

UPDATE `kampus_clusters`
SET `wilayah_id` = 8,
    `nama_kampus` = 'Akademi Keperawatan Pemerintah Kota Pangkalpinang',
    `singkatan` = 'AKPER Pangkalpinang',
    `alamat_kampus` = 'V43X+QV9, Jalan Pulau Bangka, Perkantoran Gubernur, Air Itam, Kota Pangkalpinang',
    `koordinat` = ST_GeomFromText('POINT(106.1497478 -2.1455904)', 4326, 'axis-order=long-lat')
WHERE `cluster_id` = 14;

COMMIT;
