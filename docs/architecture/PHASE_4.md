# Phase 4 Architecture (Member 2 — Backend): Vehicle Breakdown & Replacement

## Breakdown Workflow
1. `POST /api/vehicles/{vehicleId}/breakdown` acquires a `PESSIMISTIC_WRITE` lock on `Vehicle`, verifies it is active and has no existing `OPEN` breakdown (`409` if duplicate), persists `VehicleBreakdown`, switches `vehicle.status` to `BREAKDOWN`, discovers upcoming non-completed/non-cancelled lessons, and writes an `AuditLog` entry.
2. While `BREAKDOWN`, Phase 3 scheduling and replacement discovery automatically block the vehicle.
3. `PATCH /api/vehicles/{vehicleId}/breakdown/{breakdownId}/resolve` marks the breakdown `RESOLVED` while preserving history, and restores `AVAILABLE` only if the vehicle is active and has no overlapping maintenance or other `OPEN` breakdown.

## Replacement Workflow & Conflict Safety
1. `GET /api/lessons/{lessonId}/replacement-vehicles` reuses `SchedulingRules.mapCourseVehicleType`, `LessonRepository.existsVehicleTimeOverlap`, and `VehicleMaintenanceRepository.existsOverlappingMaintenance` to surface only active, `AVAILABLE`, same-type, conflict-free candidates.
2. `POST /api/lessons/{lessonId}/replace-vehicle` runs atomically inside `@Transactional`:
   - Re-verifies lesson status, original vehicle unavailability, instructor active status, replacement vehicle lock/type/availability, maintenance overlap (`400`), and slot overlap (`409`).
   - Preserves learner, instructor, date, and time window unchanged.
   - Inserts an immutable `LessonVehicleChange` record (`oldVehicle`, `newVehicle`, `reason`, `changedBy`, `changedAt`) before updating `lesson.vehicle`.
   - Persists `Notification` event(s) (`VEHICLE_REPLACED`) and `AuditLog` (`VEHICLE_REPLACED`).
3. If no compatible replacement exists, `POST /api/lessons/{lessonId}/mark-replacement-unavailable` transitions the lesson to `RESCHEDULED` (never `COMPLETED`), records a notification & audit entry, and keeps it ready for rescheduling.

## Status Guardrails
- `VehicleService.updateVehicleStatus` blocks direct transitions from `BREAKDOWN`, `MAINTENANCE`, or `INACTIVE` to `BOOKED`, and blocks manually setting `BREAKDOWN -> AVAILABLE` while an `OPEN` breakdown exists.
