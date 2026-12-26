# DriveEaze — Phase 7 Architecture Notes

## Scope
Phase 7 adds **Course Payments & Receipts** and **Course Freeze / Resume** following a simple `Controller -> Service -> Repository` pattern.

## Tables (`V202612262130`)
- `payments`: Stores individual payment records (`amount`, `payment_method`, `payment_type`, `transaction_reference`, `payment_date`, `notes`) linked to `learners` and `enrollments` with unique constraint on non-null `transaction_reference`.
- `course_freezes`: Stores freeze requests (`reason`, `start_date`, `end_date`, `status`, `requested_at`, `approved_at`, `resumed_at`) linked to `enrollments`.

## Key Rules
1. **Dynamic Balance Calculation**: `totalFee = enrollment.agreedFee`, `paidAmount = sum(payments for enrollment)`, and `remainingAmount = totalFee - paidAmount`, rejecting overpayments (`remainingAmount < 0`).
2. **Freeze Lifecycle & Scheduling Guard**:
   - Only `ACTIVE` enrollments without an open (`REQUESTED` / `APPROVED`) freeze can be requested (`409` on duplicate).
   - Approving sets `EnrollmentStatus.FROZEN`; rejecting keeps `EnrollmentStatus.ACTIVE`; resuming sets `EnrollmentStatus.ACTIVE`.
   - `LessonService.validateEnrollmentForScheduling` blocks new lesson bookings while `FROZEN` (`"Course is currently frozen."`) without altering past lessons, skill progress, or payments.
