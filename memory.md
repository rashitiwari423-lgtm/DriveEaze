# DriveEaze — Project Memory (`memory.md`)

> Purpose: Single source of truth for resolved bugs, architecture decisions, team rules, and gotchas so **a fixed issue is never reintroduced** and every AI session or teammate starts with accurate context.

---

## 1. Fixed Stack & Versions (Do Not Change)
- **Java:** `21` (local machine default is `25.0.2`; always set `JAVA_HOME=/Users/satyamkumar/Library/Java/JavaVirtualMachines/temurin-21.0.12.1/Contents/Home`)
- **Backend:** Spring Boot `3.4.3` (from `backend/pom.xml`), Maven, Spring Data JPA, Hibernate, Spring Security, Bean Validation
- **Auth:** `io.jsonwebtoken:jjwt-*` `0.12.6` (HS256, min 32-byte `JWT_SECRET` from env)
- **Database:** MySQL `8.0` (`InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`) + Flyway (`flyway-core` + `flyway-mysql`)
- **Frontend:** React + TypeScript + Vite (`frontend/`)
- **Schema rule:** `spring.jpa.hibernate.ddl-auto=validate` and `spring.jpa.open-in-view=false`. **Flyway is the single source of truth for schema.**

---

## 2. Team Ownership & Coordination
- **M1 (Divyansh):** React + TypeScript + Vite frontend (`frontend/`).
- **M2 (Rashi):** Spring Boot setup, controllers, REST APIs, security config, global exception handler, response format.
- **M3 (Satyam):** Database architecture, Flyway migrations, JPA entities, repositories, concurrency/locking, business logic, DB tests.
- **M4:** QA & testing (runs checklists on isolated test DB).

**Rules:**
- Never overwrite or duplicate M1/M2 files without checking first.
- Never hardcode secrets, passwords, or JWT keys anywhere (code, migrations, docs, git).
- Never log learner PII (phone, email, address, DOB).
- Never claim a test passed unless it was actually executed and output was seen — otherwise mark `NOT RUN`.

---

## 3. Standing Git Workflow Rule
- **Always sync before every step and before push:**
  ```bash
  git fetch origin
  git pull --ff-only origin main
  ```
- If `origin/main` has diverged, inspect first (`git log --stat HEAD..origin/main`) and rebase cleanly or ask before touching conflicting files.
- Never force-push `main`.

---

## 4. Flyway Migration History (Immutable — Never Edit Merged Files!)

| Order | File | Purpose |
|---|---|---|
| 1 | `V1__create_users_table.sql` | Phase 1 `users` table |
| 2 | `V2__create_phase2_tables.sql` | `learners`, `enquiries`, `courses`, `enrollments` |
| 3 | `V3__seed_initial_courses.sql` | 4 base courses (idempotent) |
| 4 | `V4__create_phase3_tables.sql` | `instructors`, `instructor_skills`, `instructor_availabilities`, `instructor_leaves`, `vehicles`, `vehicle_maintenances`, `lessons` |
| 5 | `V5__seed_phase3_instructors_and_vehicles.sql` | Initial instructors & vehicles (idempotent) |
| 6 | `V202612261430__enhance_auth_and_rbac_schema.sql` | `roles`, `user_roles`, lockout/lifecycle columns on `users`, `refresh_tokens`, `security_events` *(Rashi applied collation fix in `b37e33c`)* |
| 7 | `V202612261715__harden_phase2_integrity_and_history.sql` | `number_sequences`, business codes, `@Version`, `CHECK`s, `enrollments.active_key`, `enquiry_status_history`, `enrollment_status_history` |
| 8 | `V202612261730__harden_phase3_scheduling_and_history.sql` | `instructors`/`availabilities`/`leaves`/`vehicles`/`lessons` hardening, 3 exact-slot backup `UNIQUE` columns, `lesson_status_history` |
| 9 | `V202612261630`..`V202612262430` | M2 Phases 4–10 tables (breakdown, skills, licence/RTO, payments/freeze, share links, fraud, expenses) |
| 10 | `V202612262500__harden_phase4_breakdown_and_recovery.sql` | `vehicle_breakdowns` hardening (`BRK-`, `previous_vehicle_status`, `version`, CHECKs) + `breakdown_affected_lessons` snapshot table |
| 11 | `V202612262600__harden_phase8_finance_share_and_notifications.sql` | Live-safe expand/backfill: `progress_share_links.token_hash` (SHA-256), `payments` ledger/idempotency/receipt/actor, `course_freezes` actors, `expenses.vehicle_id`, `notifications` outbox/dedup fields |
| 12 | `V202612262700__create_phase9_ai_foundation_tables.sql` | `kb_articles` (MySQL 8.4 `FULLTEXT`, `APPROVED` only), `ai_requests` (no raw PII), `ai_feedback` |
| 13 | `V202612262800__create_phase10_tenant_foundation.sql` | Expand + backfill Tenant #1 (`firstgear-pune`): `tenants`, `plans`, `plan_limits`, `tenant_subscriptions`, nullable `tenant_id` FK + index on 13 core tables |
| 14 | `V202612262900__create_phase12_integration_core.sql` | `integration_providers`, `tenant_integrations`, `integration_credentials`, `integration_jobs`, `integration_events_in`, `integration_usage_counters` |

