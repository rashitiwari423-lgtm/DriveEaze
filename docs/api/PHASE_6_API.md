# DriveEaze — Phase 6 API Documentation

## Module 6: Learner's Licence + RTO Test Tracking

Base URL: `http://localhost:8080/api`  
Authentication: Bearer JWT (`Authorization: Bearer <token>`)

---

## 1. Learner's Licence APIs

### 1.1 Create Learner's Licence
- **Endpoint:** `POST /api/licences`
- **Roles:** `OWNER`, `STAFF`
- **Request Body:**
```json
{
  "learnerId": 3,
  "licenceNumber": "MH12LL20260001",
  "issueDate": "2026-11-15",
  "expiryDate": "2027-05-14",
  "eligibilityDate": "2026-12-15",
  "licenceType": "LEARNER_CAR"
}
```
- **Notes:** `eligibilityDate` is optional; if omitted, calculated automatically as `issueDate + app.licence.waiting-period-days` (default `30` days). `licenceType`: `LEARNER_CAR`, `LEARNER_TWO_WHEELER`, or `BOTH`.
- **Response (`201 Created`):** `LicenceResponse` with computed live `status` (`ACTIVE`, `EXPIRING`, `EXPIRED`), `daysUntilExpiry`, and `eligibleForTest`.

### 1.2 List / View Licences
- `GET /api/licences` — `OWNER`, `STAFF`
- `GET /api/licences/{id}` — `OWNER`, `STAFF`, assigned `INSTRUCTOR`, owning `LEARNER`
- `GET /api/learners/{learnerId}/licence` — `OWNER`, `STAFF`, assigned `INSTRUCTOR`, owning `LEARNER`
- `GET /api/learners/{learnerId}/licence-status` — `OWNER`, `STAFF`, assigned `INSTRUCTOR`, owning `LEARNER` (combines licence validity, eligibility, attempt count, and latest RTO outcome)

### 1.3 Update Licence & Status
- `PUT /api/licences/{id}` — `OWNER`, `STAFF`
- `PATCH /api/licences/{id}/status` — `OWNER`, `STAFF` (`{ "status": "CANCELLED" | "ACTIVE" | "EXPIRED" }`)

### 1.4 Expiry Tracking APIs
- `GET /api/licences/expiring?days=30` — `OWNER`, `STAFF` (returns non-cancelled licences expiring within `[today, today + days]`)
- `GET /api/licences/expired` — `OWNER`, `STAFF`

---

## 2. RTO Test APIs

### 2.1 Book RTO Test
- **Endpoint:** `POST /api/rto-tests`
- **Roles:** `OWNER`, `STAFF`
- **Request Body:**
```json
{
  "learnerId": 3,
  "testDate": "2026-12-30",
  "testTime": "10:00:00",
  "testType": "CAR_DRIVING_TEST",
  "testCenter": "Pune Central RTO",
  "bookingReference": "RTO-2026-101",
  "status": "BOOKED",
  "notes": "Morning slot"
}
```
- **Eligibility Rules Checked:**
  - Learner must hold a valid, non-cancelled, non-expired learner's licence covering `testDate`.
  - `eligibilityDate` must be reached (`400 Bad Request`: `"Learner is not yet eligible for the driving test."`).
  - `testType` (`CAR_DRIVING_TEST`, `TWO_WHEELER_TEST`, `COMBINED`) must match `licenceType`.
  - Duplicate active bookings (`PLANNED`/`BOOKED`) on same `testDate`/`testTime` return `409 Conflict`.
  - `attemptNumber` auto-increments per learner.

### 2.2 Query & Update Tests
- `GET /api/rto-tests` — `OWNER`, `STAFF`
- `GET /api/rto-tests/upcoming` — `OWNER`, `STAFF`
- `GET /api/rto-tests/failed` — `OWNER`, `STAFF`
- `GET /api/rto-tests/passed` — `OWNER`, `STAFF`
- `GET /api/rto-tests/{id}` — `OWNER`, `STAFF`, assigned `INSTRUCTOR`, owning `LEARNER`
- `GET /api/learners/{learnerId}/rto-tests` — `OWNER`, `STAFF`, assigned `INSTRUCTOR`, owning `LEARNER`
- `PUT /api/rto-tests/{id}` — `OWNER`, `STAFF` (edits disallowed if `COMPLETED` or `CANCELLED`)
- `PATCH /api/rto-tests/{id}/cancel` — `OWNER`, `STAFF`

### 2.3 Record Test Result
- **Endpoint:** `PATCH /api/rto-tests/{id}/result`
- **Roles:** `OWNER`, `STAFF`
- **Request Body:**
```json
{
  "result": "FAILED",
  "recommendedAdditionalLessons": 3,
  "notes": "Needs additional reverse parking practice."
}
```
- **Rules:** Requires test `status == COMPLETED`. Disallowed for `CANCELLED` or uncompleted tests (`400 Bad Request`). Preserves full multi-attempt history.
