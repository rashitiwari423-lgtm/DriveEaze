# DriveEaze — Phase 9 API Documentation

## Module 9: Fraud / Suspicious Activity Alerts

Base URL: `http://localhost:8080/api/fraud-alerts`  
Authentication: Bearer JWT (`Authorization: Bearer <token>`)

---

## 1. Run Manual Fraud Scan
- **Endpoint:** `POST /api/fraud-alerts/scan`
- **Roles:** `OWNER`, `STAFF`
- **Behavior:** Evaluates recent lessons (`today - 30 days` to `today + 14 days`) against 4 rule-based checks without duplicate alert creation for already open/reviewed anomalies.
- **Response (`200 OK`):** `{ "message": "Fraud scan completed", "alertsCreated": 3 }`

## 2. List & View Alerts
- `GET /api/fraud-alerts?status=OPEN&severity=HIGH&type=TOO_MANY_LESSONS` (`OWNER`, `STAFF`, `INSTRUCTOR` — instructors only see alerts tied to their own lessons; learners denied `403`)
- `GET /api/fraud-alerts/{id}` (`OWNER`, `STAFF`, `INSTRUCTOR` for own lessons)

## 3. Alert Review Workflow
- `PATCH /api/fraud-alerts/{id}/review` — `OWNER`, `STAFF` (`OPEN -> REVIEWED`)
- `PATCH /api/fraud-alerts/{id}/resolve` — `OWNER`, `STAFF` (`OPEN`/`REVIEWED -> RESOLVED`, records `resolvedBy` + `resolvedAt`)
- `PATCH /api/fraud-alerts/{id}/dismiss` — `OWNER`, `STAFF` (`OPEN`/`REVIEWED -> DISMISSED`, records `resolvedBy` + `resolvedAt`)
