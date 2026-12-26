-- ============================================================================
-- Phase 3 Scheduling, Resource Integrity, Locking & History Hardening
--
-- Non-breaking additive migration built on top of V1..V5, V202612261430,
-- and V202612261715. Existing Phase 3 tables, seed rows, and endpoints stay intact.
--
-- Additions:
--   1. instructors: licence metadata, joining_date, notes, version,
--      expanded statuses (ACTIVE, INACTIVE, ON_LEAVE, SUSPENDED), status index
--   2. instructor_availabilities: effective_from/effective_until, version,
--      end_time > start_time CHECK, date-order CHECK, lookup index
--   3. instructor_leaves: optional partial-day start_time/end_time + CHECK + index
--   4. vehicles: make, manufacture_year, transmission, document expiry dates,
--      version, status/type index
--   5. lessons: lesson_number (unique), cancellation audit fields, version,
--      CHECKs (end_time > start_time, duration > 0), exact-slot backup UNIQUE
--      generated columns (instructor, vehicle, learner), schedule indexes
--   6. Minimal append-only lesson_status_history table
--
-- IMPORTANT CONCURRENCY NOTE (MySQL 8):
--   MySQL 8 has no PostgreSQL-style range EXCLUSION constraint.
--   The generated UNIQUE columns below prevent ONLY exact same start_time
--   double bookings as a DB-level backup. PARTIAL time overlaps MUST be
--   prevented via PESSIMISTIC_WRITE row locks (Learner -> Instructor -> Vehicle)
--   inside a single @Transactional boundary in LessonService.
--
--   Never edit merged migrations (V1..V5, V202612261430, V202612261715).
-- ============================================================================

-- 1. Harden instructors table
ALTER TABLE instructors
    ADD COLUMN licence_number VARCHAR(50) NULL AFTER employee_code,
    ADD COLUMN licence_expiry_date DATE NULL AFTER licence_number,
    ADD COLUMN joining_date DATE NULL AFTER experience_years,
    ADD COLUMN notes VARCHAR(500) NULL AFTER preferred_shift,
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0 AFTER active,
    DROP CHECK chk_instructors_status,
    ADD CONSTRAINT chk_instructors_status
        CHECK (status IN ('ACTIVE', 'INACTIVE', 'ON_LEAVE', 'SUSPENDED'));

CREATE INDEX idx_instructors_status ON instructors (status);

-- 2. Harden instructor_availabilities table
ALTER TABLE instructor_availabilities
    ADD COLUMN effective_from DATE NULL AFTER end_time,
    ADD COLUMN effective_until DATE NULL AFTER effective_from,
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0 AFTER active,
    ADD CONSTRAINT chk_inst_avail_time_order CHECK (end_time > start_time),
    ADD CONSTRAINT chk_inst_avail_effective_dates
        CHECK (effective_until IS NULL OR effective_from IS NULL OR effective_until >= effective_from);

CREATE INDEX idx_inst_avail_lookup ON instructor_availabilities (instructor_id, day_of_week, active);

-- 3. Harden instructor_leaves table (supports whole-day or partial-day exceptions)
ALTER TABLE instructor_leaves
    ADD COLUMN start_time TIME NULL AFTER leave_date,
    ADD COLUMN end_time TIME NULL AFTER start_time,
    ADD CONSTRAINT chk_inst_leaves_time_pair CHECK (
        (start_time IS NULL AND end_time IS NULL)
        OR (start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time)
    );

CREATE INDEX idx_inst_leaves_lookup ON instructor_leaves (instructor_id, leave_date, active);

-- 4. Harden vehicles table (document expiry dates + optimistic lock version)
ALTER TABLE vehicles
    ADD COLUMN make VARCHAR(80) NULL AFTER vehicle_number,
    ADD COLUMN manufacture_year INT NULL AFTER model,
    ADD COLUMN transmission VARCHAR(20) NULL AFTER fuel_type,
    ADD COLUMN registration_expiry_date DATE NULL AFTER status,
    ADD COLUMN insurance_expiry_date DATE NULL AFTER registration_expiry_date,
    ADD COLUMN fitness_expiry_date DATE NULL AFTER insurance_expiry_date,
    ADD COLUMN puc_expiry_date DATE NULL AFTER fitness_expiry_date,
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0 AFTER active,
    ADD CONSTRAINT chk_vehicles_transmission
        CHECK (transmission IS NULL OR transmission IN ('MANUAL', 'AUTOMATIC'));

