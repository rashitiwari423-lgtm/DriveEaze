-- DriveEaze Seed Data (Phase 2)
-- Mirrors Flyway V3__seed_initial_courses.sql

INSERT INTO courses (
    name,
    description,
    vehicle_type,
    price,
    total_lessons,
    lesson_duration_minutes,
    theory_classes,
    simulator_sessions,
    licence_service_included,
    active
)
SELECT
    'Two-Wheeler',
    'Basic two-wheeler balance, traffic rules, and road practice.',
    'TWO_WHEELER',
    3500.00,
    10,
    30,
    2,
    0,
    b'0',
    b'1'
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE name = 'Two-Wheeler');

INSERT INTO courses (
    name,
    description,
    vehicle_type,
    price,
    total_lessons,
    lesson_duration_minutes,
    theory_classes,
    simulator_sessions,
    licence_service_included,
    active
)
SELECT
    'Car Learner',
    'Complete 4-wheeler driving program with theory and dual-control road practice.',
    'CAR',
    7500.00,
    20,
    45,
    4,
    2,
    b'0',
    b'1'
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE name = 'Car Learner');

INSERT INTO courses (
    name,
    description,
    vehicle_type,
    price,
    total_lessons,
    lesson_duration_minutes,
    theory_classes,
    simulator_sessions,
    licence_service_included,
    active
)
SELECT
    'Car + Licence',
    'Full 4-wheeler training package including learner and driving licence assistance.',
    'CAR',
    10500.00,
    20,
    45,
    4,
    2,
    b'1',
    b'1'
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE name = 'Car + Licence');

INSERT INTO courses (
    name,
    description,
    vehicle_type,
    price,
    total_lessons,
    lesson_duration_minutes,
    theory_classes,
    simulator_sessions,
    licence_service_included,
    active
)
SELECT
    'Refresher',
    'Single confidence-building driving session priced per lesson for licence holders.',
    'CAR',
    700.00,
    1,
    60,
    0,
    0,
    b'0',
    b'1'
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE name = 'Refresher');
