# Module: Instructor Availability (Phase 3)

## Overview
Manages recurring weekly working windows (`instructor_availabilities`) and date-specific leave/exception blocks (`instructor_leaves`).

## Rules & Constraints
- **Operating Hours:** All windows must fall inside `06:00` – `20:00` (`Asia/Kolkata`) with `end_time > start_time`.
- **No Overlapping Windows:** Adding or updating an active weekly window rejects overlaps on the same instructor and day (`existing.start < newEnd AND existing.end > newStart`) with `409 Conflict`.
- **Soft Deactivation:** `deleteAvailability()` and `deleteLeave()` set `active = false` instead of hard-deleting historical rows.
- **Future-ready columns (mapped on entities from `V202612261730`):** `effective_from`, `effective_until`, `version` on weekly rules; nullable `start_time`/`end_time` on leaves for partial-day exceptions.
