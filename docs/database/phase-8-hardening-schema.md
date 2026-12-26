# Phase 8 Hardening Schema (`V202612262600`)

Non-breaking **expand → migrate → contract** migration strengthening security, finance ledger integrity, per-vehicle cost reporting, freeze accountability, and notification deduplication across existing Phases 5–10 tables.

## Entity-Relationship Overview

```mermaid
erDiagram
    LEARNERS ||--o{ PROGRESS_SHARE_LINKS : "token_hash (SHA-256)"
    ENROLLMENTS ||--o{ PAYMENTS : "idempotency_key + receipt_number"
    PAYMENTS ||--o| PAYMENTS : "reverses_payment_id (immutable ledger)"
    USERS ||--o{ PAYMENTS : "recorded_by_user_id"
    ENROLLMENTS ||--o{ COURSE_FREEZES : "approved_by / resumed_by"
    VEHICLES ||--o{ EXPENSES : "vehicle_id (optional)"
    USERS ||--o{ EXPENSES : "recorded_by_user_id"
    USERS ||--o{ NOTIFICATIONS : "channel + delivery_status + dedup_key"
```

## Summary of Additive Changes
1. **`progress_share_links`:** Added `token_hash CHAR(64) UNIQUE` and backfilled `SHA2(token, 256)` so services can migrate off raw token lookups without downtime.
2. **`payments`:** Added `receipt_number` (unique), `entry_type` (`PAYMENT`/`REFUND`/`REVERSAL`), `reverses_payment_id` (self-FK `ON DELETE RESTRICT`), `idempotency_key` (unique nullable), and `recorded_by_user_id` FK.
3. **`course_freezes`:** Added `approved_by_user_id` and `resumed_by_user_id` FKs.
4. **`expenses`:** Added nullable `vehicle_id` FK (`ON DELETE RESTRICT`) + index `(vehicle_id, expense_date)` for accurate per-vehicle cost reporting + `recorded_by_user_id` FK.
5. **`notifications`:** Added `channel` (`IN_APP`/`EMAIL`), `delivery_status` (`CREATED`/`SENT`/`FAILED`), `dedup_key` (unique nullable), and `retry_count` for safe scheduled reminder retries.

## Production Rollout & Contract Follow-up
- **Backward safe:** All new columns are nullable or have safe defaults — older app containers continue to run undisturbed.
- **Future contract step (after M2 updates Java services):** Switch `ProgressShareService` lookups strictly to `token_hash`, drop raw `progress_share_links.token` in a later migration, and populate `payments.idempotency_key` / `receipt_number`.
