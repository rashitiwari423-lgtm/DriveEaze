# Mobile API Reuse & Backend Gap Requests (Phase 11.0)

> Contracts for **M2 (backend APIs/security)** and **M3 (database)**. Mobile never silently modifies backend code.

## 1. Existing Endpoints Ready to Reuse
| Mobile Flow | Endpoint | Roles | Notes |
|---|---|---|---|
| Health Check | `GET /api/health` | Public | Returns live DB connectivity (`503` when down) |
| Login | `POST /api/auth/login` | Public | Needs optional `clientType: "mobile"` extension (see below) |
| Current Profile | `GET /api/auth/me` | Authenticated | Returns safe user DTO (no password hash) |
| Instructor Lessons | `GET /api/instructors/{id}/lessons` | `OWNER`, `STAFF`, own `INSTRUCTOR` | Slim learner view (no phone/email/DOB) |
| Lesson Progress | `POST /api/lessons/{lessonId}/progress` | `OWNER`, `STAFF`, `INSTRUCTOR` | Attendance, rating, skills |
| Availability / Leave | `GET/POST /api/instructors/{id}/availability`, `/leave` | `OWNER`, `STAFF`, own `INSTRUCTOR` | Soft-deactivated, overlap-checked |
| Booking & Conflicts | `GET /api/availability`, `POST /api/lessons`, `PATCH .../reschedule`, `PATCH .../cancel` | `OWNER`, `STAFF`, own `LEARNER` | Fixed lock order `Learner -> Instructor -> Vehicle` |
| Admin Lite | `GET /api/dashboard/today-lessons`, `/api/enquiries`, `/api/learners` | `OWNER`, `STAFF` | Read-focused operational view |
| Breakdown Recovery | `POST /api/vehicles/{id}/breakdown`, `GET /api/lessons/{id}/replacement-vehicles`, `POST .../replace-vehicle` | `OWNER`, `STAFF`, restricted `INSTRUCTOR` | Phase 4 hardened |
| Notifications Inbox | `GET /api/notifications/me` | Authenticated | Own in-app notifications |

## 2. Written Requests to M2 / M3 (Missing Today)
1. **Mobile Auth + Device Sessions (`D2` — Priority S1):**
   - `POST /api/auth/login` accepts optional `clientType: "mobile"` + `deviceId`, `platform`, `appVersion`; returns short-lived `accessToken` and rotating `refreshToken` in body (mobile only).
   - `POST /api/auth/refresh` rotates refresh token (`SHA-256` hashed in `refresh_tokens`), revokes family on reuse.
   - `POST /api/auth/logout` revokes the current device session.
2. **App Min-Version Gate (`D6` — Priority S2):**
   - `GET /api/app-version?platform=android|ios` → `{ minSupportedVersion, latestVersion, storeUrl }`.
   - Enables soft-update prompt and hard force-update screen when old app versions cannot talk to new APIs.
3. **Push Device Tokens (`D7` — Priority S2):**
   - New table `device_push_tokens` (`tenant_id`, `user_id`, `device_session_id`, `platform`, `token` UNIQUE, `enabled`, `last_seen_at`, `revoked_at`).
   - `POST /api/devices/push-token` (register/update after login & OS permission), `DELETE /api/devices/push-token` (revoke on logout).
4. **Forgot / Reset Password (`D4` — `BLOCKED`):**
   - Requires approved email provider and hashed, single-use expiring tokens. Until then, staff resets passwords via admin flow.
