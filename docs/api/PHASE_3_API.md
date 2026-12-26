# Phase 3 REST API Specification — Instructors, Vehicles & Lesson Scheduling

Base URL: `http://localhost:8080/api`  
Header required: `Authorization: Bearer <jwt_token>`

---

## 1. Instructor APIs (`/api/instructors`)

- `POST /api/instructors` (`OWNER`, `STAFF`) — Create instructor with `skills` (`CAR`, `TWO_WHEELER`)
- `GET /api/instructors` (`OWNER`, `STAFF`) — List all instructors
- `GET /api/instructors/{id}` (`OWNER`, `STAFF`, or owning `INSTRUCTOR`)
- `PUT /api/instructors/{id}` (`OWNER`, `STAFF`)
- `PATCH /api/instructors/{id}/status` (`OWNER`, `STAFF`) — `{"status": "ACTIVE" | "INACTIVE"}`
- `GET /api/instructors/{id}/availability` (`OWNER`, `STAFF`, or owning `INSTRUCTOR`)
- `POST /api/instructors/{id}/availability` (`OWNER`, `STAFF`)
- `PUT /api/instructors/{id}/availability/{availabilityId}` (`OWNER`, `STAFF`)
- `DELETE /api/instructors/{id}/availability/{availabilityId}` (`OWNER`, `STAFF`)
- `GET /api/instructors/{id}/leave` (`OWNER`, `STAFF`, or owning `INSTRUCTOR`)
- `POST /api/instructors/{id}/leave` (`OWNER`, `STAFF`)
- `DELETE /api/instructors/{id}/leave/{leaveId}` (`OWNER`, `STAFF`)
- `GET /api/instructors/{instructorId}/lessons` (`OWNER`, `STAFF`, or owning `INSTRUCTOR`)

Create Instructor Example:
```json
{
  "employeeCode": "INST-010",
  "fullName": "Amit Deshmukh",
  "phone": "9811001001",
  "experienceYears": 6,
  "preferredShift": "MORNING",
  "skills": ["CAR", "TWO_WHEELER"]
}
```

---

## 2. Vehicle APIs (`/api/vehicles`)

Allowed roles: `OWNER`, `STAFF` (`403 Forbidden` for `INSTRUCTOR`, `LEARNER`).

- `POST /api/vehicles` — Register vehicle (`vehicleType`: `CAR` | `SCOOTER`)
- `GET /api/vehicles` — List vehicles
- `GET /api/vehicles/{id}` — Vehicle details
- `PUT /api/vehicles/{id}` — Update vehicle
- `PATCH /api/vehicles/{id}/status` — `{"status": "AVAILABLE" | "BOOKED" | "MAINTENANCE" | "BREAKDOWN" | "INACTIVE"}`
- `GET /api/vehicles/{id}/availability?date=YYYY-MM-DD` — Returns `bookable`, blocking maintenance periods, and booked time windows
- `POST /api/vehicles/{id}/maintenance` — Schedule maintenance window (`startDateTime`, `endDateTime`, `reason`)
- `GET /api/vehicles/{id}/maintenance` — List maintenance windows
- `GET /api/vehicles/{vehicleId}/lessons` — List lessons assigned to vehicle

---

## 3. Available Slots API (`/api/availability`)

Allowed roles: `OWNER`, `STAFF`, `LEARNER`.

- `GET /api/availability?date=2026-12-29&courseId=2`

Response (`200 OK`):
```json
[
  {
    "startTime": "07:00:00",
    "endTime": "07:45:00",
    "instructorId": 1,
    "instructorName": "Amit Deshmukh",
    "vehicleId": 1,
    "vehicleNumber": "MH12AB1234"
  }
]
```

---

## 4. Lesson APIs (`/api/lessons` & resource-scoped `/lessons`)

- `POST /api/lessons` (`OWNER`, `STAFF`, or owning `LEARNER`) — Schedule lesson (defaults `endTime` from `course.lessonDurationMinutes` when omitted)
- `GET /api/lessons?date=YYYY-MM-DD&status=SCHEDULED` (`OWNER`, `STAFF`)
- `GET /api/lessons/{id}` (`OWNER`, `STAFF`, owning `INSTRUCTOR`, owning `LEARNER`)
- `PUT /api/lessons/{id}` (`OWNER`, `STAFF`, owning `LEARNER`) — Update pickup/notes
- `PATCH /api/lessons/{id}/reschedule` (`OWNER`, `STAFF`, owning `LEARNER`) — Re-runs all eligibility, leave, maintenance, school-hours, and overlap validations atomically
- `PATCH /api/lessons/{id}/cancel` (`OWNER`, `STAFF`, owning `LEARNER`) — Marks `CANCELLED`, releasing instructor & vehicle slots
- `GET /api/learners/{learnerId}/lessons` (`OWNER`, `STAFF`, owning `LEARNER`)

Schedule Lesson Request:
```json
{
  "enrollmentId": 1,
  "instructorId": 1,
  "vehicleId": 1,
  "lessonDate": "2026-12-29",
  "startTime": "09:00",
  "pickupRequired": true,
  "pickupLocation": "FC Road Gate"
}
```

Conflict Response (`409 Conflict`):
```json
{
  "status": 409,
  "error": "Conflict",
  "message": "Instructor is already booked for this time slot.",
  "path": "/api/lessons",
  "timestamp": "..."
}
```
