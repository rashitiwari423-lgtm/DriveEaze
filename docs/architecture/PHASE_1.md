# Phase 1: Authentication & Role Management

## Goal
Deliver a real end-to-end authentication and role-based authorization layer for **DriveEaze** supporting `OWNER`, `STAFF`, `INSTRUCTOR`, and `LEARNER`, persisted in MySQL with stateless JWT security and protected React routes.

## Database Design
- **Migration:** `backend/src/main/resources/db/migration/V1__create_users_table.sql` (mirrored in `database/schema.sql`).
- **Table:** `users`
  - `id` (`BIGINT AUTO_INCREMENT PRIMARY KEY`)
  - `full_name` (`VARCHAR(120) NOT NULL`)
  - `email` (`VARCHAR(150) NOT NULL UNIQUE`)
  - `phone` (`VARCHAR(20) NULL`)
  - `password_hash` (`VARCHAR(255) NOT NULL` — BCrypt hash only)
  - `role` (`VARCHAR(20) NOT NULL` — `CHECK` constrained to `OWNER`, `STAFF`, `INSTRUCTOR`, `LEARNER`)
  - `active` (`BIT(1) NOT NULL DEFAULT b'1'`)
  - `created_at`, `updated_at` (`TIMESTAMP`)
- Hibernate uses `spring.jpa.hibernate.ddl-auto=validate` while Flyway manages migrations.

## Backend JWT & Security Flow
- **Password Security:** `BCryptPasswordEncoder` hashes every password before persistence (`AuthService`, `BootstrapOwnerRunner`). Passwords and hashes are never logged or included in `UserSummaryResponse`.
- **Token Signing:** `JwtService` (`jjwt` 0.12.6) signs tokens with `JWT_SECRET` from environment variables (minimum 32 bytes enforced on startup).
- **Request Filter:** `JwtAuthenticationFilter` parses `Authorization: Bearer <token>`, loads `CustomUserDetailsService`, verifies signature/expiration/active status, and sets `SecurityContextHolder`.
- **Error Handling:** `RestAuthenticationEntryPoint` returns `401 Unauthorized` JSON; `RestAccessDeniedHandler` returns `403 Forbidden` JSON; `GlobalExceptionHandler` handles validation (`400`), duplicate email (`409`), bad credentials (`401`, generic message), and unexpected errors (`500`).

## Role-Based Authorization
- Enforced at both HTTP path level (`SecurityConfig`) and method level (`@PreAuthorize`):
  - `/api/admin/**` → `OWNER`
  - `/api/staff/**` → `OWNER`, `STAFF`
  - `/api/instructor/**` → `OWNER`, `INSTRUCTOR`
  - `/api/learner/**` → `OWNER`, `LEARNER`
  - `/api/auth/register` → `OWNER` (any role) or `STAFF` (`INSTRUCTOR`/`LEARNER` only)

## Frontend Auth State & Protected Routes
- **Central API Client:** `frontend/src/services/api/apiClient.js` injects `Authorization: Bearer <token>`, normalizes errors via `ApiError`, and triggers session cleanup on `401` responses.
- **Token Storage:** `frontend/src/utils/authStorage.js` isolates client storage (`localStorage`) so a later switch to HTTP-only cookies only requires updating this utility and `apiClient.js`.
- **Auth Context:** `frontend/src/context/AuthContext.jsx` manages `user`, `token`, `isAuthenticated`, `isLoading`, `login()`, `logout()`, and browser-refresh restoration via `GET /api/auth/me`.
- **Protected Routes & Redirection:** `frontend/src/routes/ProtectedRoute.jsx` + `roleRoutes.js` route unauthenticated visitors to `/login`, unauthorized roles to `403 — Access Denied` (`AccessDeniedPage.jsx`), and authenticated users to `/owner`, `/staff`, `/instructor`, or `/learner` placeholder areas.

## Testing Performed
- Spring Boot `@SpringBootTest` + `MockMvc` (`AuthIntegrationTest`): verified BCrypt hashing, `OWNER`/`STAFF`/`INSTRUCTOR`/`LEARNER` registration & login, duplicate email rejection (`409`), `STAFF` privilege escalation rejection (`403`), invalid login (`401`), missing/invalid JWT (`401`), role access boundaries (`403`), `/api/auth/me`, and `/api/health`.
- Live runtime verification against running MySQL `driveeaze`, Spring Boot (`:8080`), and Vite (`:5173`): tested user creation, login for all 4 roles, `/api/auth/me`, `/api/admin/status`, `/api/auth/logout`, and MySQL persistence.