- **Next migration version MUST be strictly later than `202612262900`** (format: `VyyyyMMddHHmm__description.sql`).
- Always check `ls backend/src/main/resources/db/migration/` before creating a new migration.

---

## 5. Fixed Bugs & Lessons Learned (Do Not Reintroduce!)

### 5.1 MySQL Collation Mismatch on Joins (`b37e33c`)
- **Problem:** Joining `users.role` (default collation) with `roles.role_name` (`utf8mb4_unicode_ci`) failed with illegal mix of collations.
- **Fix:** Normalize collation explicitly when backfilling across older tables (`COLLATE utf8mb4_unicode_ci`) and always declare `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci` on new tables.

### 5.2 Missing `Learner` Row Lock in Lesson Scheduling (`f5d8985`)
- **Problem:** `LessonService` locked only `Instructor` and `Vehicle`, allowing a learner to be double-booked concurrently with two different instructors/vehicles.
- **Fix:** Always acquire `PESSIMISTIC_WRITE` (`jakarta.persistence.lock.timeout = 3000ms`) in **strict fixed order**:
  **`Learner` → `Instructor` → `Vehicle`**
  inside `@Transactional` before running all 3 overlap checks.

### 5.3 MySQL 8 Has No Range Exclusion Constraint
- **Rule:** Never assume `UNIQUE` indexes prevent partial time overlaps.
- **Current defense:**
  1. Primary: `PESSIMISTIC_WRITE` locks + half-open overlap query (`existing.startTime < newEnd AND existing.endTime > newStart`).
  2. Backup: Generated `STORED` columns `active_instructor_slot`, `active_vehicle_slot`, `active_learner_slot` (only non-NULL for `SCHEDULED`/`RESCHEDULED`; `CANCELLED` → `NULL`) prevent exact same `start_time` duplicates.

### 5.4 Duplicate Active Enrollments Race Condition (`29c0193`)
- **Problem:** Java `existsBy...` check alone can be bypassed by concurrent requests.
- **Fix:** `enrollments.active_key` `STORED` generated column (`CONCAT(learner_id, ':', course_id)` when `status IN ('PENDING','ACTIVE')`, else `NULL`) + `UNIQUE INDEX uk_enrollments_active_learner_course`. Multiple `NULL`s are allowed in MySQL so re-enrollment after `COMPLETED`/`CANCELLED` works automatically.

### 5.5 Reserved Word `year` in MySQL
- **Fix:** Use `manufacture_year` on `vehicles` (never bare `year`).

### 5.6 Scheduling Guards (`f5d8985`, `0ef8a9b`)
- **School timezone:** `SchedulingRules.SCHOOL_ZONE = ZoneId.of("Asia/Kolkata")`. Audit timestamps stored in UTC (`Instant` / `DATETIME(6)`).
- **No past scheduling:** Validate via `SchedulingRules.validateNotInPast(lessonDate, startTime)`.
- **Strict duration:** `durationMinutes` must equal `course.lessonDurationMinutes`.
- **Enrollment lesson cap:** Count `{SCHEDULED, RESCHEDULED, COMPLETED}` must stay `< enrollment.totalLessons`.
- **Business numbering:** Use `NumberSequenceService` (`INSERT IGNORE` + `SELECT ... FOR UPDATE`), **never** `count() + 1`.
- **Append-only history:** Every schedule, reschedule, and cancel writes a `LessonStatusHistory` row.
- **Back-to-back lessons allowed:** Half-open `[start, end)` (`10:00–10:45` and `10:45–11:30` do NOT conflict).

### 5.7 Safe `409 Conflict` Exception Mapping (`f5d8985`)
- `PessimisticLockingFailureException`, `OptimisticLockingFailureException`, and `DataIntegrityViolationException` are mapped in `GlobalExceptionHandler` to clean `409 Conflict` JSON with **zero SQL or stack trace leakage**.

