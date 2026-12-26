# DriveEaze — Phase 8 API Documentation

## Module 8: Secure Progress Sharing

Base URL: `http://localhost:8080/api`

---

## 1. Authenticated Link Management APIs
*(Requires Bearer JWT; Roles: `OWNER`, `STAFF`, or owning `LEARNER`. Instructors denied.)*

### 1.1 Generate Progress Share Link
- **Endpoint:** `POST /api/learners/{learnerId}/progress-share`
- **Optional Request Body:** `{ "expiryDays": 7 }` or `{ "expiresAt": "2027-01-10T12:00:00Z" }` (defaults to `app.progress-share.default-expiry-days = 30`)
- **Behavior:** Revokes any prior active link for the learner so only one active link exists at a time.
- **Response (`201 Created`):**
```json
{
  "message": "Progress sharing link created",
  "id": 1,
  "token": "7c9d...",
  "shareUrl": "/shared/progress/7c9d...",
  "active": true,
  "expiresAt": "2027-01-25T12:00:00Z",
  "createdAt": "2026-12-26T12:00:00Z",
  "revokedAt": null,
  "viewCount": 0
}
```

### 1.2 Get Current Share Link
- **Endpoint:** `GET /api/learners/{learnerId}/progress-share`
- **Response (`200 OK`):** Returns status (`active`), `createdAt`, `expiresAt`, `viewCount`, and `shareUrl` when active (`null` if revoked/expired).

### 1.3 Regenerate Share Link
- **Endpoint:** `POST /api/learners/{learnerId}/progress-share/regenerate`
- **Response (`200 OK`):** Revokes all existing active links and issues a new secure token.

### 1.4 Revoke Share Link
- **Endpoint:** `PATCH /api/progress-share/{id}/revoke`
- **Response (`200 OK`):** `{ "message": "Progress sharing link revoked" }`

---

## 2. Public Progress Viewer API *(No Login Required)*

### 2.1 View Shared Progress
- **Endpoint:** `GET /api/shared/progress/{token}` (`permitAll()`)
- **Response (`200 OK`):** Safe learning projection only:
```json
{
  "learnerName": "Asha Patil",
  "courseName": "Car Learner",
  "totalLessons": 20,
  "completedLessons": 12,
  "remainingLessons": 8,
  "completionPercentage": 60.0,
  "skills": [],
  "recentFeedback": [],
  "practiceTests": []
}
```
- **Unavailable / Expired / Revoked Links:**
  - Unknown token -> `404 Not Found` (`{ "message": "This progress link is no longer available." }`)
  - Revoked or expired token -> `410 Gone` (`{ "message": "This progress link is no longer available." }`)
- **Excluded Data:** Never exposes phone, email, home address, emergency contact, licence numbers, payments, passwords, or internal IDs.
