# Phase 4 QA Checklist (Member 4)

> Run against an **isolated MySQL 8 test DB**. Never run destructive tests against shared dev data.

## Migrations & Schema
- [ ] `V202612262500__harden_phase4_breakdown_and_recovery.sql` applies cleanly (`success = 1`).
- [ ] `vehicle_breakdowns` has `breakdown_number`, `breakdown_type`, `previous_vehicle_status`, `resolution_notes`, `closed_at`, `version`.
- [ ] `breakdown_affected_lessons` exists with `UNIQUE (breakdown_id, lesson_id)` and `ON DELETE RESTRICT` FKs.

## End-to-End Breakdown Scenario
- [ ] Book 3 future lessons on Car 7 (`MH12BK0007`) → report breakdown → vehicle status becomes `BREAKDOWN`.
- [ ] Duplicate `OPEN` breakdown on Car 7 returns `409 Conflict`.
- [ ] `breakdown_affected_lessons` contains 3 `PENDING` snapshot rows.
- [ ] `GET /api/lessons/{id}/replacement-vehicles` excludes broken, inactive, wrong-category, overlapping, maintenance-blocked, and **expired-document** vehicles.
- [ ] Replace lesson #1 → time/instructor unchanged, `lesson_vehicle_changes` + `lesson_status_history` recorded, snapshot marked `REPLACED`.
- [ ] Mark lesson #2 replacement unavailable → lesson becomes `RESCHEDULED`, snapshot marked `RESCHEDULED`.
- [ ] Resolve breakdown → returns `RESOLVED`; if document is expired or maintenance overlaps now, vehicle does **NOT** become `AVAILABLE`.
- [ ] Booking a new lesson on a vehicle with an `OPEN` breakdown is blocked (`400`).

## Concurrency & Security
- [ ] Two parallel replacements targeting the same replacement vehicle slot → only 1 succeeds (`200`), 1 returns `409`.
- [ ] `INSTRUCTOR` can report breakdown only for a vehicle assigned to their upcoming lesson (`403` otherwise).
- [ ] `mvn test -Dtest=Phase4IntegrationTest` passes on JDK 21 + MySQL 8.
