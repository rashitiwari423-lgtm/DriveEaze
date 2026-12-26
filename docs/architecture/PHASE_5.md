# DriveEaze — Phase 5 Architecture Notes

## Scope
Phase 5 adds **Lesson Progress Tracking, Skill Mastery Tracking, Instructor Feedback, Practice Tests, and the Centralized Digital Learner Logbook** on top of Phases 1–4 without duplicating `Lesson`, `Learner`, `Enrollment`, or `Instructor` workflows.

## Database Schema (Flyway)
- `V202612261830__create_phase5_progress_skills_practice_tables.sql`:
  - `lesson_progress` (`UNIQUE lesson_id`, `CHECK performance_rating BETWEEN 1 AND 5`, `CHECK attendance_status IN ('PRESENT','ABSENT','LATE')`)
  - `lesson_progress_topics` & `lesson_progress_improvements` (`ON DELETE CASCADE`)
  - `skills` (`UNIQUE (name, vehicle_type)`, `vehicle_type IN ('CAR','TWO_WHEELER')`)
  - `learner_skill_progress` (`UNIQUE (learner_id, skill_id)`, `CHECK score BETWEEN 0 AND 100`, `status IN ('NOT_STARTED','LEARNING','IMPROVING','CONFIDENT')`)
  - `practice_tests` (`test_type IN ('ROAD_SIGNS','TRAFFIC_RULES','GENERAL_THEORY')`)
- `V202612261831__seed_phase5_skills.sql`:
  - Idempotently seeds 11 `CAR` skills and 8 `TWO_WHEELER` skills.

## Core Design Decisions
1. **No Progress Duplication**: `LessonProgress` links via `@OneToOne` to `Lesson` (`lessons.id`) rather than duplicating lesson date, time, or vehicle metadata.
2. **Safe Enrollment & Lesson Synchronization**:
   - Submitting `PRESENT` or `LATE` marks the lesson `COMPLETED` and safely increments `enrollment.completedLessons` (never exceeding `totalLessons`) and updates `remainingLessons`.
   - `ABSENT` records attendance and feedback without falsely incrementing completed lessons.
   - Updating attendance via `PUT` reconciles the previous attendance state atomically inside the transaction.
3. **Reusable Skill Matrix & Automatic Topic Mapping**:
   - `Skill` stores catalog entries per `SkillVehicleType` (`CAR`, `TWO_WHEELER`) instead of per-course tables.
   - `SkillStatusMapper` deterministically derives status from score (`0=NOT_STARTED`, `1-39=LEARNING`, `40-74=IMPROVING`, `75-100=CONFIDENT`) and converts lesson rating (`1..5`) to initial/blended skill scores only for skills matched in `practicedTopics` (never blindly overwriting unrelated skills).
4. **Backend-Calculated Metrics & Authorization**:
   - Practice test percentages/pass verdicts (`app.practice-test.passing-percentage`), completion percentages, and average ratings are computed server-side.
   - `LearnerAccessPolicy` enforces strict scoping across `OWNER`/`STAFF` (all), `LEARNER` (self only), and `INSTRUCTOR` (only learners with an assigned lesson).
