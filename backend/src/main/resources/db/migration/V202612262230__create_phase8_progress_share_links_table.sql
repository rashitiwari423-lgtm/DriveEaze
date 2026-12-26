CREATE TABLE IF NOT EXISTS progress_share_links (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learner_id BIGINT NOT NULL,
    token VARCHAR(120) NOT NULL,
    active BIT(1) NOT NULL DEFAULT b'1',
    expires_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at TIMESTAMP NULL,
    view_count INT NOT NULL DEFAULT 0,
    CONSTRAINT uk_psl_token UNIQUE (token),
    CONSTRAINT fk_psl_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    INDEX idx_psl_learner_active (learner_id, active)
);