CREATE INDEX idx_vehicles_status_type ON vehicles (status, vehicle_type);

-- 5. Harden lessons table (numbering, cancellation metadata, checks, exact-slot guards)
ALTER TABLE lessons
    ADD COLUMN lesson_number VARCHAR(30) NULL AFTER id,
    ADD COLUMN cancellation_reason VARCHAR(500) NULL AFTER notes,
    ADD COLUMN cancelled_at DATETIME(6) NULL AFTER cancellation_reason,
    ADD COLUMN cancelled_by_user_id BIGINT NULL AFTER cancelled_at,
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0 AFTER cancelled_by_user_id,
    ADD COLUMN active_instructor_slot VARCHAR(64)
        GENERATED ALWAYS AS (
            CASE
                WHEN status IN ('SCHEDULED', 'RESCHEDULED')
                THEN CONCAT(instructor_id, ':', lesson_date, ':', start_time)
                ELSE NULL
            END
        ) STORED AFTER version,
    ADD COLUMN active_vehicle_slot VARCHAR(64)
        GENERATED ALWAYS AS (
            CASE
                WHEN status IN ('SCHEDULED', 'RESCHEDULED')
                THEN CONCAT(vehicle_id, ':', lesson_date, ':', start_time)
                ELSE NULL
            END
        ) STORED AFTER active_instructor_slot,
    ADD COLUMN active_learner_slot VARCHAR(64)
        GENERATED ALWAYS AS (
            CASE
                WHEN status IN ('SCHEDULED', 'RESCHEDULED')
                THEN CONCAT(learner_id, ':', lesson_date, ':', start_time)
                ELSE NULL
            END
        ) STORED AFTER active_vehicle_slot,
    ADD CONSTRAINT chk_lessons_time_order CHECK (end_time > start_time),
    ADD CONSTRAINT chk_lessons_duration_positive CHECK (duration_minutes > 0);

UPDATE lessons
SET lesson_number = CONCAT(
    'LSN-',
    DATE_FORMAT(COALESCE(created_at, UTC_TIMESTAMP()), '%Y'),
    '-',
    LPAD(id, 4, '0')
)
WHERE lesson_number IS NULL;

ALTER TABLE lessons
    ADD CONSTRAINT uk_lessons_lesson_number UNIQUE (lesson_number),
    ADD CONSTRAINT uk_lessons_active_instructor_slot UNIQUE (active_instructor_slot),
    ADD CONSTRAINT uk_lessons_active_vehicle_slot UNIQUE (active_vehicle_slot),
    ADD CONSTRAINT uk_lessons_active_learner_slot UNIQUE (active_learner_slot),
    ADD CONSTRAINT fk_lessons_cancelled_by
        FOREIGN KEY (cancelled_by_user_id) REFERENCES users (id) ON DELETE SET NULL;

CREATE INDEX idx_lessons_enrollment_id ON lessons (enrollment_id);
CREATE INDEX idx_lessons_date_status ON lessons (lesson_date, status);
CREATE INDEX idx_lessons_status ON lessons (status);

-- 6. Minimal append-only lesson status / reschedule history table
CREATE TABLE lesson_status_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    lesson_id BIGINT NOT NULL,
    event_type VARCHAR(30) NOT NULL,
    old_lesson_date DATE NULL,
    old_start_time TIME NULL,
    old_end_time TIME NULL,
    old_instructor_id BIGINT NULL,
    old_vehicle_id BIGINT NULL,
    new_lesson_date DATE NULL,
    new_start_time TIME NULL,
    new_end_time TIME NULL,
    new_instructor_id BIGINT NULL,
    new_vehicle_id BIGINT NULL,
    reason VARCHAR(500) NULL,
    changed_by_user_id BIGINT NULL,
    changed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_lesson_history_lesson
        FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE RESTRICT,
    CONSTRAINT fk_lesson_history_user
        FOREIGN KEY (changed_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_lesson_history_event
        CHECK (event_type IN ('SCHEDULED', 'RESCHEDULED', 'CANCELLED', 'COMPLETED', 'UPDATED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_lesson_history_lesson_time ON lesson_status_history (lesson_id, changed_at);
CREATE INDEX idx_lesson_history_event_time ON lesson_status_history (event_type, changed_at);
