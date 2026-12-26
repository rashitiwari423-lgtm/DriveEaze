# Phase 3 Database Schema (Hardened)

Non-breaking schema introduced by `V4__create_phase3_tables.sql`, `V5__seed_phase3_instructors_and_vehicles.sql`, and hardened by `V202612261730__harden_phase3_scheduling_and_history.sql`.

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o| INSTRUCTORS : "user_id (optional)"
    INSTRUCTORS ||--o{ INSTRUCTOR_SKILLS : "skills"
    INSTRUCTORS ||--o{ INSTRUCTOR_AVAILABILITIES : "weekly_rules"
    INSTRUCTORS ||--o{ INSTRUCTOR_LEAVES : "exceptions"
    VEHICLES ||--o{ VEHICLE_MAINTENANCES : "maintenance_blocks"
    LEARNERS ||--o{ LESSONS : "learner_id (lock #1)"
    ENROLLMENTS ||--o{ LESSONS : "enrollment_id"
    INSTRUCTORS ||--o{ LESSONS : "instructor_id (lock #2)"
    VEHICLES ||--o{ LESSONS : "vehicle_id (lock #3)"
    LESSONS ||--o{ LESSON_STATUS_HISTORY : "append_only_history"
```

## Concurrency & MySQL 8 Limitations
MySQL 8 does **not** support PostgreSQL-style range `EXCLUDE USING gist` constraints.
DriveEaze prevents double bookings using **two defense layers**:
1. **Primary (handles ALL partial and full overlaps):** Inside one `@Transactional` method (`LessonService.createLesson` / `rescheduleLesson`), rows are locked with `PESSIMISTIC_WRITE` (`jakarta.persistence.lock.timeout = 3000ms`) in a **strict fixed order**:
   `Learner` → `Instructor` → `Vehicle`
   All three overlap queries (`existing.start_time < newEnd AND existing.end_time > newStart`) run *after* locking, before inserting/updating.
2. **DB-level backup (exact same `start_time` only):** Three `STORED` generated columns with `UNIQUE` indexes (`active_instructor_slot`, `active_vehicle_slot`, `active_learner_slot`) active only when `status IN ('SCHEDULED', 'RESCHEDULED')`. When a lesson is `CANCELLED`, the generated columns become `NULL`, releasing the slot automatically.

## Key Integrity Controls
- **CHECK constraints:** `end_time > start_time` on `lessons` and `instructor_availabilities`; paired `start_time`/`end_time` on `instructor_leaves`; `duration_minutes > 0` on `lessons`; `transmission IN ('MANUAL', 'AUTOMATIC')` on `vehicles`; expanded instructor statuses (`ACTIVE`, `INACTIVE`, `ON_LEAVE`, `SUSPENDED`).
- **Optimistic locking:** `version` (`@Version`) on `instructors`, `instructor_availabilities`, `vehicles`, and `lessons`.
- **Append-only history:** `lesson_status_history` stores `SCHEDULED`, `RESCHEDULED`, `CANCELLED`, `COMPLETED`, `UPDATED` events with old/new date, time, instructor, vehicle, reason, actor user ID, and UTC timestamp.
- **Document expiry metadata (vehicles):** Nullable `registration_expiry_date`, `insurance_expiry_date`, `fitness_expiry_date`, `puc_expiry_date` ready for compliance checks and Phase 4+ reminders.
