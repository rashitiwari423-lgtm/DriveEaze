# DriveEaze Mobile Architecture (Phase 11)

> **Status:** Phase 11.0 (contracts) + Phase 11.1 (minimal Expo TS skeleton). Zero paid accounts or store submissions yet.

## Decisions Locked
- **D1 — Shared Multi-Tenant App:** One Expo managed app (`Android` + `iOS`) serving all schools with runtime branding loaded after login, organized into role-based Expo Router groups:
  - `(auth)/` — login
  - `(instructor)/` — schedule, lesson details, outcome/progress, notifications, profile
  - `(admin)/` — today's operations, enquiries, learners, vehicle breakdown/recovery
  - `(learner)/` — dashboard, bookings, digital logbook, profile *(built 3rd)*
- **D2 — Auth Security:** Access token **in memory only**; rotating refresh token stored **ONLY in `expo-secure-store`** (iOS Keychain / Android Keystore). Single-flight Axios refresh interceptor (`401` → refresh once, queue concurrent calls; `403` → permission error without logout; network error → offline banner).
- **D3 — Build Order:** Instructor → Admin Lite → Learner.
- **D7 — Push Notifications:** **Expo Push Service** ($0 free tier, unified APNs + FCM). Zero PII in push payloads.
- **D8 — Offline Mode:** Read-only cache with "last updated" timestamp and offline banner. No silent offline writes for bookings, attendance, or payments.

## High-Level Interaction Diagram

```mermaid
flowchart LR
    APP["DriveEaze Mobile\n(Expo + React Native + TS)"] -->|HTTPS + Bearer Access Token| API["Spring Boot REST API\n(Single Source of Truth)"]
    APP -.->|Refresh Token Only| KS["iOS Keychain / Android Keystore\n(expo-secure-store)"]
    API -->|JWT Auth + Tenant/Role Checks| DB[("MySQL 8.4\n(InnoDB, utf8mb4, UTC)")]
    API -->|Generic No-PII Payload| PUSH["Expo Push Service\n(FCM / APNs)"]
```

## Rules
- All business logic, conflict prevention, validation, and tenant isolation remain strictly in **Spring Boot**.
- Never store secrets in `EXPO_PUBLIC_*` environment variables (they are readable inside the built app bundle).
- No mock/fake data in production code paths.
