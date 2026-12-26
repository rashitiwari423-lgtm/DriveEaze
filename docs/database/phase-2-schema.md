# Phase 2 Database Schema (Hardened)

Non-breaking schema introduced by `V2__create_phase2_tables.sql`, `V3__seed_initial_courses.sql`, and hardened by `V202612261715__harden_phase2_integrity_and_history.sql`.

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o| LEARNERS : "user_id (optional)"
    USERS ||--o{ ENQUIRIES : "assigned_staff_id"
    COURSES ||--o{ ENQUIRIES : "preferred_course_id"
    ENQUIRIES ||--o| LEARNERS : "converted_learner_id / source_enquiry_id"
    LEARNERS ||--o{ ENROLLMENTS : "learner_id"
    COURSES ||--o{ ENROLLMENTS : "course_id"
    ENQUIRIES ||--o{ ENROLLMENTS : "source_enquiry_id"
    ENQUIRIES ||--o{ ENQUIRY_STATUS_HISTORY : "tracks"
    ENROLLMENTS ||--o{ ENROLLMENT_STATUS_HISTORY : "tracks"
    NUMBER_SEQUENCES {
        bigint id PK
        varchar sequence_key
        int sequence_year
        bigint current_value
    }
```

## Key Integrity Controls
- **No duplicate active enrollments (DB-level):** `enrollments.active_key` is a MySQL 8 `STORED` generated column (`CONCAT(learner_id, ':', course_id)` when `status IN ('PENDING', 'ACTIVE')`, else `NULL`) protected by `uk_enrollments_active_learner_course`. Re-enrolling after `COMPLETED`/`CANCELLED` is allowed because MySQL `UNIQUE` allows multiple `NULL` values.
- **Business numbering (`number_sequences`):** Race-safe `ENQ-YYYY-NNNN`, `LRN-YYYY-NNNN`, `ENR-YYYY-NNNN`, and `LSN-YYYY-NNNN` generated via `INSERT IGNORE` + `SELECT ... FOR UPDATE` in `NumberSequenceService`.
- **Optimistic locking:** `version` columns added to `courses`, `learners`, `enquiries`, and `enrollments`.
- **CHECK constraints:** Non-negative fees (`price >= 0`, `agreed_fee >= 0`), positive lesson counts and duration, non-negative theory/simulator counts.
- **Append-only status history:** `enquiry_status_history` and `enrollment_status_history` preserve status transitions with UTC `DATETIME(6)` timestamps and `ON DELETE RESTRICT` parent FKs.
- **Money & Timezone conventions:** `DECIMAL(10,2)` / `BigDecimal` for all money; UTC `DATETIME(6)` for timestamps; `DATE` for date-only fields.
