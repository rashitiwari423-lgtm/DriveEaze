-- ============================================================================
-- Phase 6 Read-Only Database Integrity Checks (MySQL 8.0)
-- Every query below MUST return 0 rows on a healthy database.
-- Safe to run on staging/isolated DB; makes ZERO modifications.
-- ============================================================================

-- 1. Duplicate ACTIVE/PENDING enrollments for same learner + course
SELECT learner_id, course_id, COUNT(*) AS cnt
FROM enrollments
WHERE status IN ('PENDING', 'ACTIVE')
GROUP BY learner_id, course_id
HAVING cnt > 1;

-- 2. Overlapping active lessons for the SAME instructor
SELECT a.id AS lesson_a, b.id AS lesson_b, a.instructor_id, a.lesson_date
FROM lessons a
JOIN lessons b
  ON a.instructor_id = b.instructor_id
 AND a.lesson_date = b.lesson_date
 AND a.id < b.id
 AND a.status IN ('SCHEDULED', 'RESCHEDULED')
 AND b.status IN ('SCHEDULED', 'RESCHEDULED')
 AND a.start_time < b.end_time
 AND b.start_time < a.end_time;

-- 3. Overlapping active lessons for the SAME vehicle
SELECT a.id AS lesson_a, b.id AS lesson_b, a.vehicle_id, a.lesson_date
FROM lessons a
JOIN lessons b
  ON a.vehicle_id = b.vehicle_id
 AND a.lesson_date = b.lesson_date
 AND a.id < b.id
 AND a.status IN ('SCHEDULED', 'RESCHEDULED')
 AND b.status IN ('SCHEDULED', 'RESCHEDULED')
 AND a.start_time < b.end_time
 AND b.start_time < a.end_time;

-- 4. Overlapping active lessons for the SAME learner
SELECT a.id AS lesson_a, b.id AS lesson_b, a.learner_id, a.lesson_date
FROM lessons a
JOIN lessons b
  ON a.learner_id = b.learner_id
 AND a.lesson_date = b.lesson_date
 AND a.id < b.id
 AND a.status IN ('SCHEDULED', 'RESCHEDULED')
 AND b.status IN ('SCHEDULED', 'RESCHEDULED')
 AND a.start_time < b.end_time
 AND b.start_time < a.end_time;

-- 5. Negative or invalid course/enrollment fees
SELECT id, name, price FROM courses WHERE price < 0;
SELECT id, agreed_fee FROM enrollments WHERE agreed_fee < 0 OR agreed_fee IS NULL;

-- 6. Converted/ENROLLED enquiries missing converted_learner_id
SELECT id, name, status FROM enquiries WHERE status = 'ENROLLED' AND converted_learner_id IS NULL;

-- 7. Duplicate normalized emails in users (case-insensitive)
SELECT LOWER(TRIM(email)) AS normalized_email, COUNT(*) AS cnt
FROM users
GROUP BY LOWER(TRIM(email))
HAVING cnt > 1;

-- 8. Vehicles marked AVAILABLE that still have an OPEN breakdown
SELECT v.id, v.vehicle_number, v.status
FROM vehicles v
JOIN vehicle_breakdowns vb ON vb.vehicle_id = v.id
WHERE v.status = 'AVAILABLE'
  AND vb.status = 'OPEN';

-- 9. Invalid lesson time ranges
SELECT id, lesson_date, start_time, end_time, duration_minutes
FROM lessons
WHERE end_time <= start_time OR duration_minutes <= 0;

-- 10. EXPLAIN check for indexed overlap lookups (replace values with real test IDs)
EXPLAIN SELECT id FROM lessons
WHERE instructor_id = 1
  AND lesson_date = '2026-12-29'
  AND status IN ('SCHEDULED', 'RESCHEDULED')
  AND start_time < '10:45:00'
  AND end_time > '10:00:00';
