-- ============================================================================
-- Phase 2 Integrity, Concurrency, Numbering & Status History Hardening
--
-- Non-breaking additive migration built on top of V1..V5 and V202612261430.
-- Keeps all Phase 2 & Phase 3 existing tables, columns, and seeded rows intact.
--
-- Additions:
--   1. number_sequences table for race-safe ENQ-/LRN-/ENR- sequence numbers
--   2. Business codes, optimistic locking (@Version), CHECKs, indexes on courses
--   3. learner_number, source_enquiry_id (unique FK), version, indexes on learners
--   4. enquiry_number, preferred_course_id, assigned_staff_id, unique
--      converted_learner_id, expanded status CHECK, version, indexes on enquiries
--   5. enrollment_number, lifecycle timestamps, active_key (DB-level duplicate
--      active enrollment guard), expanded status CHECK, CHECKs, version, indexes
--   6. Minimal append-only enquiry_status_history and enrollment_status_history
--
-- IMPORTANT:
--   - Never edit merged migrations (V1..V5, V202612261430).
--   - All timestamps stored in UTC (DATETIME(6)).
--   - New nullable columns (course_code, learner_number, enquiry_number,
--     enrollment_number) allow safe rollout; application services populate them.
--   - If an existing dev DB has duplicate ACTIVE enrollments for the same
--     (learner_id, course_id), resolve them before adding uk_enrollments_active_learner_course.
-- ============================================================================

