# DriveEaze Database Conventions

All team members and migrations must follow these rules to keep the MySQL 8 schema consistent and safe.

## Naming & Types
- **Tables & columns:** `snake_case` (plural table names, e.g. `learners`, `lesson_status_history`).
- **Java classes:** `PascalCase` (singular entities, e.g. `Learner`, `LessonStatusHistory`).
- **Foreign keys:** `<referenced_entity>_id` (e.g. `learner_id`, `course_id`, `assigned_staff_id`). Use `ON DELETE RESTRICT` for core business records (never cascade-delete historical data).
- **Money:** `DECIMAL(10,2)` in MySQL and `BigDecimal` in Java. Never use `float` or `double`.
- **Enums:** Always `@Enumerated(EnumType.STRING)` in JPA (never `ORDINAL`).
- **Reserved words:** Avoid MySQL reserved words as column names (use `manufacture_year` instead of `year`).

## Timezone Rules
- **Audit / instant timestamps** (`created_at`, `updated_at`, `changed_at`, `cancelled_at`, `expires_at`): Stored in **UTC** (`DATETIME(6)` / `TIMESTAMP`, Java `Instant`).
- **School wall-clock fields** (lesson dates/times): Stored as `DATE` (`lesson_date`) + `TIME` (`start_time`, `end_time`) interpreted in `Asia/Kolkata` (`SchedulingRules.SCHOOL_ZONE`).
- **Date-only fields** (`date_of_birth`, `follow_up_date`, expiry dates): Stored as `DATE` (`LocalDate`).

## Integrity & Lifecycle
- **Storage engine & charset:** `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.
- **No Hibernate DDL:** Always `spring.jpa.hibernate.ddl-auto=validate` and `spring.jpa.open-in-view=false`.
- **Optimistic locking:** Add `@Version` (`version BIGINT NOT NULL DEFAULT 0`) on entities edited concurrently (e.g., `courses`, `learners`, `enquiries`, `enrollments`, `instructors`, `vehicles`, `lessons`).
- **Delete policy:** Deactivate via status flags (`active` / `status`), **never hard-delete** users, learners, courses, enrollments, instructors, vehicles, lessons, payments, or history rows.
- **DTO rule:** Never expose JPA entities directly in REST API responses.
- **PII rule:** Never log learner phone, email, address, or DOB.

## Flyway Migration Rules
- **Single source of truth:** All schema changes live in `backend/src/main/resources/db/migration/`.
- **Naming:** New migrations use UTC timestamp versions: `VyyyyMMddHHmm__short_description.sql`.
- **Immutability:** **Never edit a merged migration** — Flyway validates checksums on startup and will fail if edited. Always add a new migration with a version strictly later than all existing ones.
- **No secrets:** Never put passwords, hashes, or tokens inside any migration.