### 5.9 Phase 6 Security Hardening (`SEC-3`, `SEC-5`, `SEC-6`)
- **Account lockout (`SEC-3`):** `User` maps `account_status`, `failed_login_attempts`, `locked_until`, `must_change_password`, `last_login_at`; `CustomUserDetails.isAccountNonLocked()` checks `locked_until`; `AuthService.login()` increments failures and locks after `AUTH_MAX_FAILED_ATTEMPTS` (default `5`) for `AUTH_LOCKOUT_MINUTES` (default `15`), using `@Transactional(noRollbackFor = BadCredentialsException.class)` so the counter actually commits!
- **No account enumeration (`SEC-5`):** `GlobalExceptionHandler` returns the exact same `"Invalid email or password"` message for `BadCredentialsException`, `DisabledException`, and all `AuthenticationException`s.
- **JWT issuer validation (`SEC-6`):** `JwtService` emits and strictly requires `iss` (`app.jwt.issuer` / `JWT_ISSUER`, default `driveeaze-api`).

### 5.8 Additional Phase 3 Service Guards
- **Vehicle number normalization:** `TextNormalizer.normalizeVehicleNumber()` strips internal whitespace and uppercases (`"MH 12 AB 1234"` → `"MH12AB1234"`).
- **Expired vehicle documents:** `Vehicle.hasExpiredDocumentOn(lessonDate)` blocks scheduling when any non-null registration/insurance/fitness/PUC expiry date is before `lessonDate`.
- **Instructor user link:** `InstructorService.requireInstructorUser()` requires role `INSTRUCTOR` **and** `user.isActive() == true`.
- **Availability overlap & soft deactivate:** `InstructorAvailabilityService` checks `existsOverlappingWindow(...)` on add/update and sets `active = false` instead of hard-deleting availability/leave rows.

### 5.8 Existing DB After `V202612261430` Edit
- Because Rashi updated `V202612261430` collation in `b37e33c`, anyone who already executed the old checksum locally must recreate their local dev DB or run `flyway repair` once.

### 5.9 Local Environment Gotchas (Satyam's Mac)
- Default `java` is `25.0.2` (use Temurin JDK `21.0.12.1`).
- `mvn` and `docker` are not currently installed on this machine, so automated Maven/Testcontainers tests cannot be run locally yet — always report them as **`NOT RUN`**.
- Local Homebrew MySQL is `26.7.0`, not `8.0` — prefer Docker Compose `mysql:8.0` once Docker is available.
- `README.md` v1.1 mentions "Odoo-first" from an early spec doc; actual repo stack is **Spring Boot + MySQL 8 + Flyway + React**.

---

## 6. Pending Team Handoffs (Optional Follow-ups)
- **M1:** Align remaining frontend API paths (`/auth/forgot-password`, `/auth/reset-password`, `/freeze-requests`, `/progress-shares`, `/logbook`); move refresh token off `localStorage` once M2 exposes refresh cookies (`SEC-2`). (`SEC-1` live-mode mock fallback & demo `OWNER` bypass are now fixed, plus `/notifications/me` path!)
- **M2:** Add refresh-token rotation/logout revocation (`SEC-2`), reverse-proxy rate limiting (`SEC-4`), and complete optional Phase 3/4 DTO/endpoint extensions. (`SEC-3`, `SEC-5`, `SEC-6` are now fixed!)
- **M4:** Check GitHub Actions CI run (`.github/workflows/ci.yml`) and run `docs/database/phase-6-integrity-checks.sql` + QA checklists on an **isolated MySQL 8 test DB**.
- **Infra:** Start local MySQL 8 using `docker compose up -d mysql` once Docker is installed (see `docs/database/database-setup.md`). Backend container image: `backend/Dockerfile`; prod profile: `application-prod.properties` (`clean-disabled=true`, graceful shutdown, HikariCP sizing); frontend Vercel config: `frontend/vercel.json`; frontend env template: `frontend/.env.production.example`; CI: `.github/workflows/ci.yml`; Deploy workflow (tag/manual): `.github/workflows/deploy.yml`; release report: `docs/release/phase-6-verification-report.md`; deployment plan: `docs/deployment/phase-7-deployment-plan.md`; Phase 8 audit: `docs/release/phase-8-final-audit.md`; Phase 9 AI foundation: `docs/architecture/PHASE_9_AI_FOUNDATION.md`; Phase 10 multi-tenant foundation: `docs/saas/` + `TenantContext.java` + `V202612262800`; Phase 11 mobile auth & role-gated app: `mobile/` + `docs/mobile/`; Phase 12 integration core & AES-256-GCM vault: `integration/` + `docs/integrations/` + `V202612262900`.
