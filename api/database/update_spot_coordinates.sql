-- Data-only coordinate update; preserves spot IDs, bookings, reviews, and images.
-- POINT values use SRID 4326 with axis-order=long-lat (longitude latitude).
START TRANSACTION;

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

COMMIT;
