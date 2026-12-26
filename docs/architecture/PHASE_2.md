# Phase 2 Architecture (Member 2 — Backend): Enquiry, Learner, Course & Enrollment

## Entity Relationships

```text
users (Phase 1)
   │ 1 (optional)
   ▼ 0..1
learners ◄─────────── enquiries (converted_learner_id, optional)
   │ 1                   ▲
   │                     │ source_enquiry_id (optional)
   ▼ *                   │
enrollments ─────────────┘
   │ *
   ▼ 1
courses
```

- All relationships are kept cleanly unidirectional on the JPA side (`Learner -> User`, `Enquiry -> Learner`, `Enrollment -> Learner / Course / Enquiry`) so there are zero bidirectional JSON recursion cycles.
- Controllers never return JPA entities directly; every endpoint maps through dedicated DTOs (`EnquiryMapper`, `LearnerMapper`, `CourseMapper`, `EnrollmentMapper`).

## Seed Data & Migrations
- `V2__create_phase2_tables.sql` creates `learners`, `enquiries`, `courses`, and `enrollments` with foreign keys and status/source constraints.
- `V3__seed_initial_courses.sql` seeds the four base courses idempotently (`Two-Wheeler` ₹3500 / 10 lessons / 30m, `Car Learner` ₹7500 / 20 lessons / 45m, `Car + Licence` ₹10500 / 20 lessons / 45m + licence support, `Refresher` ₹700 / 1 lesson / 60m).
- `database/schema.sql` and `database/seed.sql` mirror the Flyway scripts for clean reproducibility.

## Key Business Rules Enforced in Services
1. **Enquiry integrity**: Required `name`, `phone`, `courseInterested`; prevents duplicate open enquiries for same `phone + courseInterested`; validates status transitions.
2. **Learner deduplication**: Unique normalized `email` (`409 Conflict`) and `fullName + phone` check (`409 Conflict`) prevent duplicate profiles while still letting family members share a phone number.
3. **Enrollment validation**: Rejects nonexistent (`404`) or inactive (`400`) learners/courses, blocks duplicate `ACTIVE` enrollments for the same learner + course (`409`), initializes `completedLessons = 0` and `remainingLessons = course.totalLessons`, and defaults `agreedFee = course.price`.
4. **Atomic Enquiry Conversion (`POST /api/enquiries/{id}/convert`)**: Wrapped in Spring `@Transactional` so failing course/enrollment validation rolls back any newly created learner and preserves the enquiry's pre-conversion status.
5. **Phase 2 Scope Boundary**: `EnrollmentStatus.FROZEN` is reserved in schema/enum only; freeze operations explicitly reject with `400 Bad Request` until the later freeze phase.

## Security & Role Enforcement
- Enforced via Phase 1 JWT filter + `@PreAuthorize`:
  - `OWNER`: Full CRUD on courses, enquiries, learners, and enrollments.
  - `STAFF`: Manage enquiries, learners, and enrollments; view courses (`403` on course mutations).
  - `LEARNER`: View own linked learner profile (`/api/learners/me`, `/api/learners/{ownId}`) and own enrollments (`/api/enrollments/me`, `/api/learners/{ownId}/enrollments`); `403` on enquiries, course admin, and other learners' records.
  - `INSTRUCTOR`: `403` on enquiry/course/enrollment administration.
