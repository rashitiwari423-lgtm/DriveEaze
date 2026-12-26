# Module: Lesson Scheduling (Phase 3)

## Overview
Manages lesson creation, rescheduling, and cancellation with concurrency-safe double-booking prevention for `Learner`, `Instructor`, and `Vehicle`.

## School Timezone & Hours
- **Timezone:** `Asia/Kolkata` (`SchedulingRules.SCHOOL_ZONE`) for wall-clock lesson dates/times and past-time validation.
- **Operating Hours:** `06:00` – `20:00` (`SCHOOL_OPEN_TIME` to `SCHOOL_CLOSE_TIME`). No midnight crossing allowed.
- **Audit Timestamps:** Stored in UTC (`Instant` / `DATETIME(6)`).

## Overlap Rule (Half-Open Interval)
Two active lessons occupy intervals `[start, end)`.
- **Overlap condition:** `existing.startTime < newEnd AND existing.endTime > newStart`
- Back-to-back lessons (e.g. `10:00–10:45` and `10:45–11:30`) are **allowed**.
- Occupying statuses: `SCHEDULED`, `RESCHEDULED`. `CANCELLED` lessons never block slots.

## Scheduling Transaction Flow
1. Validate enrollment is `ACTIVE`, learner is active, and course is active.
2. Validate `[startTime, endTime]` falls within `06:00`–`20:00`, is not in the past (`Asia/Kolkata`), and duration matches `course.lessonDurationMinutes`.
3. Acquire `PESSIMISTIC_WRITE` locks (3000 ms timeout) in fixed order: **Learner → Instructor → Vehicle**.
4. Verify non-cancelled lesson count `< enrollment.totalLessons`.
5. Validate instructor is `ACTIVE`, qualified for vehicle type, not on leave, and covered by an active availability window.
6. Validate vehicle is `AVAILABLE`, active, matches course vehicle type, and has no overlapping maintenance window.
7. Run all three overlap queries (instructor, vehicle, learner; excluding current lesson on reschedule).
8. Generate `LSN-YYYY-NNNN` via `NumberSequenceService` and save lesson.
9. Write append-only event (`SCHEDULED`, `RESCHEDULED`, or `CANCELLED`) to `lesson_status_history`.

## Error Handling
- Overlap, lock timeout, optimistic lock failure, or DB unique constraint violation → **`409 Conflict`** with safe JSON payload (no SQL or stack traces exposed).
- Past date, duration mismatch, lesson cap reached, inactive resource, or outside availability → **`400 Bad Request`**.
