-- ============================================================================
-- Phase 10.1 Multi-Tenant SaaS Foundation (EXPAND + BACKFILL Tenant #1)
--
-- Strategy: Expand -> Backfill -> Contract (future release).
-- 100% additive & non-breaking so existing single-tenant Phases 1..12 code
-- and CI integration tests keep running cleanly.
--
-- Additions:
--   1. tenants table (lifecycle states, branding metadata, slug unique)
--   2. plans & plan_limits tables (placeholder config; no live billing yet)
--   3. tenant_subscriptions table (links Tenant #1 to internal plan)
--   4. Seed Tenant #1 ("FirstGear Driving School") for existing live data
--   5. Add nullable tenant_id + FK + index on core business tables and
--      backfill all existing rows to Tenant #1.
--
-- CONTRACT PHASE (later migration, after all services pass TenantIsolationTest):
--   - Enforce tenant_id NOT NULL
--   - Convert global UNIQUE keys to (tenant_id, business_key)
--   - Update generated columns (active_key, active_*_slot) and number_sequences
--
-- Never edit merged migrations (V1..V5, V202612261430..V202612262700).
-- ============================================================================

-- 1. Tenants table (platform-owned)
CREATE TABLE tenants (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    slug VARCHAR(80) NOT NULL,
    school_name VARCHAR(150) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'TRIAL',
    primary_color VARCHAR(20) NULL,
    contact_email VARCHAR(150) NULL,
    contact_phone VARCHAR(30) NULL,
    city VARCHAR(80) NULL,
    state VARCHAR(80) NULL,
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_tenants_slug UNIQUE (slug),
    CONSTRAINT chk_tenants_status CHECK (status IN (
        'PENDING_VERIFICATION',
        'TRIAL',
        'ACTIVE',
        'PAST_DUE',
        'SUSPENDED',
        'CANCELLED',
        'PENDING_DELETION',
        'DELETED'
    ))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Plans & Plan Limits (platform-owned, configurable)
CREATE TABLE plans (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(100) NOT NULL,
    monthly_price_inr DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    is_internal BIT(1) NOT NULL DEFAULT b'0',
    active BIT(1) NOT NULL DEFAULT b'1',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_plans_code UNIQUE (code),
    CONSTRAINT chk_plans_price CHECK (monthly_price_inr >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE plan_limits (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    plan_id BIGINT NOT NULL,
    limit_key VARCHAR(60) NOT NULL,
    limit_value BIGINT NOT NULL,
    CONSTRAINT uk_plan_limits_plan_key UNIQUE (plan_id, limit_key),
    CONSTRAINT fk_plan_limits_plan
        FOREIGN KEY (plan_id) REFERENCES plans (id) ON DELETE RESTRICT,
    CONSTRAINT chk_plan_limits_value CHECK (limit_value >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE tenant_subscriptions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    plan_id BIGINT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    started_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ends_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_ts_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ts_plan FOREIGN KEY (plan_id) REFERENCES plans (id) ON DELETE RESTRICT,
    CONSTRAINT chk_ts_status CHECK (status IN ('TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_ts_tenant_status ON tenant_subscriptions (tenant_id, status);

-- 3. Seed internal plan & Tenant #1 for existing single-tenant production data
INSERT IGNORE INTO plans (code, name, monthly_price_inr, is_internal, active)
VALUES ('INTERNAL', 'Internal / Founding School', 0.00, b'1', b'1');

INSERT IGNORE INTO tenants (slug, school_name, status, city, state, timezone)
VALUES ('firstgear-pune', 'FirstGear Driving School', 'ACTIVE', 'Pune', 'Maharashtra', 'Asia/Kolkata');

INSERT IGNORE INTO tenant_subscriptions (tenant_id, plan_id, status)
SELECT t.id, p.id, 'ACTIVE'
FROM tenants t
JOIN plans p ON p.code = 'INTERNAL'
WHERE t.slug = 'firstgear-pune'
  AND NOT EXISTS (
      SELECT 1 FROM tenant_subscriptions ts WHERE ts.tenant_id = t.id
  );

-- 4. Expand core tenant-owned tables with nullable tenant_id + FK + index & backfill
SET @default_tenant_id = (SELECT id FROM tenants WHERE slug = 'firstgear-pune' LIMIT 1);

ALTER TABLE users ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_users_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE users SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_users_tenant_id ON users (tenant_id);

ALTER TABLE enquiries ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_enquiries_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE enquiries SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_enquiries_tenant_id ON enquiries (tenant_id);

ALTER TABLE learners ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_learners_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE learners SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_learners_tenant_id ON learners (tenant_id);

ALTER TABLE courses ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_courses_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE courses SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_courses_tenant_id ON courses (tenant_id);

ALTER TABLE enrollments ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_enrollments_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE enrollments SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_enrollments_tenant_id ON enrollments (tenant_id);

ALTER TABLE instructors ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_instructors_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE instructors SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_instructors_tenant_id ON instructors (tenant_id);

ALTER TABLE vehicles ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_vehicles_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE vehicles SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_vehicles_tenant_id ON vehicles (tenant_id);

ALTER TABLE lessons ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_lessons_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE lessons SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_lessons_tenant_id ON lessons (tenant_id);

ALTER TABLE vehicle_breakdowns ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_vb_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE vehicle_breakdowns SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_vb_tenant_id ON vehicle_breakdowns (tenant_id);

ALTER TABLE payments ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_payments_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE payments SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_payments_tenant_id ON payments (tenant_id);

ALTER TABLE expenses ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_expenses_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE expenses SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_expenses_tenant_id ON expenses (tenant_id);

ALTER TABLE notifications ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_notifications_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE notifications SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_notifications_tenant_id ON notifications (tenant_id);

ALTER TABLE audit_logs ADD COLUMN tenant_id BIGINT NULL AFTER id,
    ADD CONSTRAINT fk_audit_logs_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT;
UPDATE audit_logs SET tenant_id = @default_tenant_id WHERE tenant_id IS NULL;
CREATE INDEX idx_audit_logs_tenant_id ON audit_logs (tenant_id);
