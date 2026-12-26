# DriveEaze — Phase 9 Architecture Notes

## Scope
Phase 9 adds a simple, rule-based **Suspicious Activity / Fraud Alert** review system (`Controller -> Service -> Repository`). Alerts never automatically block learners, cancel lessons, or modify financial/progress data.

## Rules Implemented (`FraudAlertService`)
1. `TOO_MANY_LESSONS` (`HIGH`): Flags when a learner has `> 4` (`MAX_DAILY_LESSONS`) `COMPLETED` lessons on the same day.
2. `OVERLAPPING_LESSONS` (`HIGH`): Flags when two non-cancelled lessons for the same learner share overlapping times (`startA < endB && endA > startB`).
3. `MISSING_PROGRESS` (`MEDIUM`): Flags when a `COMPLETED` lesson has no `LessonProgress` record.
4. `SUSPICIOUS_MODIFICATION` (`MEDIUM`): Flags when a lesson has `>= 5` audit log modifications (`LESSON_MODIFIED` / vehicle changes).

## Alert Lifecycle & Privacy
- Lifecycle: `OPEN -> REVIEWED -> RESOLVED | DISMISSED`.
- Duplicate Suppression: Skips alert creation when an `OPEN` or `REVIEWED` alert already exists for the same `(learner, date, TOO_MANY_LESSONS)` or `(lesson, type)`.
- Privacy: Learners have zero access to `/api/fraud-alerts/**` (`403`), and Phase 8 public sharing (`/api/shared/progress/{token}`) never includes alert data.
