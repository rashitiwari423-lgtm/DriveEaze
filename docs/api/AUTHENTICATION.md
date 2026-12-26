# Authentication & Role Authorization API (Phase 1)

Base URL: `http://localhost:8080/api`

All protected endpoints require the HTTP header:

```text
Authorization: Bearer <jwt_token>
```

---

## Roles

- `OWNER` — Full platform access, including `/api/admin/**` and creating users of any role.
- `STAFF` — Operational access (`/api/staff/**`); can create `INSTRUCTOR` and `LEARNER` users via `/api/auth/register`.
- `INSTRUCTOR` — Instructor-specific endpoints (`/api/instructor/**`).
- `LEARNER` — Learner-specific endpoints (`/api/learner/**`).

---

## Endpoints

### 1. Health Check (Public)

- **Method & Path:** `GET /api/health`
- **Access:** Public
- **Response (`200 OK`):**
  ```json
  {
    "status": "UP",
    "service": "DriveEaze Backend"
  }
  ```

---

### 2. Login (Public)

- **Method & Path:** `POST /api/auth/login`
- **Access:** Public
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "password"
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "token": "<jwt_token>",
    "user": {
      "id": 1,
      "name": "Test User",
      "email": "user@example.com",
      "phone": null,
      "role": "LEARNER",
      "active": true
    }
  }
  ```
- **Failure Responses:**
  - `400 Bad Request` — Missing/malformed email or blank password
  - `401 Unauthorized` — `{"message": "Invalid email or password"}` (does not disclose whether the email exists)

---

### 3. Create / Register User (`OWNER` or `STAFF`)

- **Method & Path:** `POST /api/auth/register`
- **Access:** Authenticated `OWNER` (any role) or `STAFF` (`INSTRUCTOR` / `LEARNER` only)
- **Request Body:**
  ```json
  {
    "fullName": "Asha Nair",
    "email": "asha@driveeaze.local",
    "phone": "9876543210",
    "password": "Password123!",
    "role": "LEARNER"
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "id": 2,
    "name": "Asha Nair",
    "email": "asha@driveeaze.local",
    "phone": "9876543210",
    "role": "LEARNER",
    "active": true
  }
  ```
- **Failure Responses:**
  - `400 Bad Request` — Validation failure
  - `401 Unauthorized` — Missing or invalid token
  - `403 Forbidden` — Caller lacks `OWNER`/`STAFF` role, or `STAFF` attempts to create `OWNER`/`STAFF`
  - `409 Conflict` — Duplicate email address

---

### 4. Current User Profile

- **Method & Path:** `GET /api/auth/me`
- **Access:** Any authenticated user
- **Response (`200 OK`):**
  ```json
  {
    "id": 2,
    "name": "Asha Nair",
    "email": "asha@driveeaze.local",
    "phone": "9876543210",
    "role": "LEARNER",
    "active": true
  }
  ```

---

### 5. Logout (Stateless JWT)

- **Method & Path:** `POST /api/auth/logout`
- **Access:** Any authenticated user
- **Behavior:** DriveEaze Phase 1 uses stateless JWT authentication with no server-side session store. Calling `/api/auth/logout` confirms logout cleanly, while the React client discards the stored token and clears auth state immediately. Token revocation/blocklist can be introduced in later phases if required.
- **Response (`200 OK`):**
  ```json
  {
    "message": "Logged out successfully. Client token cleared."
  }
  ```

---

### 6. Role Verification Endpoints (Phase 1 Guards)

- `GET /api/admin/status` — `OWNER` only (`403 Forbidden` for `STAFF`, `INSTRUCTOR`, `LEARNER`)
- `GET /api/staff/status` — `OWNER`, `STAFF`
- `GET /api/instructor/status` — `OWNER`, `INSTRUCTOR`
- `GET /api/learner/status` — `OWNER`, `LEARNER`

---

## Authentication Flow

1. Client submits credentials to `POST /api/auth/login`.
2. Backend authenticates via `DaoAuthenticationProvider` + `BCryptPasswordEncoder` and signs an HMAC-SHA256 JWT (`JWT_SECRET`).
3. Client stores the token via `authStorage.js` and sends `Authorization: Bearer <token>` on subsequent requests.
4. `JwtAuthenticationFilter` validates signature, expiry, and `active` flag, populating `SecurityContextHolder` per request.
5. `SecurityConfig` and `@PreAuthorize` enforce endpoint/method authorization (`401` when unauthenticated, `403` when unauthorized).
