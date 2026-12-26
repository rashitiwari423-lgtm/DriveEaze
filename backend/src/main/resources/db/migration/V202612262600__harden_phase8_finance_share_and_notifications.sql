-- ============================================================================
-- Phase 8 Live-Safe Hardening: Share Token Hashing, Payment Ledger,
-- Per-Vehicle Expenses, Course Freeze Actors & Notification Outbox Fields
--
-- Strategy: Expand -> Migrate (backfill) -> Contract (later release).
-- 100% additive & backward-compatible with all existing Phases 1..12 code.
--
-- IMPORTANT:
--   - Never edit merged migrations (V1..V5, V202612261430..V202612262500).
--   - Take a DB backup before running on staging or production.
-- ============================================================================

-- 1. progress_share_links: store SHA-256 hash instead of relying on raw tokens
ALTER TABLE progress_share_links
    ADD COLUMN token_hash CHAR(64) NULL AFTER token;

UPDATE progress_share_links
SET token_hash = SHA2(token, 256)
WHERE token_hash IS NULL AND token IS NOT NULL;

ALTER TABLE progress_share_links
    ADD CONSTRAINT uk_psl_token_hash UNIQUE (token_hash);

-- 2. payments: immutable ledger + idempotency key + receipt numbering + actor FK
ALTER TABLE payments
    ADD COLUMN receipt_number VARCHAR(40) NULL AFTER id,
    ADD COLUMN entry_type VARCHAR(20) NOT NULL DEFAULT 'PAYMENT' AFTER payment_type,
    ADD COLUMN reverses_payment_id BIGINT NULL AFTER entry_type,
    ADD COLUMN idempotency_key VARCHAR(100) NULL AFTER transaction_reference,
    ADD COLUMN recorded_by_user_id BIGINT NULL AFTER notes,
    ADD CONSTRAINT uk_payments_receipt_number UNIQUE (receipt_number),
    ADD CONSTRAINT uk_payments_idempotency_key UNIQUE (idempotency_key),
    ADD CONSTRAINT fk_payments_reverses
        FOREIGN KEY (reverses_payment_id) REFERENCES payments (id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_payments_recorded_by
        FOREIGN KEY (recorded_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    ADD CONSTRAINT chk_payments_entry_type
        CHECK (entry_type IN ('PAYMENT', 'REFUND', 'REVERSAL'));

-- 3. course_freezes: actor audit columns (who approved/resumed)
ALTER TABLE course_freezes
    ADD COLUMN approved_by_user_id BIGINT NULL AFTER approved_at,
    ADD COLUMN resumed_by_user_id BIGINT NULL AFTER resumed_at,
    ADD CONSTRAINT fk_cf_approved_by
        FOREIGN KEY (approved_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_cf_resumed_by
        FOREIGN KEY (resumed_by_user_id) REFERENCES users (id) ON DELETE SET NULL;

-- 4. expenses: optional vehicle link (per-vehicle cost reports) + actor FK
ALTER TABLE expenses
    ADD COLUMN vehicle_id BIGINT NULL AFTER category,
    ADD COLUMN recorded_by_user_id BIGINT NULL AFTER description,
    ADD CONSTRAINT fk_expenses_vehicle
        FOREIGN KEY (vehicle_id) REFERENCES vehicles (id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_expenses_recorded_by
        FOREIGN KEY (recorded_by_user_id) REFERENCES users (id) ON DELETE SET NULL;

CREATE INDEX idx_expenses_vehicle_date ON expenses (vehicle_id, expense_date);

-- 5. notifications: outbox delivery status, channel, dedup key & retry counter
ALTER TABLE notifications
    ADD COLUMN channel VARCHAR(20) NOT NULL DEFAULT 'IN_APP' AFTER notification_type,
    ADD COLUMN delivery_status VARCHAR(20) NOT NULL DEFAULT 'CREATED' AFTER channel,
    ADD COLUMN dedup_key VARCHAR(160) NULL AFTER delivery_status,
    ADD COLUMN retry_count INT NOT NULL DEFAULT 0 AFTER dedup_key,
    ADD CONSTRAINT uk_notifications_dedup_key UNIQUE (dedup_key),
    ADD CONSTRAINT chk_notifications_channel
        CHECK (channel IN ('IN_APP', 'EMAIL')),
    ADD CONSTRAINT chk_notifications_delivery_status
        CHECK (delivery_status IN ('CREATED', 'SENT', 'FAILED'));

CREATE INDEX idx_notifications_delivery_status ON notifications (delivery_status, created_at);
