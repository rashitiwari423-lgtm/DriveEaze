# Phase 2 Integration & QA Test Report — Enquiry, Learner, Course & Enrollment

**Author:** Member 4 (Integration, Testing, Configuration, QA & Documentation)  
**Branch:** `member-4/phase-2` (branched from `origin/main` at `7f27b40`)  
**Date:** 2026-12-27  
**Isolated Test Database:** MySQL `driveeaze_test` (`Flyway` migrations `V1` through `V202612270400`, 17 migrations validated)

---

## 1. Repository Stack & Existing Phase 2 Status

| Layer | Technology & Location | Baseline Status (at `7f27b40`) |
|---|---|---|
| Frontend | React `18.3.1`, TypeScript `5.7.2`, Vite `7.3.8`, Tailwind CSS (`frontend/`) | Complete UI pages built (`EnquiriesPage`, `LearnersPage`, `LearnerProfilePage`, `CoursesPage`), but running purely against mock data due to integration defects |
| Backend | Spring Boot `3.4.3`, Java `21` target, Maven, Spring Security + JWT (`jjwt 0.12.6`), Spring Data JPA, Hibernate `validate` (`backend/`) | Complete REST APIs implemented for `/api/enquiries`, `/api/learners`, `/api/courses`, and `/api/enrollments` |
| Database | MySQL (`InnoDB`, `utf8mb4_unicode_ci`) + Flyway (`backend/src/main/resources/db/migration/`) | 16 existing migrations; 4 seeded courses (`CRS-001`–`CRS-004`); `enrollments.active_key` DB-level duplicate guard |
| Auth & Progress | Phase 0 (`GET /api/health`) and Phase 1 (`/api/auth/*`, JWT RBAC) | Implemented and verified; `origin/main` also already contains Phase 3–12 backend/frontend modules |

---

## 2. Phase 2 Integration Work Completed

### Backend / Database Fix
- Added Flyway migration `V202612270400__allow_multiple_enquiries_per_converted_learner.sql` (without editing merged migrations) replacing unique constraint `uk_enquiries_converted_learner` with non-unique index `idx_enquiries_converted_learner`.
  - **Why:** Converting a second enquiry for an existing learner (e.g., enrolling the same learner in `Car Learner` after `Two-Wheeler`) is explicitly required by `docs/api/PHASE_2_API.md` and `Phase2IntegrationTest`, but failed in real committed MySQL transactions with `409 Conflict` / duplicate key violation.

### Frontend ↔ Backend Integration
- **`frontend/vite.config.ts`:** Added `envDir: path.resolve(__dirname, '..')` so Vite loads `VITE_API_BASE_URL` and `VITE_ENABLE_LIVE_API` from the repository root `.env`.
- **`frontend/src/services/api/httpClient.ts`:** Added `isLiveApiEnabled()` and updated `requestWithFallback()` so live API errors (`400`/`401`/`403`/`404`/`409`/`5xx`/network) are propagated to the UI instead of silently swallowed and replaced with mock data.
- **`frontend/src/services/api/phase2Adapters.ts`:** Added bidirectional DTO ↔ UI mappers for Enquiries, Learners, Courses, and Enrollments (enum translations, vehicle type mapping, course lookup, enrollment status/lesson mapping).
- **`frontend/src/services/api/firstGearServices.ts`:** Added missing Phase 2 API methods:
  - `enquiriesApi.listLive`, `createLive`, `updateLive`, `updateStatusLive`, `deleteLive`, `convertLive`
  - `learnersApi.listLive`, `meLive`, `createLive`, `updateLive`, `updateStatusLive`
  - `coursesApi.listLive`, `listActiveLive`, `createLive`, `updateLive`, `updateStatusLive`
  - New `enrollmentsApi` (`listLive`, `listMineLive`, `getByIdLive`, `listByLearnerLive`, `createLive`, `updateLive`, `cancelLive`)
