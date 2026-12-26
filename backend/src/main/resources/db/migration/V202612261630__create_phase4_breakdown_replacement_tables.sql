CREATE TABLE IF NOT EXISTS vehicle_breakdowns (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    vehicle_id BIGINT NOT NULL,
    reported_by_user_id BIGINT NOT NULL,
    reported_at DATETIME(6) NOT NULL,
    reason VARCHAR(255) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    resolved_at DATETIME(6) NULL,
    resolved_by_user_id BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_vehicle_breakdowns_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles (id),
    CONSTRAINT fk_vehicle_breakdowns_reported_by FOREIGN KEY (reported_by_user_id) REFERENCES users (id),
    CONSTRAINT fk_vehicle_breakdowns_resolved_by FOREIGN KEY (resolved_by_user_id) REFERENCES users (id),
    CONSTRAINT chk_vehicle_breakdowns_severity CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
    CONSTRAINT chk_vehicle_breakdowns_status CHECK (status IN ('OPEN', 'RESOLVED')),
    INDEX idx_vehicle_breakdowns_vehicle_status (vehicle_id, status)
);

CREATE TABLE IF NOT EXISTS lesson_vehicle_changes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    lesson_id BIGINT NOT NULL,
    old_vehicle_id BIGINT NOT NULL,
    new_vehicle_id BIGINT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    changed_by_user_id BIGINT NOT NULL,
    changed_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_lvc_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id),
    CONSTRAINT fk_lvc_old_vehicle FOREIGN KEY (old_vehicle_id) REFERENCES vehicles (id),
    CONSTRAINT fk_lvc_new_vehicle FOREIGN KEY (new_vehicle_id) REFERENCES vehicles (id),
    CONSTRAINT fk_lvc_changed_by FOREIGN KEY (changed_by_user_id) REFERENCES users (id),
    INDEX idx_lvc_lesson_changed_at (lesson_id, changed_at)
);

CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    recipient_user_id BIGINT NULL,
    lesson_id BIGINT NULL,
    notification_type VARCHAR(50) NOT NULL,
    message VARCHAR(500) NOT NULL,
    is_read BIT(1) NOT NULL DEFAULT b'0',
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_notifications_recipient FOREIGN KEY (recipient_user_id) REFERENCES users (id),
    CONSTRAINT fk_notifications_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id),
    INDEX idx_notifications_recipient_read (recipient_user_id, is_read, created_at),
    INDEX idx_notifications_lesson (lesson_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_user_id BIGINT NULL,
    actor_label VARCHAR(120) NOT NULL,
    action VARCHAR(60) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id BIGINT NOT NULL,
    lesson_id BIGINT NULL,
    old_vehicle_id BIGINT NULL,
    new_vehicle_id BIGINT NULL,
    reason VARCHAR(255) NULL,
    details VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_user_id) REFERENCES users (id),
    CONSTRAINT fk_audit_logs_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id),
    CONSTRAINT fk_audit_logs_old_vehicle FOREIGN KEY (old_vehicle_id) REFERENCES vehicles (id),
    CONSTRAINT fk_audit_logs_new_vehicle FOREIGN KEY (new_vehicle_id) REFERENCES vehicles (id),
    INDEX idx_audit_logs_entity (entity_type, entity_id),
    INDEX idx_audit_logs_lesson (lesson_id),
    INDEX idx_audit_logs_created_at (created_at)
);
