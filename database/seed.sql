-- DriveEaze Seed Data (Phase 2 + Phase 3)
-- Mirrors Flyway V3__seed_initial_courses.sql and V5__seed_phase3_instructors_and_vehicles.sql

INSERT INTO courses (
    name, description, vehicle_type, price, total_lessons, lesson_duration_minutes,
    theory_classes, simulator_sessions, licence_service_included, active
)
SELECT 'Two-Wheeler', 'Basic two-wheeler balance, traffic rules, and road practice.', 'TWO_WHEELER', 3500.00, 10, 30, 2, 0, b'0', b'1'
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE name = 'Two-Wheeler');

INSERT INTO courses (
    name, description, vehicle_type, price, total_lessons, lesson_duration_minutes,
    theory_classes, simulator_sessions, licence_service_included, active
)
SELECT 'Car Learner', 'Complete 4-wheeler driving program with theory and dual-control road practice.', 'CAR', 7500.00, 20, 45, 4, 2, b'0', b'1'
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE name = 'Car Learner');

INSERT INTO courses (
    name, description, vehicle_type, price, total_lessons, lesson_duration_minutes,
    theory_classes, simulator_sessions, licence_service_included, active
)
SELECT 'Car + Licence', 'Full 4-wheeler training package including learner and driving licence assistance.', 'CAR', 10500.00, 20, 45, 4, 2, b'1', b'1'
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE name = 'Car + Licence');

INSERT INTO courses (
    name, description, vehicle_type, price, total_lessons, lesson_duration_minutes,
    theory_classes, simulator_sessions, licence_service_included, active
)
SELECT 'Refresher', 'Single confidence-building driving session priced per lesson for licence holders.', 'CAR', 700.00, 1, 60, 0, 0, b'0', b'1'
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE name = 'Refresher');

INSERT INTO instructors (employee_code, full_name, phone, experience_years, status, active, preferred_shift)
SELECT 'INST-001', 'Amit Deshmukh', '9811001001', 6, 'ACTIVE', b'1', 'MORNING'
WHERE NOT EXISTS (SELECT 1 FROM instructors WHERE employee_code = 'INST-001');

INSERT INTO instructors (employee_code, full_name, phone, experience_years, status, active, preferred_shift)
SELECT 'INST-002', 'Priya Nair', '9811001002', 4, 'ACTIVE', b'1', 'EVENING'
WHERE NOT EXISTS (SELECT 1 FROM instructors WHERE employee_code = 'INST-002');

INSERT INTO instructors (employee_code, full_name, phone, experience_years, status, active, preferred_shift)
SELECT 'INST-003', 'Suresh Patil', '9811001003', 5, 'ACTIVE', b'1', 'FULL_DAY'
WHERE NOT EXISTS (SELECT 1 FROM instructors WHERE employee_code = 'INST-003');

INSERT INTO instructor_skills (instructor_id, skill)
SELECT i.id, 'CAR' FROM instructors i
WHERE i.employee_code IN ('INST-001', 'INST-002')
  AND NOT EXISTS (SELECT 1 FROM instructor_skills s WHERE s.instructor_id = i.id AND s.skill = 'CAR');

INSERT INTO instructor_skills (instructor_id, skill)
SELECT i.id, 'TWO_WHEELER' FROM instructors i
WHERE i.employee_code IN ('INST-001', 'INST-003')
  AND NOT EXISTS (SELECT 1 FROM instructor_skills s WHERE s.instructor_id = i.id AND s.skill = 'TWO_WHEELER');

INSERT INTO vehicles (vehicle_number, model, vehicle_type, fuel_type, status, active)
SELECT 'MH12AB1234', 'Maruti Swift Dual Control', 'CAR', 'PETROL', 'AVAILABLE', b'1'
WHERE NOT EXISTS (SELECT 1 FROM vehicles WHERE vehicle_number = 'MH12AB1234');

INSERT INTO vehicles (vehicle_number, model, vehicle_type, fuel_type, status, active)
SELECT 'MH12CD5678', 'Hyundai i20 Dual Control', 'CAR', 'PETROL', 'AVAILABLE', b'1'
WHERE NOT EXISTS (SELECT 1 FROM vehicles WHERE vehicle_number = 'MH12CD5678');

INSERT INTO vehicles (vehicle_number, model, vehicle_type, fuel_type, status, active)
SELECT 'MH12EF9012', 'Honda Activa 6G', 'SCOOTER', 'PETROL', 'AVAILABLE', b'1'
WHERE NOT EXISTS (SELECT 1 FROM vehicles WHERE vehicle_number = 'MH12EF9012');
