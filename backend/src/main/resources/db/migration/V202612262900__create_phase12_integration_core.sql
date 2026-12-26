-- ============================================================================
-- Phase 12.1 Integration Core Schema (Tenant-Aware, Zero Paid Cost)
--
-- Adds:
--   1. integration_providers: platform catalog of supported capabilities
--   2. tenant_integrations: per-tenant provider connections (BYO keys model)
--   3. integration_credentials: AES-256-GCM encrypted secrets with key version
--   4. integration_jobs: MySQL-backed async job queue (SKIP LOCKED ready)
--   5. integration_events_in: inbound webhook deduplication log
--   6. integration_usage_counters: per-tenant monthly quota & cost guard
--
-- Never edit merged migrations (V1..V5, V202612261430..V202612262800).
-- ============================================================================

-- 1. Global catalog of supported integration providers
CREATE TABLE integration_providers (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    capability VARCHAR(30) NOT NULL,
    active BIT(1) NOT NULL DEFAULT b'1',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_integration_providers_code_cap UNIQUE (code, capability),
    CONSTRAINT chk_ip_capability CHECK (capability IN (
        'PAYMENT', 'EMAIL', 'SMS', 'WHATSAPP', 'GEOCODING', 'CALENDAR', 'ACCOUNTING'
    ))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tenant-owned provider connections
CREATE TABLE tenant_integrations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    provider_code VARCHAR(40) NOT NULL,
    capability VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'DISCONNECTED',
    non_secret_config VARCHAR(2000) NULL,
    last_ok_at DATETIME(6) NULL,
    last_error_code VARCHAR(60) NULL,
    last_error_message VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_ti_tenant_provider_cap UNIQUE (tenant_id, provider_code, capability),
    CONSTRAINT fk_ti_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT,
    CONSTRAINT chk_ti_status CHECK (status IN ('DISCONNECTED', 'CONNECTED', 'ERROR', 'DISABLED')),
    CONSTRAINT chk_ti_capability CHECK (capability IN (
        'PAYMENT', 'EMAIL', 'SMS', 'WHATSAPP', 'GEOCODING', 'CALENDAR', 'ACCOUNTING'
    ))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_ti_tenant_status ON tenant_integrations (tenant_id, status);

-- 3. Encrypted tenant credentials (write-only via API; AES-256-GCM envelope)
CREATE TABLE integration_credentials (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    tenant_integration_id BIGINT NOT NULL,
    ciphertext VARCHAR(4000) NOT NULL,
    iv VARCHAR(64) NOT NULL,
    key_version INT NOT NULL DEFAULT 1,
    masked_hint VARCHAR(20) NULL,
    rotated_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_ic_integration UNIQUE (tenant_integration_id),
    CONSTRAINT fk_ic_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ic_integration FOREIGN KEY (tenant_integration_id) REFERENCES tenant_integrations (id) ON DELETE RESTRICT,
    CONSTRAINT chk_ic_key_version CHECK (key_version > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_ic_tenant_id ON integration_credentials (tenant_id);

-- 4. MySQL-backed async integration job queue (no external broker required yet)
CREATE TABLE integration_jobs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    job_type VARCHAR(60) NOT NULL,
    capability VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    attempts INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 5,
    next_run_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    locked_until DATETIME(6) NULL,
    correlation_id VARCHAR(64) NULL,
    payload_json VARCHAR(4000) NOT NULL,
    last_error VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_ij_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT,
    CONSTRAINT chk_ij_status CHECK (status IN ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'DEAD_LETTER')),
    CONSTRAINT chk_ij_attempts CHECK (attempts >= 0 AND max_attempts > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_ij_poll ON integration_jobs (status, next_run_at);
CREATE INDEX idx_ij_tenant_status ON integration_jobs (tenant_id, status);

-- 5. Inbound webhook deduplication log (raw signature verified BEFORE parsing)
CREATE TABLE integration_events_in (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id BIGINT NULL,
    provider_code VARCHAR(40) NOT NULL,
    provider_event_id VARCHAR(150) NOT NULL,
    event_type VARCHAR(100) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'RECEIVED',
    minimal_payload VARCHAR(4000) NULL,
    received_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    processed_at DATETIME(6) NULL,
    CONSTRAINT uk_iei_provider_event UNIQUE (provider_code, provider_event_id),
    CONSTRAINT fk_iei_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT,
    CONSTRAINT chk_iei_status CHECK (status IN ('RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_iei_tenant_received ON integration_events_in (tenant_id, received_at);

-- 6. Per-tenant monthly usage & cost guardrails
CREATE TABLE integration_usage_counters (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    capability VARCHAR(30) NOT NULL,
    period_month CHAR(7) NOT NULL,
    used_count BIGINT NOT NULL DEFAULT 0,
    limit_count BIGINT NULL,
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_iuc_tenant_cap_month UNIQUE (tenant_id, capability, period_month),
    CONSTRAINT fk_iuc_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id) ON DELETE RESTRICT,
    CONSTRAINT chk_iuc_counts CHECK (used_count >= 0 AND (limit_count IS NULL OR limit_count >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
