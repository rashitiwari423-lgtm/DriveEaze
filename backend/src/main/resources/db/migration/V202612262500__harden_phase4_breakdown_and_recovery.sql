-- ============================================================================
-- Phase 4 Vehicle Breakdown, Recovery Snapshot & Integrity Hardening
--
-- Non-breaking additive migration built on top of V202612261630 and all
-- earlier migrations through V202612262430.
--
-- Additions:
--   1. vehicle_breakdowns: breakdown_number (unique), breakdown_type,
--      previous_vehicle_status, resolution_notes, closed_at, version (@Version),
--      expanded severity CHECK (adds CRITICAL), expanded status CHECK
--      (keeps OPEN/RESOLVED + adds REPORTED/UNDER_REVIEW/REPAIR_IN_PROGRESS/CLOSED),
--      CHECK (resolved_at IS NULL OR resolved_at >= reported_at), status/date index
--   2. breakdown_affected_lessons: per-lesson recovery snapshot with
--      recovery_status (PENDING/REPLACED/RESCHEDULED/CANCELLED/DISMISSED) and
--      manual learner_informed tracking for staff phone calls
--
-- NOTE: Reuses existing lesson_vehicle_changes, lesson_status_history,
--       audit_logs, and notifications tables instead of duplicating log stores.
--       Never edit merged migrations.
-- ============================================================================

-- 1. Harden vehicle_breakdowns table
ALTER TABLE vehicle_breakdowns
    ADD COLUMN breakdown_number VARCHAR(30) NULL AFTER id,
    ADD COLUMN breakdown_type VARCHAR(40) NOT NULL DEFAULT 'OTHER' AFTER reported_by_user_id,
    ADD COLUMN previous_vehicle_status VARCHAR(20) NULL AFTER status,
    ADD COLUMN resolution_notes VARCHAR(500) NULL AFTER resolved_by_user_id,
    ADD COLUMN closed_at DATETIME(6) NULL AFTER resolution_notes,
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0 AFTER closed_at,
    DROP CHECK chk_vehicle_breakdowns_severity,
    ADD CONSTRAINT chk_vehicle_breakdowns_severity
        CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    DROP CHECK chk_vehicle_breakdowns_status,
    ADD CONSTRAINT chk_vehicle_breakdowns_status
        CHECK (status IN (
            'OPEN',
            'REPORTED',
            'UNDER_REVIEW',
            'REPAIR_IN_PROGRESS',
            'RESOLVED',
            'CLOSED'
        )),
    ADD CONSTRAINT chk_vehicle_breakdowns_type
        CHECK (breakdown_type IN (
            'ENGINE_ISSUE',
            'TYRE_ISSUE',
            'BRAKE_ISSUE',
            'ELECTRICAL_ISSUE',
            'ACCIDENT_DAMAGE',
            'OTHER'
        )),
    ADD CONSTRAINT chk_vehicle_breakdowns_resolved_after_reported
        CHECK (resolved_at IS NULL OR resolved_at >= reported_at);

UPDATE vehicle_breakdowns
SET breakdown_number = CONCAT(
    'BRK-',
    DATE_FORMAT(COALESCE(reported_at, UTC_TIMESTAMP()), '%Y'),
    '-',
    LPAD(id, 4, '0')
)
WHERE breakdown_number IS NULL;

ALTER TABLE vehicle_breakdowns
    ADD CONSTRAINT uk_vehicle_breakdowns_number UNIQUE (breakdown_number);

CREATE INDEX idx_vehicle_breakdowns_status_reported ON vehicle_breakdowns (status, reported_at);

-- 2. Per-lesson recovery tracking snapshot table
CREATE TABLE breakdown_affected_lessons (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    breakdown_id BIGINT NOT NULL,
    lesson_id BIGINT NOT NULL,
    recovery_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    interrupted_by_clock BIT(1) NOT NULL DEFAULT b'0',
    learner_informed BIT(1) NOT NULL DEFAULT b'0',
    informed_at DATETIME(6) NULL,
    informed_by_user_id BIGINT NULL,
    resolved_by_user_id BIGINT NULL,
    resolved_at DATETIME(6) NULL,
    notes VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_bal_breakdown_lesson UNIQUE (breakdown_id, lesson_id),
    CONSTRAINT fk_bal_breakdown
        FOREIGN KEY (breakdown_id) REFERENCES vehicle_breakdowns (id) ON DELETE RESTRICT,
    CONSTRAINT fk_bal_lesson
        FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE RESTRICT,
    CONSTRAINT fk_bal_informed_by
        FOREIGN KEY (informed_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_bal_resolved_by
        FOREIGN KEY (resolved_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_bal_recovery_status
        CHECK (recovery_status IN ('PENDING', 'REPLACED', 'RESCHEDULED', 'CANCELLED', 'DISMISSED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_bal_breakdown_status ON breakdown_affected_lessons (breakdown_id, recovery_status);
CREATE INDEX idx_bal_lesson_status ON breakdown_affected_lessons (lesson_id, recovery_status);