- **`frontend/src/context/AuthContext.tsx`:** In live API mode, stopped auto-authenticating as `DEMO_USERS.OWNER` without a JWT token; added best-effort `authApi.logout()` call on logout. Demo preview remains preserved when `VITE_ENABLE_LIVE_API !== 'true'`.
- **`frontend/src/context/AppDataContext.tsx`:** Added live Phase 2 hydration (`refreshPhase2Data`), `enrollments`, `phase2Loading`, `phase2Error`, and live CRUD helpers (`createEnquiryLive`, `updateEnquiryLive`, `updateEnquiryStatusLive`, `deleteEnquiryLive`, `convertEnquiryLive`, `createLearnerLive`, `updateLearnerLive`, `updateLearnerStatusLive`, `createCourseLive`, `updateCourseLive`, `updateCourseStatusLive`, `createEnrollmentLive`, `cancelEnrollmentLive`) while preserving existing mock mode and all Phase 3–12 context APIs.
- **Phase 2 Pages Wired for Live Persistence & Error Reporting:**
  - `EnquiriesPage.tsx` & `EnquiryDetailModal.tsx` (create, edit, status transition, atomic conversion, refresh, error toasts)
  - `LearnersPage.tsx` (create + auto-enroll in selected course, edit, refresh, error toasts)
  - `LearnerProfilePage.tsx` (fixed bug where invalid learner ID silently fell back to `learners[0]` instead of showing "Learner not found")
  - `CoursesPage.tsx` (restricted Add/Edit buttons to `OWNER` in live mode to match backend RBAC; wired create, update, and active/inactive status toggle)

---

## 3. Automated & Live Tests Executed

### Summary
- **Backend Automated Tests (`AuthIntegrationTest`, `Phase2IntegrationTest`, `Phase2QaIntegrationTest`):** **11/11 PASS** (0 failures, 0 errors)
- **Full System Regression (`FullSystemE2EIntegrationTest`):** **1/1 PASS** (`BUILD SUCCESS` in `6.759s`, 0 failures, 0 errors)
- **Frontend Typecheck & Production Build (`npm run typecheck && npm run build`):** **PASS** (0 errors; built `vite v7.3.8` bundle in `3.54s`)
- **Live HTTP Cross-Origin E2E Script (`localhost:5173` Origin → `localhost:8081/api` + `driveeaze_test`):** **PASS** (all 8 assertion groups passed; test rows cleaned up)
- **Vite Env Injection Verification (`/src/services/api/httpClient.ts`):** **PASS** (`VITE_API_BASE_URL=http://localhost:8081/api`, `VITE_ENABLE_LIVE_API=true`)
- **Interactive Chrome Browser UI Test:** **NOT RUN** (Chrome DevTools remote debugging `DevToolsActivePort` not available on this host)

### APIs Tested

| Module | Endpoint | Scenarios Verified | Result |
|---|---|---|---|
| System / CORS | `GET /api/health`, `OPTIONS /api/enquiries` | `200 UP`, allowed origin `http://localhost:5173`, untrusted origin rejected (`403`) | **PASS** |
| Auth / RBAC | `POST /api/auth/login`, `GET /api/auth/me`, unauthenticated access | Missing/invalid token `401`, wrong password `401`, valid JWT `200`, BCrypt hash verified | **PASS** |
| Enquiry | `POST`, `GET`, `PUT`, `PATCH /status`, `POST /convert`, `DELETE /api/enquiries` | Validation `400`, duplicate open enquiry `409`, lifecycle updates, RBAC `403` for `INSTRUCTOR`/`LEARNER`, atomic rollback on bad course ID, multi-enquiry conversion to same learner (`201`) | **PASS** |
| Learner | `POST`, `GET`, `GET /me`, `GET /{id}`, `PUT`, `PATCH /status /api/learners` | Duplicate email `409`, shared family phone allowed with different name/email, search by phone, `403` cross-learner access, `404` nonexistent ID | **PASS** |
| Course | `GET`, `GET /active`, `POST`, `PUT`, `PATCH /status /api/courses` | Seeded 4 courses verified, `STAFF` write blocked `403`, `OWNER` create/update/deactivate works, inactive course rejects enrollment `400` | **PASS** |
| Enrollment | `POST`, `GET`, `GET /me`, `GET /learners/{id}/enrollments`, `PUT`, `PATCH /cancel /api/enrollments` | `404` invalid IDs, `400` inactive learner/course, `400` end date before start date, `409` duplicate `ACTIVE` enrollment, `400` `FROZEN` rejected in Phase 2, `200` cancel & **re-enrollment succeeds (`201`)** via `active_key` | **PASS** |

---

## 4. Bugs Identified & Fixed

