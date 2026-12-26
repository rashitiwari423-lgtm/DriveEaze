# DriveEaze — Phase 10 API Documentation

## Module 10: Owner Dashboard, Expenses & Reports

Base URL: `http://localhost:8080/api`  
Authentication: Bearer JWT (`Authorization: Bearer <token>`)

---

## 1. Dashboard APIs
- `GET /api/dashboard/owner` (`OWNER` only) — Returns `{ totalLearners, activeLearners, newEnquiries, todayLessons, completedLessons, pendingPayments, monthlyRevenue, monthlyExpenses, expiringLicences, vehicleAlerts, fraudAlerts }`
- `GET /api/dashboard/today-lessons` (`OWNER`, `STAFF`, `INSTRUCTOR` scoped to own lessons) — Today's lesson schedule

## 2. Expense Management APIs
- `POST /api/expenses` (`OWNER`, `STAFF`) — `{ category: "FUEL|MAINTENANCE|INSTRUCTOR|OTHER", amount, description, expenseDate? }`
- `GET /api/expenses` (`OWNER`, `STAFF`)
- `DELETE /api/expenses/{id}` (`OWNER`, `STAFF`)

## 3. Report APIs
- `GET /api/reports/learners` (`OWNER`, `STAFF`)
- `GET /api/reports/enquiries` (`OWNER`, `STAFF`)
- `GET /api/reports/lessons?date=&startDate=&endDate=` (`OWNER`, `STAFF`)
- `GET /api/reports/payments?startDate=&endDate=` (`OWNER`)
- `GET /api/reports/revenue/monthly` (`OWNER`) — Last 6 months
- `GET /api/reports/expenses/monthly` (`OWNER`) — Last 6 months
- `GET /api/reports/courses` (`OWNER`)
- `GET /api/reports/vehicles` (`OWNER`, `STAFF`)
- `GET /api/reports/licences` (`OWNER`, `STAFF`)
- `GET /api/reports/fraud` (`OWNER`, `STAFF`)
- `GET /api/reports/rto/pass-rate` (`OWNER`, `STAFF`)
