# Module: Instructor Management (Phase 3)

## Overview
Manages instructor profiles, teaching skills (`CAR`, `TWO_WHEELER`), optional linked `User` accounts, and operational statuses.

## Rules & Constraints
- **Employee Code:** Unique, normalized uppercase (`INST-001`).
- **Linked User Account (`user_id`, optional):** Must exist, have role `INSTRUCTOR`, **and be `ACTIVE`** (`InstructorService.requireInstructorUser()`).
- **Statuses:** `ACTIVE`, `INACTIVE`, `ON_LEAVE`, `SUSPENDED`. Only `ACTIVE` instructors can receive new lesson assignments.
- **Metadata fields (added in `V202612261730`):** `licence_number`, `licence_expiry_date`, `joining_date`, `notes`, `version` (`@Version`).
- **No hard delete:** Instructors are deactivated via status updates so historical lesson records keep valid foreign keys.
