# Phase 2 & 3 QA Checklist (Member 4)

> Run all tests against an **isolated test database** (`driving_school_test_db` or Testcontainers MySQL 8). Never run destructive tests against shared dev data.

## Migrations & Schema
- [ ] Clean DB: `V1`, `V2`, `V3`, `V4`, `V5`, `V202612261430`, `V202612261715`, `V202612261730` all show `success = 1` in `flyway_schema_history`.
- [ ] Seeded courses have `course_code` values (`CRS-001`..`CRS-004`).
- [ ] `enrollments` has generated column `active_key` and unique index `uk_enrollments_active_learner_course`.
- [ ] `lessons` has `lesson_number`, `version`, `active_instructor_slot`, `active_vehicle_slot`, `active_learner_slot`, and `lesson_status_history` table exists.

## Concurrency & Double-Booking
- [ ] Two parallel requests booking the **same instructor + overlapping time** → exactly 1 returns `201`, 1 returns `409`.
- [ ] Two parallel requests booking the **same vehicle + overlapping time** → exactly 1 returns `201`, 1 returns `409`.
- [ ] Two parallel requests booking the **same learner** with **different** instructors/vehicles at the same time → exactly 1 returns `201`, 1 returns `409`.
- [ ] Duplicate `ACTIVE` enrollment for same learner + course fails with `409` even under concurrent calls.
- [ ] Re-enrolling after `CANCELLED` or `COMPLETED` succeeds.
- [ ] Automated suite: `mvn test -Dtest=Phase2IntegrationTest,Phase3IntegrationTest,Phase3ConcurrencyAndHistoryTest`.

## Scheduling Rules & History
- [ ] Past date/time lesson creation or reschedule returns `400`.
- [ ] Duration differing from `course.lessonDurationMinutes` returns `400`.
- [ ] Booking beyond `enrollment.totalLessons` returns `400`.
- [ ] Back-to-back lessons (`10:00–10:45`, `10:45–11:30`) both succeed.
- [ ] `CANCELLED` lesson releases slot and allows rebooking.
- [ ] Newly created lesson receives `LSN-YYYY-NNNN` in `lessons.lesson_number`.
- [ ] `lesson_status_history` records `SCHEDULED` on create, `RESCHEDULED` (with old/new values) on reschedule, and `CANCELLED` on cancel.

## Security & Privacy
- [ ] Unauthenticated requests return `401`.
- [ ] `INSTRUCTOR` cannot view other instructors' lessons or vehicle admin endpoints (`403`).
- [ ] `LessonResponse` never exposes learner phone, email, address, or DOB.
- [ ] Lock/DB constraint errors return clean `409` JSON with zero SQL or stack traces.

## Regression
- [ ] `GET /api/health` returns `200`.
- [ ] `POST /api/auth/login` and `GET /api/auth/me` work for all seeded roles.
