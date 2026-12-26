-- ============================================================================
-- Phase 9.0 AI Foundation Tables (Zero Paid API Activation)
--
-- Adds:
--   1. kb_articles: curated, reviewed knowledge base with MySQL 8.4 FULLTEXT
--      search (MySQL 8.4 Community Edition does not have native VECTOR type).
--      Only APPROVED articles may be retrieved by learning/admin assistants.
--   2. ai_requests: observability ledger (tokens, latency, cost, status).
--      Intentionally stores NO raw prompts or responses containing personal data.
--   3. ai_feedback: user rating and optional short comment per AI request.
--
-- Never edit merged migrations (V1..V5, V202612261430..V202612262600).
-- ============================================================================

-- 1. Curated Knowledge Base Articles
CREATE TABLE kb_articles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    source_name VARCHAR(150) NOT NULL,
    source_url VARCHAR(500) NULL,
    jurisdiction VARCHAR(80) NOT NULL DEFAULT 'IN-MH',
    version_label VARCHAR(40) NOT NULL DEFAULT '1.0',
    effective_date DATE NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    reviewed_by_user_id BIGINT NULL,
    reviewed_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_kb_reviewed_by
        FOREIGN KEY (reviewed_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_kb_status
        CHECK (status IN ('DRAFT', 'APPROVED', 'RETIRED')),
    FULLTEXT INDEX ft_kb_articles_title_content (title, content)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_kb_articles_status_jurisdiction ON kb_articles (status, jurisdiction);

-- 2. AI Request Observability (NO raw PII/prompts stored)
CREATE TABLE ai_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NULL,
    role VARCHAR(30) NULL,
    feature VARCHAR(60) NOT NULL,
    provider VARCHAR(40) NOT NULL,
    model VARCHAR(80) NOT NULL,
    prompt_template_version VARCHAR(30) NOT NULL,
    input_tokens INT NOT NULL DEFAULT 0,
    output_tokens INT NOT NULL DEFAULT 0,
    latency_ms BIGINT NOT NULL DEFAULT 0,
    estimated_cost_usd DECIMAL(10, 6) NOT NULL DEFAULT 0.000000,
    status VARCHAR(20) NOT NULL,
    error_code VARCHAR(60) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_ai_requests_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_ai_requests_tokens
        CHECK (input_tokens >= 0 AND output_tokens >= 0 AND latency_ms >= 0),
    CONSTRAINT chk_ai_requests_cost
        CHECK (estimated_cost_usd >= 0),
    CONSTRAINT chk_ai_requests_status
        CHECK (status IN ('SUCCESS', 'FALLBACK', 'REJECTED', 'ERROR', 'DISABLED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_ai_requests_feature_created ON ai_requests (feature, created_at);
CREATE INDEX idx_ai_requests_user_created ON ai_requests (user_id, created_at);
CREATE INDEX idx_ai_requests_status_created ON ai_requests (status, created_at);

-- 3. AI Output Feedback
CREATE TABLE ai_feedback (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    request_id BIGINT NOT NULL,
    user_id BIGINT NULL,
    rating INT NOT NULL,
    comment VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_ai_feedback_request
        FOREIGN KEY (request_id) REFERENCES ai_requests (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ai_feedback_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_ai_feedback_rating
        CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_ai_feedback_request ON ai_feedback (request_id);