-- 1. Concurrency-safe sequence table (locked via SELECT ... FOR UPDATE in service)
CREATE TABLE number_sequences (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sequence_key VARCHAR(20) NOT NULL,
    sequence_year INT NOT NULL,
    current_value BIGINT NOT NULL DEFAULT 0,
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_number_sequences_key_year UNIQUE (sequence_key, sequence_year),
    CONSTRAINT chk_number_sequences_value CHECK (current_value >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Harden courses table
ALTER TABLE courses
    ADD COLUMN course_code VARCHAR(30) NULL AFTER id,
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0 AFTER active,
    ADD CONSTRAINT chk_courses_price CHECK (price >= 0),
    ADD CONSTRAINT chk_courses_total_lessons CHECK (total_lessons > 0),
    ADD CONSTRAINT chk_courses_duration CHECK (lesson_duration_minutes > 0),
    ADD CONSTRAINT chk_courses_theory_sim CHECK (theory_classes >= 0 AND simulator_sessions >= 0);

UPDATE courses
SET course_code = CONCAT('CRS-', LPAD(id, 3, '0'))
WHERE course_code IS NULL;

ALTER TABLE courses
    ADD CONSTRAINT uk_courses_course_code UNIQUE (course_code);

CREATE INDEX idx_courses_active ON courses (active);
CREATE INDEX idx_courses_vehicle_type ON courses (vehicle_type);

-- 3. Harden learners table
ALTER TABLE learners
    ADD COLUMN learner_number VARCHAR(30) NULL AFTER id,
    ADD COLUMN source_enquiry_id BIGINT NULL AFTER user_id,
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0 AFTER active;

UPDATE learners
SET learner_number = CONCAT(
    'LRN-',
    DATE_FORMAT(COALESCE(created_at, UTC_TIMESTAMP()), '%Y'),
    '-',
    LPAD(id, 4, '0')
)
WHERE learner_number IS NULL;

ALTER TABLE learners
    ADD CONSTRAINT uk_learners_learner_number UNIQUE (learner_number),
    ADD CONSTRAINT uk_learners_source_enquiry UNIQUE (source_enquiry_id),
    ADD CONSTRAINT fk_learners_source_enquiry
        FOREIGN KEY (source_enquiry_id) REFERENCES enquiries (id) ON DELETE RESTRICT;

CREATE INDEX idx_learners_phone ON learners (phone);
CREATE INDEX idx_learners_active ON learners (active);

-- 4. Harden enquiries table
ALTER TABLE enquiries
    ADD COLUMN enquiry_number VARCHAR(30) NULL AFTER id,
    ADD COLUMN preferred_course_id BIGINT NULL AFTER course_interested,
    ADD COLUMN assigned_staff_id BIGINT NULL AFTER follow_up_date,
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0 AFTER converted_learner_id;

UPDATE enquiries
SET enquiry_number = CONCAT(
    'ENQ-',
    DATE_FORMAT(COALESCE(created_at, UTC_TIMESTAMP()), '%Y'),
    '-',
    LPAD(id, 4, '0')
)
WHERE enquiry_number IS NULL;

ALTER TABLE enquiries
    ADD CONSTRAINT uk_enquiries_enquiry_number UNIQUE (enquiry_number),
    ADD CONSTRAINT uk_enquiries_converted_learner UNIQUE (converted_learner_id),
    ADD CONSTRAINT fk_enquiries_preferred_course
        FOREIGN KEY (preferred_course_id) REFERENCES courses (id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_enquiries_assigned_staff
        FOREIGN KEY (assigned_staff_id) REFERENCES users (id) ON DELETE RESTRICT,
    DROP CHECK chk_enquiries_status,
    ADD CONSTRAINT chk_enquiries_status CHECK (status IN (
        'NEW',
        'CONTACTED',
        'FOLLOW_UP_REQUIRED',
        'INTERESTED',
        'TRIAL_SCHEDULED',
        'TRIAL_COMPLETED',
        'ENROLLED',
        'LOST',
        'NOT_INTERESTED',
        'CLOSED'
    ));

CREATE INDEX idx_enquiries_phone ON enquiries (phone);
CREATE INDEX idx_enquiries_status ON enquiries (status);
CREATE INDEX idx_enquiries_follow_up_date ON enquiries (follow_up_date);
CREATE INDEX idx_enquiries_assigned_staff ON enquiries (assigned_staff_id);
CREATE INDEX idx_enquiries_preferred_course ON enquiries (preferred_course_id);

-- 5. Harden enrollments table (including DB-level duplicate active enrollment guard)
ALTER TABLE enrollments
    ADD COLUMN enrollment_number VARCHAR(30) NULL AFTER id,
    ADD COLUMN actual_start_date DATE NULL AFTER expected_end_date,
    ADD COLUMN completed_at DATETIME(6) NULL AFTER actual_start_date,
    ADD COLUMN cancelled_at DATETIME(6) NULL AFTER completed_at,
    ADD COLUMN cancellation_reason VARCHAR(500) NULL AFTER cancelled_at,
    ADD COLUMN notes VARCHAR(1000) NULL AFTER cancellation_reason,
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0 AFTER notes,
    ADD COLUMN active_key VARCHAR(64)
        GENERATED ALWAYS AS (
            CASE
                WHEN status IN ('PENDING', 'ACTIVE') THEN CONCAT(learner_id, ':', course_id)
                ELSE NULL
            END
        ) STORED AFTER version,
    DROP CHECK chk_enrollments_status,
    ADD CONSTRAINT chk_enrollments_status CHECK (status IN (
        'PENDING',
        'ACTIVE',
        'COMPLETED',
        'CANCELLED',
        'FROZEN'
    )),
    ADD CONSTRAINT chk_enrollments_agreed_fee CHECK (agreed_fee >= 0),
    ADD CONSTRAINT chk_enrollments_total_lessons CHECK (total_lessons > 0),
    ADD CONSTRAINT chk_enrollments_completed_lessons CHECK (completed_lessons >= 0),
    ADD CONSTRAINT chk_enrollments_remaining_lessons CHECK (remaining_lessons >= 0);

UPDATE enrollments
SET enrollment_number = CONCAT(
    'ENR-',
    DATE_FORMAT(COALESCE(created_at, UTC_TIMESTAMP()), '%Y'),
    '-',
    LPAD(id, 4, '0')
)
WHERE enrollment_number IS NULL;

ALTER TABLE enrollments
    ADD CONSTRAINT uk_enrollments_enrollment_number UNIQUE (enrollment_number),
    ADD CONSTRAINT uk_enrollments_active_learner_course UNIQUE (active_key);

CREATE INDEX idx_enrollments_status ON enrollments (status);
CREATE INDEX idx_enrollments_learner_course ON enrollments (learner_id, course_id);

-- 6. Minimal append-only status history tables (NOT full audit module)
CREATE TABLE enquiry_status_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    enquiry_id BIGINT NOT NULL,
    from_status VARCHAR(30) NULL,
    to_status VARCHAR(30) NOT NULL,
    changed_by_user_id BIGINT NULL,
    reason VARCHAR(500) NULL,
    changed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_enquiry_history_enquiry
        FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE RESTRICT,
    CONSTRAINT fk_enquiry_history_user
        FOREIGN KEY (changed_by_user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_enquiry_history_enquiry_time ON enquiry_status_history (enquiry_id, changed_at);

CREATE TABLE enrollment_status_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    enrollment_id BIGINT NOT NULL,
    from_status VARCHAR(20) NULL,
    to_status VARCHAR(20) NOT NULL,
    changed_by_user_id BIGINT NULL,
    reason VARCHAR(500) NULL,
    changed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_enrollment_history_enrollment
        FOREIGN KEY (enrollment_id) REFERENCES enrollments (id) ON DELETE RESTRICT,
    CONSTRAINT fk_enrollment_history_user
        FOREIGN KEY (changed_by_user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_enrollment_history_enrollment_time ON enrollment_status_history (enrollment_id, changed_at);
