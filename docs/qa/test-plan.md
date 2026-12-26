# DriveEaze — QA Test Plan (Run `QA_20261227_0131`)

- **Commit SHA:** `653c2ff5edee93ef32ba8631526b949def8d94b9`
- **Branch:** `main`
- **Date (UTC):** `2026-12-26T20:01:40Z` (`2026-12-27` IST)
- **Target Stack:** Java 21, Spring Boot 3.4.3, MySQL 8.4 (compose/CI use 8.0), React 18 + Vite + TS, Expo 52 + RN 0.76 + TS
- **Environment Observed:** macOS `27.2.1` (`arm64`, 8 CPU, 16 GB RAM, `Asia/Kolkata`), Node `v26.5.0`, npm `11.17.0`, Homebrew MySQL `26.7.0`. Missing: `mvn`, `docker`, `expo`, `frontend/node_modules`, `mobile/node_modules`.

## 1. Environment Guard & Safety Policy
- Destructive or runtime DB tests are **strictly blocked** unless:
  1. `host ∈ {localhost, 127.0.0.1}`
  2. `database_name` contains `test` (e.g., `driveeaze_test`)
  3. `app.ai.enabled=false` and `app.ai.provider=fake`
  4. MySQL version is `8.0` or `8.4` (NOT Homebrew MySQL `26.7.0`)
- Synthetic data prefix: `QA_20261227_` on `@qa.driveeaze.test` emails and `9999000xxx` phones.
- Product code remains completely untouched during QA execution.

## 2. Stages Covered
- **Stage 0:** Safety preflight, masked config inventory, reproducibility record.
- **Stage 1:** Read-only repository discovery, endpoints, roles, routes, client-backend mismatches.
- **Stage 2:** Build & startup checks + JSON/workflow config validation.
- **Stage 3:** Existing automated suites (15 backend Java test classes; 0 web; 0 mobile).
- **Stage 4:** API contract & auth/authz static matrix + mismatch detection.
- **Stage 5:** Flyway migration & schema static audit (runtime DB checks blocked).
- **Stage 6–8:** Workflows, Web/Mobile, AI/Integrations (runtime blocked; static verified).
- **Stage 9:** Defensive static security scan.
- **Stage 10:** Performance (not executed — live test stack required).

## 3. Flaky Test Policy
Any failing runtime test is re-run 3 times and recorded as `FAIL` (consistent), `FLAKY` (intermittent), or `PASS-on-retry`.
