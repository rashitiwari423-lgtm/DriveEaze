# Phase 2 REST API Specification — Enquiry, Learner, Course & Enrollment

Base URL: `http://localhost:8080/api`  
Header required for all endpoints: `Authorization: Bearer <jwt_token>`

---

## 1. Enquiry Endpoints (`/api/enquiries`)

Allowed roles: `OWNER`, `STAFF` (`403 Forbidden` for `INSTRUCTOR`, `LEARNER`).

### `POST /api/enquiries`
Create a new enquiry (status initializes to `NEW`; duplicate open enquiries with same `phone` + `courseInterested` return `409 Conflict`).

Request:
```json
{
  "name": "Meera Joshi",
  "email": "meera@example.com",
  "phone": "9855556666",
  "courseInterested": "Car Learner",
  "vehicleType": "CAR",
  "preferredTime": "Morning 8-9 AM",
  "pickupRequired": true,
  "source": "WHATSAPP",
  "notes": "Requested callback tomorrow",
  "followUpDate": "2026-12-27"
}
```
Response (`201 Created`):
```json
{
  "id": 1,
  "name": "Meera Joshi",
  "email": "meera@example.com",
  "phone": "9855556666",
  "courseInterested": "Car Learner",
  "vehicleType": "CAR",
  "preferredTime": "Morning 8-9 AM",
  "pickupRequired": true,
  "source": "WHATSAPP",
  "status": "NEW",
  "notes": "Requested callback tomorrow",
  "followUpDate": "2026-12-27",
  "convertedLearnerId": null,
  "createdAt": "...",
  "updatedAt": "..."
}
```

### `GET /api/enquiries`
Optional query param: `?status=NEW|CONTACTED|TRIAL_SCHEDULED|TRIAL_COMPLETED|ENROLLED|LOST`.

### `GET /api/enquiries/{id}`
Returns `200 OK` or `404 Not Found`.

### `PUT /api/enquiries/{id}`
Updates enquiry details (`CreateEnquiryRequest` fields).

### `PATCH /api/enquiries/{id}/status`
Transitions enquiry status (rejects invalid transitions such as modifying `ENROLLED` back to `NEW`/`LOST` or marking `ENROLLED` without conversion).
```json
{ "status": "CONTACTED" }
```

### `POST /api/enquiries/{id}/convert`
Atomically converts an eligible enquiry (`!= ENROLLED`, `!= LOST`) into a Learner (reusing existing matching learner by `existingLearnerId`, `email`, or `name + phone`) + active Enrollment + updates Enquiry status to `ENROLLED`.

Request:
```json
{
  "courseId": 2,
  "pickupLocation": "Kothrud Depot",
  "startDate": "2026-12-28",
  "agreedFee": 7500.00
}
```
Response (`201 Created`):
```json
{
  "enquiry": { "id": 1, "status": "ENROLLED", "convertedLearnerId": 1, "..." : "..." },
  "learner": { "id": 1, "fullName": "Meera Joshi", "..." : "..." },
  "enrollment": {
    "id": 1,
    "learnerId": 1,
    "courseId": 2,
    "totalLessons": 20,
    "completedLessons": 0,
    "remainingLessons": 20,
    "agreedFee": 7500.00,
    "status": "ACTIVE"
  }
}
```

### `DELETE /api/enquiries/{id}`
Returns `204 No Content` (returns `400 Bad Request` if enquiry is already `ENROLLED`).

---

## 2. Learner Endpoints (`/api/learners`)

### `POST /api/learners` (`OWNER`, `STAFF`)
Creates a learner profile (optional `userId` linked to a `LEARNER` user account). Prevents duplicate `email` or `fullName + phone` (`409 Conflict`), while allowing different learners to share a family phone number.

### `GET /api/learners` (`OWNER`, `STAFF`)
Supports optional query params `?search=` (matches name, phone, or email) and `?active=true|false`.

### `GET /api/learners/me` (`LEARNER`)
Returns the currently authenticated learner's own linked profile.

### `GET /api/learners/{id}` (`OWNER`, `STAFF`, or owning `LEARNER`)
A `LEARNER` requesting another learner's ID receives `403 Forbidden`.

### `PUT /api/learners/{id}` (`OWNER`, `STAFF`)
Updates learner details.

### `PATCH /api/learners/{id}/status` (`OWNER`, `STAFF`)
```json
{ "active": false }
```

---

## 3. Course Endpoints (`/api/courses`)

### Read Endpoints (`OWNER`, `STAFF`)
- `GET /api/courses` — All courses
- `GET /api/courses/active` — Active courses only
- `GET /api/courses/{id}` — Single course

### Admin Endpoints (`OWNER` only — `403 Forbidden` for `STAFF`, `INSTRUCTOR`, `LEARNER`)
- `POST /api/courses` — Create configurable course (`price >= 0`, `totalLessons > 0`, `lessonDurationMinutes > 0`)
- `PUT /api/courses/{id}` — Update course
- `PATCH /api/courses/{id}/status` — Activate/deactivate (`{"active": false}`)

---

## 4. Enrollment Endpoints (`/api/enrollments` & `/api/learners/{learnerId}/enrollments`)

### `POST /api/enrollments` (`OWNER`, `STAFF`)
Creates an enrollment (`status = ACTIVE`, `completedLessons = 0`, `remainingLessons = course.totalLessons`, `agreedFee = customAgreedFee ?? course.price`).

Request:
```json
{
  "learnerId": 1,
  "courseId": 2,
  "startDate": "2026-12-28"
}
```
Errors:
- `404 Not Found` — Missing learner or course
- `400 Bad Request` — Inactive learner, inactive course, or invalid date range
- `409 Conflict` — Duplicate `ACTIVE` enrollment for same learner + course

### `GET /api/enrollments` (`OWNER`, `STAFF`)
Lists all enrollments.

### `GET /api/enrollments/me` (`LEARNER`)
Lists the authenticated learner's own enrollments.

### `GET /api/enrollments/{id}` (`OWNER`, `STAFF`, or owning `LEARNER`)
Returns single enrollment (`403 Forbidden` for another learner).

### `GET /api/learners/{learnerId}/enrollments` (`OWNER`, `STAFF`, or owning `LEARNER`)
Lists enrollments for a learner (`403 Forbidden` for another learner).

### `PUT /api/enrollments/{id}` (`OWNER`, `STAFF`)
Updates dates, fee, or non-freeze status (`FROZEN` returns `400 Bad Request` in Phase 2).

### `PATCH /api/enrollments/{id}/cancel` (`OWNER`, `STAFF`)
Transitions an `ACTIVE` enrollment to `CANCELLED`.
