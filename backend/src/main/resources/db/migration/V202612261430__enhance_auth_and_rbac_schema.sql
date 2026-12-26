-- ============================================================================
-- Phase 1 Auth & RBAC Schema Enhancement
-- Adds normalized roles/user_roles, account lockout/lifecycle fields on users,
-- rotating refresh tokens (SHA-256 hashed), and minimal security_events log.
--
-- IMPORTANT:
--   - Never modify V1__create_users_table.sql (immutable merged migration).
--   - All timestamps stored in UTC (DATETIME(6) / TIMESTAMP).
--   - No passwords, hashes, or tokens are seeded in migrations.
-- ============================================================================

-- 1. Normalized roles table (seeded with fixed Phase 1 roles)
CREATE TABLE roles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    role_name VARCHAR(30) NOT NULL,
    description VARCHAR(255) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_roles_role_name UNIQUE (role_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO roles (role_name, description) VALUES
    ('OWNER', 'Full platform and user-management access'),
    ('STAFF', 'Front-desk and operational staff access'),
    ('INSTRUCTOR', 'Driving instructor access for assigned training activities'),
    ('LEARNER', 'Learner portal access (accounts created in Phase 2)');

-- 2. Join table supporting multiple roles per user (composite PK enforces uniqueness)
CREATE TABLE user_roles (
    user_id BIGINT NOT NULL,
    role_id BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_user_roles PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_user_roles_role_id ON user_roles (role_id);

-- Backfill existing single-role assignments from legacy users.role column
INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, r.id
FROM users u
JOIN roles r ON r.role_name = (u.role COLLATE utf8mb4_unicode_ci);

-- 3. Enhance users table with lifecycle, lockout, and password hygiene fields
ALTER TABLE users
    ADD COLUMN account_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' AFTER password_hash,
    ADD COLUMN failed_login_attempts INT NOT NULL DEFAULT 0 AFTER account_status,
    ADD COLUMN locked_until DATETIME(6) NULL AFTER failed_login_attempts,
    ADD COLUMN must_change_password BIT(1) NOT NULL DEFAULT b'0' AFTER locked_until,
    ADD COLUMN password_changed_at DATETIME(6) NULL AFTER must_change_password,
    ADD COLUMN last_login_at DATETIME(6) NULL AFTER password_changed_at,
    MODIFY COLUMN role VARCHAR(20) NULL,
    ADD CONSTRAINT chk_users_account_status CHECK (account_status IN ('ACTIVE', 'INACTIVE', 'LOCKED'));

-- Backfill normalized lowercase emails and account_status from legacy active flag
UPDATE users
SET email = LOWER(TRIM(email)),
    account_status = CASE WHEN active = b'1' THEN 'ACTIVE' ELSE 'INACTIVE' END;

CREATE INDEX idx_users_account_status ON users (account_status);

-- 4. Rotating refresh tokens (stores ONLY SHA-256 hash of opaque random tokens)
CREATE TABLE refresh_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_family_id CHAR(36) NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    revoked_at DATETIME(6) NULL,
    replaced_by_id BIGINT NULL,
    user_agent VARCHAR(255) NULL,
    ip_address VARCHAR(45) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_refresh_tokens_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT fk_refresh_tokens_replaced_by FOREIGN KEY (replaced_by_id) REFERENCES refresh_tokens (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_refresh_tokens_user_revoked ON refresh_tokens (user_id, revoked_at);
CREATE INDEX idx_refresh_tokens_family ON refresh_tokens (token_family_id);
CREATE INDEX idx_refresh_tokens_expires_at ON refresh_tokens (expires_at);

-- 5. Minimal security events table (NOT the full audit module; never store secrets/tokens)
CREATE TABLE security_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NULL,
    event_type VARCHAR(50) NOT NULL,
    ip_address VARCHAR(45) NULL,
    details VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_security_events_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_security_events_user_created ON security_events (user_id, created_at);
CREATE INDEX idx_security_events_type_created ON security_events (event_type, created_at);
