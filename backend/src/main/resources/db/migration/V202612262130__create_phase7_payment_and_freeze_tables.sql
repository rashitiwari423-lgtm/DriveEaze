CREATE TABLE IF NOT EXISTS payments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learner_id BIGINT NOT NULL,
    enrollment_id BIGINT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    payment_method VARCHAR(20) NOT NULL,
    payment_type VARCHAR(30) NOT NULL,
    transaction_reference VARCHAR(120) NULL,
    payment_date DATE NOT NULL,
    notes VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_payments_tx_ref UNIQUE (transaction_reference),
    CONSTRAINT fk_payments_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    CONSTRAINT fk_payments_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id),
    CONSTRAINT chk_payments_amount CHECK (amount > 0),
    CONSTRAINT chk_payments_method CHECK (payment_method IN ('CASH', 'CARD', 'UPI')),
    CONSTRAINT chk_payments_type CHECK (payment_type IN ('COURSE_FEE', 'EXTRA_LESSON', 'LICENCE_SERVICE', 'REFRESHER', 'OTHER')),
    INDEX idx_payments_learner (learner_id),
    INDEX idx_payments_enrollment (enrollment_id),
    INDEX idx_payments_date (payment_date)
);

CREATE TABLE IF NOT EXISTS course_freezes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    enrollment_id BIGINT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NULL,
    status VARCHAR(20) NOT NULL,
    requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    approved_at TIMESTAMP NULL,
    resumed_at TIMESTAMP NULL,
    CONSTRAINT fk_cf_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id),
    CONSTRAINT chk_cf_status CHECK (status IN ('REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED')),
    INDEX idx_cf_enrollment_status (enrollment_id, status)
);
