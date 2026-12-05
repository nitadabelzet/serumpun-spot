START TRANSACTION;

UPDATE `spot_images`
SET `image_path` = CASE `spot_id`
  WHEN 1 THEN '/photos/spot-01.jpg'
  WHEN 2 THEN '/photos/spot-02.jpg'
  WHEN 3 THEN '/photos/spot-03.jpg'
  WHEN 4 THEN '/photos/spot-04.jpg'
  WHEN 5 THEN '/photos/spot-05.jpg'
  WHEN 6 THEN '/photos/spot-06.jpg'
  WHEN 7 THEN '/photos/spot-07.jpg'
  WHEN 8 THEN '/photos/spot-08.jpg'
  WHEN 9 THEN '/photos/spot-09.jpg'
  WHEN 10 THEN '/photos/spot-10.jpg'
  WHEN 11 THEN '/photos/spot-11.jpg'
  WHEN 12 THEN '/photos/spot-12.jpg'
  WHEN 13 THEN '/photos/spot-13.jpg'
  WHEN 14 THEN '/photos/spot-14.jpg'
  WHEN 15 THEN '/photos/spot-15.jpg'
  WHEN 16 THEN '/photos/spot-16.jpg'
  WHEN 17 THEN '/photos/spot-17.jpg'
  WHEN 18 THEN '/photos/spot-18.jpg'
  WHEN 19 THEN '/photos/spot-19.jpg'
  WHEN 20 THEN '/photos/spot-20.jpg'
  WHEN 21 THEN '/photos/spot-21.jpg'
  WHEN 22 THEN '/photos/spot-22.jpg'
  WHEN 23 THEN '/photos/spot-23.jpg'
  WHEN 24 THEN '/photos/spot-24.jpg'
  WHEN 25 THEN '/photos/spot-25.jpg'
  ELSE `image_path`
END
WHERE `spot_id` BETWEEN 1 AND 25
  AND `image_type` = 'utama';

COMMIT;
