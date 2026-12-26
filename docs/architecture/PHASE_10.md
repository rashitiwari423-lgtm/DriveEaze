# DriveEaze — Phase 10 Architecture Notes

## Scope
Phase 10 provides **Owner Dashboard Summaries, Operational/Financial Reports, and Basic Expense Tracking** reusing Phase 1–9 repositories and services without introducing report tables or a separate analytics database.

## Implementation
- **`expenses` (`V202612262430`)**: Simple expense table (`category`, `amount`, `description`, `expense_date`, `created_at`).
- **`DashboardService`**: Computes read-only metrics for `/api/dashboard/owner` and `/api/dashboard/today-lessons`.
- **`ReportService`**: Computes learner, enquiry conversion, lesson, payment/balance, 6-month revenue/expense trends, course revenue, vehicle utilization/breakdowns, licence/RTO summary, fraud alert summary, and first-attempt RTO pass rate dynamically from existing MySQL tables.
- **Authorization**: Financial dashboards/reports (`owner`, `payments`, `revenue/monthly`, `expenses/monthly`, `courses`) are restricted to `OWNER`; operational reports & expense entries allow `OWNER`/`STAFF`; learners are denied all dashboard/report endpoints (`403`).
