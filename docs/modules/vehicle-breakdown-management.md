# Module: Vehicle Breakdown & Recovery Management (Phase 4)

## Workflow
1. **Report Breakdown (`VehicleBreakdownService.reportBreakdown`):**
   - Uses injectable `Clock` (`Asia/Kolkata`, `SchoolClockConfig`) — avoids server-UTC date drift.
   - Locks `Vehicle` (`PESSIMISTIC_WRITE`), rejects inactive vehicles and duplicate `OPEN` breakdowns (`409 Conflict`).
   - Generates `BRK-YYYY-NNNN`, saves `previous_vehicle_status`, sets `vehicle.status = BREAKDOWN`.
   - Snapshots upcoming occupying lessons into `breakdown_affected_lessons` (flags `interrupted_by_clock` when `start <= now < end`).
2. **Replace Vehicle (`VehicleReplacementService.replaceVehicle`):**
   - Locks in **strict Phase 3 order:** `Learner` → `Instructor` → `[oldVehicle, replacementVehicle]` (ascending ID order) to prevent deadlocks.
   - Re-validates replacement is `ACTIVE`, `AVAILABLE`, no `OPEN` breakdown, **no expired compliance documents (`hasExpiredDocumentOn`)**, matching category, no maintenance overlap, no lesson overlap.
   - Preserves original vehicle in `lesson_vehicle_changes`, writes `lesson_status_history` (`UPDATED`), marks matching `PENDING` recovery snapshot rows `REPLACED`, records notification & audit log.
3. **No Replacement Available (`markReplacementUnavailable`):**
   - Transitions lesson to `RESCHEDULED`, writes `lesson_status_history`, marks matching `PENDING` recovery rows `RESCHEDULED`.
4. **Resolve Breakdown (`resolveBreakdown`):**
   - Marks `RESOLVED` with `resolved_at` (school clock) and `resolved_by`.
   - Restores `AVAILABLE` **only if** vehicle is active, has **no expired compliance documents**, no other `OPEN` breakdown, and no overlapping maintenance right now.
5. **Booking Guard (`LessonService`):**
   - Blocks scheduling any lesson onto a vehicle with an `OPEN` breakdown even if status drifted.
