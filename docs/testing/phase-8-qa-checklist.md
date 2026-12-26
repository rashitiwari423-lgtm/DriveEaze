# Phase 8 QA Checklist (Member 4)

> Run against an **isolated MySQL 8 test/staging DB** after backing up first.

## Migration & Schema
- [ ] `V202612262600__harden_phase8_finance_share_and_notifications.sql` applies cleanly (`success = 1`).
- [ ] Existing `progress_share_links` rows have `token_hash` populated (64 hex chars, unique).
- [ ] `payments` has `receipt_number`, `entry_type`, `reverses_payment_id`, `idempotency_key`, `recorded_by_user_id`.
- [ ] `expenses` has nullable `vehicle_id` FK + index `idx_expenses_vehicle_date`.
- [ ] `notifications` has `channel`, `delivery_status`, `dedup_key` (unique), `retry_count`.
- [ ] `course_freezes` has `approved_by_user_id` and `resumed_by_user_id`.

## Integrity & Ledger Rules
- [ ] Duplicate non-null `payments.idempotency_key` is rejected at DB level.
- [ ] Negative/zero `payments.amount` and `expenses.amount` remain blocked by `CHECK` constraints.
- [ ] `notifications.dedup_key` prevents duplicate reminder rows on retry.
- [ ] App DB user (`driveeaze_app`) cannot `UPDATE` or `DELETE` rows in `audit_logs` once prod grants are applied.
- [ ] CSV exports neutralize cells beginning with `=`, `+`, `-`, `@` (spreadsheet formula injection check).
