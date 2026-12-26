# Phase 4 REST API Specification — Vehicle Breakdown & Replacement

Base URL: `http://localhost:8080/api`  
Header required: `Authorization: Bearer <jwt_token>`

---

## 1. Report Breakdown

### `POST /api/vehicles/{vehicleId}/breakdown`
Allowed roles: `OWNER`, `STAFF`, or `INSTRUCTOR` assigned to an upcoming lesson on `{vehicleId}` (`403 Forbidden` otherwise).

Request:
```json
{
  "reason": "Engine not starting",
  "severity": "HIGH"
}
```
Response (`201 Created`):
```json
{
  "breakdown": {
    "id": 1,
    "vehicleId": 7,
    "vehicleNumber": "MH12BK0007",
    "reportedByUserId": 12,
    "reportedByName": "Amit",
    "reportedAt": "...",
    "reason": "Engine not starting",
    "severity": "HIGH",
    "status": "OPEN",
    "resolvedAt": null,
    "resolvedByUserId": null
  },
  "vehicleStatus": "BREAKDOWN",
  "affectedLessonsCount": 1,
  "affectedLessons": [
    {
      "lessonId": 105,
      "learnerId": 2,
      "learnerName": "Rahul",
      "lessonDate": "2026-12-28",
      "startTime": "07:00:00",
      "endTime": "07:45:00",
      "instructorId": 1,
      "instructorName": "Amit",
      "vehicleId": 7,
      "vehicleNumber": "MH12BK0007",
      "status": "SCHEDULED"
    }
  ]
}
```

### `GET /api/vehicles/{vehicleId}/breakdowns`
Allowed roles: `OWNER`, `STAFF`, `INSTRUCTOR`. Returns full incident history (`OPEN` and `RESOLVED`).

### `GET /api/vehicles/{vehicleId}/affected-lessons`
Allowed roles: `OWNER`, `STAFF`. Returns upcoming non-cancelled, non-completed lessons using `{vehicleId}`.

### `PATCH /api/vehicles/{vehicleId}/breakdown/{breakdownId}/resolve`
Allowed roles: `OWNER`, `STAFF`. Marks breakdown `RESOLVED`, sets `resolvedAt`, and restores vehicle status to `AVAILABLE` (or `MAINTENANCE`/`INACTIVE` if another unavailability condition exists).

---

## 2. Replacement Candidates & Vehicle Replacement

### `GET /api/lessons/{lessonId}/replacement-vehicles`
Allowed roles: `OWNER`, `STAFF`. Returns active `AVAILABLE` vehicles matching course `VehicleType` with no lesson or maintenance conflict for the full lesson slot.

Response (`200 OK`):
```json
[
  {
    "vehicleId": 4,
    "vehicleNumber": "MH12AB1234",
    "model": "Swift",
    "vehicleType": "CAR"
  }
]
```

### `POST /api/lessons/{lessonId}/replace-vehicle`
Allowed roles: `OWNER`, `STAFF`.

Request:
```json
{
  "replacementVehicleId": 4,
  "reason": "Original vehicle breakdown"
}
```
Response (`200 OK`): Updated `lesson` + immutable `history` (`LessonVehicleChangeResponse`), plus persisted notification & audit log entries.

### `POST /api/lessons/{lessonId}/mark-replacement-unavailable`
Allowed roles: `OWNER`, `STAFF`. Fallback when no compatible replacement vehicle is available; marks lesson `RESCHEDULED`, appends note, records notification & audit log.

```json
{
  "reason": "No compatible vehicle available"
}
```

---

## 3. History, Audit & Notifications

- `GET /api/lessons/{lessonId}/vehicle-history` (`OWNER`, `STAFF`, owning `INSTRUCTOR`, owning `LEARNER`) — Immutable list of `LessonVehicleChange` records.
- `GET /api/lessons/{lessonId}/audit-logs` (`OWNER`, `STAFF`) — Audit trail entries (`VEHICLE_REPLACED`, `REPLACEMENT_UNAVAILABLE`).
- `GET /api/notifications/me` (authenticated) & `GET /api/notifications/lesson/{lessonId}` (`OWNER`, `STAFF`, owning `LEARNER`).
