# DriveEaze — Phase 6 Architecture Notes

## Scope
Phase 6 implements **Learner's Licence & RTO Driving Test Tracking** on top of Phases 1–5 while preserving a simple `Controller -> Service -> Repository` design.

## Database Tables
- `learner_licences`: Tracks `licence_number` (unique), `issue_date`, `expiry_date`, `eligibility_date`, `licence_type` (`LEARNER_CAR`, `LEARNER_TWO_WHEELER`, `BOTH`), and `status` (`ACTIVE`, `EXPIRING`, `EXPIRED`, `CANCELLED`).
- `rto_tests`: Links `learner_id` and `licence_id`, tracks `test_date`, `test_time`, `test_type` (`CAR_DRIVING_TEST`, `TWO_WHEELER_TEST`, `COMBINED`), `test_center`, `booking_reference`, `status` (`PLANNED`, `BOOKED`, `COMPLETED`, `CANCELLED`), `result` (`PENDING`, `PASSED`, `FAILED`), `attempt_number`, `recommended_additional_lessons`, and `notes`.

## Core Lifecycles & Rules
1. **Centralized Status & Eligibility (`LicenceStatusService`)**:
   - `eligibilityDate` defaults to `issueDate + app.licence.waiting-period-days` (30 days) when not explicitly provided.
   - Effective status is calculated dynamically from `expiryDate` and `app.licence.expiring-warning-days` (30 days): `EXPIRED` if past `expiryDate`, `EXPIRING` within warning window, else `ACTIVE` (unless `CANCELLED`).
2. **RTO Test Booking & Multi-Attempt History (`RtoTestService`)**:
   - Rejects bookings when licence is missing, cancelled, expired, expires before `testDate`, eligibility date has not arrived, or `testType` is incompatible with `licenceType`.
   - Automatically increments `attemptNumber` for subsequent bookings without overwriting prior `FAILED` or `CANCELLED` records.
   - Final results (`PASSED` / `FAILED`) can only be recorded once a test is `COMPLETED`, preserving `recommendedAdditionalLessons` for failed attempts without coupling to payments or enrollment mutations.
3. **Digital Logbook Integration (`LearnerLogbookService`)**:
   - `GET /api/learners/{learnerId}/logbook` includes `licence`, `rtoTests`, and chronological `LICENCE_ISSUED`, `LICENCE_ELIGIBILITY`, `LICENCE_EXPIRY`, and `RTO_TEST` timeline entries.
