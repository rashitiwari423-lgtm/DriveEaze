# Phase 4 Database Schema (Hardened)

Non-breaking schema built on `V202612261630__create_phase4_breakdown_replacement_tables.sql` and hardened by `V202612262500__harden_phase4_breakdown_and_recovery.sql`.

## Entity-Relationship Diagram

```mermaid
erDiagram
    VEHICLES ||--o{ VEHICLE_BREAKDOWNS : "has"
    VEHICLE_BREAKDOWNS ||--o{ BREAKDOWN_AFFECTED_LESSONS : "snapshots"
    LESSONS ||--o{ BREAKDOWN_AFFECTED_LESSONS : "tracked_in"
    LESSONS ||--o{ LESSON_VEHICLE_CHANGES : "vehicle_swaps"
    LESSONS ||--o{ LESSON_STATUS_HISTORY : "status_events"
    LESSONS ||--o{ NOTIFICATIONS : "notifies"
    USERS ||--o{ AUDIT_LOGS : "actors"
```

## Key Integrity Controls
- **`vehicle_breakdowns`:** Unique `breakdown_number` (`BRK-YYYY-NNNN`), `breakdown_type`, `previous_vehicle_status`, `resolution_notes`, `closed_at`, `@Version version`, expanded severity (`LOW`/`MEDIUM`/`HIGH`/`CRITICAL`) & status (`OPEN`/`REPORTED`/`UNDER_REVIEW`/`REPAIR_IN_PROGRESS`/`RESOLVED`/`CLOSED`), `CHECK (resolved_at IS NULL OR resolved_at >= reported_at)`.
- **`breakdown_affected_lessons`:** Per-lesson recovery snapshot (`PENDING`/`REPLACED`/`RESCHEDULED`/`CANCELLED`/`DISMISSED`), `interrupted_by_clock`, manual `learner_informed` flag for staff calls, `UNIQUE (breakdown_id, lesson_id)`, `ON DELETE RESTRICT` parent FKs.
- **Reused logs:** Existing `lesson_vehicle_changes`, `lesson_status_history`, `audit_logs`, and `notifications` are reused (no redundant log tables).