| # | Severity | Bug Discovered | Root Cause | Fix Applied |
|---|---|---|---|---|
| 1 | **High** | Converting a second enquiry for an existing learner fails on real MySQL commits with duplicate key (`409`) | `V202612261715` put a `UNIQUE` index (`uk_enquiries_converted_learner`) on `enquiries.converted_learner_id`, masked in `Phase2IntegrationTest` by `@Transactional` rollback without flush | Added `V202612270400__allow_multiple_enquiries_per_converted_learner.sql` replacing it with non-unique index `idx_enquiries_converted_learner`; verified via committed `Phase2QaIntegrationTest` and live HTTP E2E |
| 2 | **High** | Vite ignored root `.env` (`VITE_API_BASE_URL`, `VITE_ENABLE_LIVE_API`) | Missing `envDir` in `frontend/vite.config.ts` | Set `envDir: path.resolve(__dirname, '..')` |
| 3 | **High** | Live API errors (`400`/`401`/`403`/`404`/`409`/`500`) were silently swallowed in frontend | `requestWithFallback()` caught all exceptions and returned mock data even when `VITE_ENABLE_LIVE_API=true` | Updated `requestWithFallback()` to throw real errors in live mode while keeping mock fallback only for offline mode |
| 4 | **High** | Frontend could land inside authenticated shell without a JWT token in live mode | `AuthContext` initialized `user` to `DEMO_USERS.OWNER` when `localStorage` was empty | In live mode, require real stored token + user; otherwise start unauthenticated (`null`) |
| 5 | **Medium** | `STAFF`/`LEARNER` saw "Add Course" and "Edit" buttons despite backend returning `403` | `CoursesPage.tsx` lacked role gating | Gated Add/Edit buttons to `OWNER` in live mode |
| 6 | **Medium** | Navigating to `/learners/<invalid-id>` displayed the first learner instead of "Learner not found" | `LearnerProfilePage.tsx` used `learners.find(...) ?? learners[0]` | Removed `?? learners[0]` fallback |
| 7 | **Medium** | Phase 2 frontend lacked `enrollmentsApi`, course write methods, enquiry delete, and DTO adapters | `firstGearServices.ts` & `AppDataContext.tsx` only read mock arrays | Added `phase2Adapters.ts`, extended `firstGearServices.ts`, wired live hydration/mutations in `AppDataContext.tsx` and Phase 2 pages |

---

## 5. Pending Issues / Team Handoffs

- **M2 (Backend) — Course read access for `LEARNER`:** `CourseController` currently restricts `GET /api/courses/active` to `OWNER`/`STAFF` (`403` for `LEARNER`), while `AppRouter.tsx` permits `LEARNER` to visit `/courses`. Frontend safely skips live course fetching for `LEARNER`; M2 should decide whether to allow `LEARNER` read access to `/api/courses/active`.
- **M2 (Backend) — `EnquiryService.updateEnquiry`:** Currently does not re-check duplicate open enquiry (`phone` + `courseInterested`) on update, and `NumberSequenceService` is not yet wired into `EnquiryService`/`LearnerService`/`EnrollmentService` (per `memory.md`).
- **M2 (Backend) — `Enquiry` optional fields:** Backend `EnquiryResponse` does not yet store `address`, `pickupArea`, `hasLearnersLicence`, `femaleInstructorPreferred`, `assignedStaff`, or a `followUps` timeline table — frontend adapters supply clean defaults in live mode.
- **M4 (Browser QA):** Run interactive Chrome UI click-through once `chrome://inspect/#remote-debugging` is enabled or via manual local browser verification.
- **Environment Warning:** Local Homebrew MySQL is `9.7.1` (Flyway logs an informational warning recommending MySQL `8.0`/`8.1`), and port `8080` on this host is occupied by Homebrew Tomcat (local `.env` uses `8081` while `.env.example` keeps `8080`).

---

## 6. How to Run & Test Phase 2 Locally

```bash
# 1. Configure root .env (never commit .env)
cp .env.example .env
# Set DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET (min 32 bytes),
# VITE_API_BASE_URL=http://localhost:8080/api, VITE_ENABLE_LIVE_API=true

# 2. Backend automated tests (use isolated test DB in .env)
cd backend
mvn test -Dtest=AuthIntegrationTest,Phase2IntegrationTest,Phase2QaIntegrationTest

# 3. Start backend
mvn spring-boot:run

# 4. Frontend typecheck, build, and dev server
cd ../frontend
npm install
npm run typecheck
npm run build
npm run dev
```

Open `http://localhost:5173/login`, sign in as `OWNER` or `STAFF`, and walk through **Enquiries → Convert to Learner → Learners → Courses**.
