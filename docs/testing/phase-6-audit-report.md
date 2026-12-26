# Phase 6 — Stabilization, Audit & Release-Readiness Report

> Date: 2026-12-26 | Commit baseline: `0e13843`

## 1. Real Repository Scope (Phases 0–12 Present)
Unlike the initial prompt assumption, the repository already contains **backend implementations for Phases 0–12** (26 controllers, 17 Flyway migrations, 13 integration test suites) and a TypeScript React + Vite frontend (`frontend/`).

## 2. Completed in Phase 6 Batch 1
- **Real DB Health Check (`SEC-7` fixed):** `HealthController` now validates live MySQL connectivity via `DataSource.getConnection().isValid(2)` and returns HTTP `503` (`"status": "DOWN", "database": "DISCONNECTED"`) when MySQL is unavailable.
- **Production Profile:** Added `backend/src/main/resources/application-prod.properties` (`spring.flyway.out-of-order=false`, `ddl-auto=validate`, UTC JDBC timezone, no SQL spam, no stack traces, required env vars).
- **Backend Containerization:** Added multi-stage non-root `backend/Dockerfile` (Temurin JDK 21 build → Temurin JRE 21 runtime + `/api/health` HEALTHCHECK).
- **CI Pipeline:** Added `.github/workflows/ci.yml` running backend `mvn -B test` against a live MySQL 8.0 service container AND frontend `npm ci`, `npm run typecheck`, `npm run build`.
- **Read-Only DB Integrity SQL:** Added `docs/database/phase-6-integrity-checks.sql` (10 zero-row invariant checks + `EXPLAIN` plan check).

## 3. Remaining Prioritized Backlog (By Owner)

| ID | Severity | Finding | Owner |
|---|---|---|---|
| **SEC-1** | **S1** | ~~`httpClient.ts` silently falls back to mock data on HTTP errors; `AuthContext.tsx` can set demo `OWNER` session locally without backend.~~ **FIXED (live mode):** When `VITE_ENABLE_LIVE_API=true`, errors propagate cleanly, initial user is `null`, and `switchRole()` cannot mint demo tokens. | M1 |
| **SEC-2** | **S1** | JWT stored in `localStorage` (`24h` TTL) with no refresh-token rotation or server-side logout revocation. | M1 / M2 / M3 |
| **API-1** | **S2** | `notificationsApi.list()` fixed (`/notifications` → `/notifications/me`). Remaining contract checks: `/auth/forgot-password`, `/auth/reset-password`, `/freeze-requests`, `/progress-shares`, `/logbook`. | M1 / M2 |
| **SEC-3** | **S2** | ~~Account lockout not wired in `AuthService`.~~ **FIXED:** Mapped columns on `User`, enforced in `CustomUserDetails.isAccountNonLocked()`, updated in `AuthService.login()` (`noRollbackFor = BadCredentialsException.class`). | M2 / M3 |
| **SEC-4** | **S2** | No rate limiting on `/api/auth/login` (recommend reverse-proxy / Cloudflare rate limiting). | M2 / DevOps |
| **SEC-5** | **S2** | ~~`GlobalExceptionHandler` returned different message for `DisabledException`.~~ **FIXED:** Unified `"Invalid email or password"` message. | M2 |
| **SEC-6** | **S2** | ~~Missing `iss` claim validation in `JwtService`.~~ **FIXED:** Emits & enforces `requireIssuer(app.jwt.issuer)`. | M2 |
| **DB-4** | **S2** | `V4` uses `ON DELETE CASCADE` on `instructor_availabilities`, `instructor_leaves`, `vehicle_maintenances`. | M3 |
| **TEST-1** | **S2** | No frontend unit/E2E tests yet (Vitest + RTL + Playwright proposed). | M1 / M4 |
| **DB-2** | **S3** | `V202612262430` uses hour `24` in filename (valid numerically in Flyway; do NOT edit merged migration). | M3 (note only) |

## 4. Local Verification Status
- **Backend tests (`mvn test`):** `NOT RUN` locally (`mvn` and `docker` not installed on Satyam's machine — CI workflow `.github/workflows/ci.yml` will execute all 13 suites on GitHub Actions against MySQL 8.0).
- **Frontend build (`npm run typecheck`, `npm run build`):** `NOT RUN` locally (`frontend/node_modules` not installed — run `cd frontend && npm ci && npm run typecheck && npm run build`).
- **Basic secret grep:** No obvious hardcoded secrets found in `backend/src/main/resources/`, `frontend/src/`, or `.env.example`.
