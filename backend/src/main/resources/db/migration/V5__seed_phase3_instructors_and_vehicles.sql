-- Seed initial instructors
INSERT INTO instructors (employee_code, full_name, phone, experience_years, status, active, preferred_shift)
SELECT 'INST-001', 'Amit Deshmukh', '9811001001', 6, 'ACTIVE', b'1', 'MORNING'
WHERE NOT EXISTS (SELECT 1 FROM instructors WHERE employee_code = 'INST-001');

INSERT INTO instructors (employee_code, full_name, phone, experience_years, status, active, preferred_shift)
SELECT 'INST-002', 'Priya Nair', '9811001002', 4, 'ACTIVE', b'1', 'EVENING'
WHERE NOT EXISTS (SELECT 1 FROM instructors WHERE employee_code = 'INST-002');

INSERT INTO instructors (employee_code, full_name, phone, experience_years, status, active, preferred_shift)
SELECT 'INST-003', 'Suresh Patil', '9811001003', 5, 'ACTIVE', b'1', 'FULL_DAY'
WHERE NOT EXISTS (SELECT 1 FROM instructors WHERE employee_code = 'INST-003');

-- Seed instructor capabilities
INSERT INTO instructor_skills (instructor_id, skill)
SELECT i.id, 'CAR' FROM instructors i
WHERE i.employee_code IN ('INST-001', 'INST-002')
  AND NOT EXISTS (
      SELECT 1 FROM instructor_skills s WHERE s.instructor_id = i.id AND s.skill = 'CAR'
  );

INSERT INTO instructor_skills (instructor_id, skill)
SELECT i.id, 'TWO_WHEELER' FROM instructors i
WHERE i.employee_code IN ('INST-001', 'INST-003')
  AND NOT EXISTS (
      SELECT 1 FROM instructor_skills s WHERE s.instructor_id = i.id AND s.skill = 'TWO_WHEELER'
  );

-- Seed instructor weekly availability windows (Mon-Sat, split shifts for flexible slot coverage)
INSERT INTO instructor_availabilities (instructor_id, day_of_week, start_time, end_time, active)
SELECT i.id, d.day_name, '06:00:00', '12:00:00', b'1'
FROM instructors i
JOIN (
    SELECT 'MONDAY' AS day_name UNION ALL SELECT 'TUESDAY' UNION ALL SELECT 'WEDNESDAY'
    UNION ALL SELECT 'THURSDAY' UNION ALL SELECT 'FRIDAY' UNION ALL SELECT 'SATURDAY'
) d
WHERE i.employee_code IN ('INST-001', 'INST-003')
  AND NOT EXISTS (
      SELECT 1 FROM instructor_availabilities a
      WHERE a.instructor_id = i.id AND a.day_of_week = d.day_name AND a.start_time = '06:00:00'
  );

INSERT INTO instructor_availabilities (instructor_id, day_of_week, start_time, end_time, active)
SELECT i.id, d.day_name, '15:00:00', '20:00:00', b'1'
FROM instructors i
JOIN (
    SELECT 'MONDAY' AS day_name UNION ALL SELECT 'TUESDAY' UNION ALL SELECT 'WEDNESDAY'
    UNION ALL SELECT 'THURSDAY' UNION ALL SELECT 'FRIDAY' UNION ALL SELECT 'SATURDAY'
) d
WHERE i.employee_code IN ('INST-002', 'INST-003')
  AND NOT EXISTS (
      SELECT 1 FROM instructor_availabilities a
      WHERE a.instructor_id = i.id AND a.day_of_week = d.day_name AND a.start_time = '15:00:00'
  );

-- Seed initial vehicles
INSERT INTO vehicles (vehicle_number, model, vehicle_type, fuel_type, status, active)
SELECT 'MH12AB1234', 'Maruti Swift Dual Control', 'CAR', 'PETROL', 'AVAILABLE', b'1'
WHERE NOT EXISTS (SELECT 1 FROM vehicles WHERE vehicle_number = 'MH12AB1234');

INSERT INTO vehicles (vehicle_number, model, vehicle_type, fuel_type, status, active)
SELECT 'MH12CD5678', 'Hyundai i20 Dual Control', 'CAR', 'PETROL', 'AVAILABLE', b'1'
WHERE NOT EXISTS (SELECT 1 FROM vehicles WHERE vehicle_number = 'MH12CD5678');

INSERT INTO vehicles (vehicle_number, model, vehicle_type, fuel_type, status, active)
SELECT 'MH12EF9012', 'Honda Activa 6G', 'SCOOTER', 'PETROL', 'AVAILABLE', b'1'
WHERE NOT EXISTS (SELECT 1 FROM vehicles WHERE vehicle_number = 'MH12EF9012');
