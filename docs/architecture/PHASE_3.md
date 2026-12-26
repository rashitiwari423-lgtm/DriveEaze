# Phase 3 Architecture (Member 2 — Backend): Instructors, Vehicles & Lesson Scheduling

## Entity Relationships

```text
users (optional) ──► instructors ──► instructor_skills (CAR, TWO_WHEELER)
                           ├──► instructor_availabilities (day_of_week + start/end)
                           └──► instructor_leaves (leave_date)

vehicles ──────────────────► vehicle_maintenances (startDateTime .. endDateTime)

learners + enrollments + instructors + vehicles ──► lessons
```

## Scheduling & Conflict-Detection Flow
1. Load `Enrollment` and verify `status == ACTIVE`, `Learner.active == true`, and `Course.active == true`.
2. Derive lesson window from `startTime` + `course.lessonDurationMinutes` (or explicit `endTime`) and verify school operating hours `06:00`–`20:00`.
3. Acquire MySQL `PESSIMISTIC_WRITE` row locks on the target `Instructor` and `Vehicle` to prevent simultaneous double-booking race conditions.
4. Validate `Instructor` is `ACTIVE`, holds the skill matching `Course.vehicleType` (`CAR` ↔ `CAR`, `TWO_WHEELER` ↔ `SCOOTER`), has no active leave on `lessonDate`, and has an active availability window covering `[startTime, endTime]`.
5. Validate `Vehicle` is `active == true`, `status == AVAILABLE` (`MAINTENANCE`, `BREAKDOWN`, `INACTIVE` blocked), matches required `VehicleType`, and has no overlapping `SCHEDULED`/`IN_PROGRESS` `VehicleMaintenance`.
6. Execute indexed DB overlap checks (`existing.startTime < newEnd AND existing.endTime > newStart`) against occupying lesson statuses (`SCHEDULED`, `RESCHEDULED`) for instructor, vehicle, and learner (`409 Conflict` on overlap; `CANCELLED` lessons do not block).
7. On `PATCH /api/lessons/{id}/reschedule`, all checks execute inside `@Transactional` before modifying the existing lesson record (`excludeLessonId` excludes the lesson being moved).

## Available Slots Computation (`AvailabilityService`)
`GET /api/availability?date=...&courseId=...` preloads eligible active instructors (filtered by skill, non-leave, and weekly window) and `AVAILABLE` matching vehicles, then steps candidate slots every `30` minutes inside `06:00`–`20:00` and emits only conflict-free `(startTime, endTime, instructor, vehicle)` tuples.

## Authorization
- `OWNER` / `STAFF`: Full instructor, vehicle, maintenance, and lesson management.
- `INSTRUCTOR`: Read own instructor record, availability, leaves, and assigned lessons (`403` on vehicle/other-instructor endpoints).
- `LEARNER`: Query `/api/availability`, schedule/view/reschedule/cancel only own lessons (`403` for other learners).
