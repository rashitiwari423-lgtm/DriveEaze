# Module: Vehicle Management (Phase 3)

## Overview
Manages training vehicles (`CAR`, `SCOOTER`), operational status, maintenance windows, and document expiry checks.

## Rules & Constraints
- **Vehicle Number Normalization:** All whitespace is stripped and characters uppercased (`"MH 12 AB 1234"` → `"MH12AB1234"`) via `TextNormalizer.normalizeVehicleNumber()` before uniqueness checks and persistence.
- **Statuses:** `AVAILABLE`, `BOOKED`, `MAINTENANCE`, `BREAKDOWN`, `INACTIVE`. Only `AVAILABLE` + `active = true` vehicles can be scheduled.
- **Compatibility:** `Course.vehicleType` must match `Vehicle.vehicleType` (`CAR` ↔ `CAR`, `TWO_WHEELER` ↔ `SCOOTER`).
- **Document Expiry Blocking:** If `registration_expiry_date`, `insurance_expiry_date`, `fitness_expiry_date`, or `puc_expiry_date` is set and falls strictly before `lessonDate`, lesson scheduling is blocked (`400 Bad Request`).
- **Optimistic Locking:** `@Version` column `version` protects concurrent vehicle edits.
- **No hard delete:** Vehicles are marked `INACTIVE` to preserve historical lesson references.
