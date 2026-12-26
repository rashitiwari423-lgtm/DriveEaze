# DriveEaze — Phase 7 Deployment Architecture & Runbook

> Date: 2026-12-26 | Baseline commit: `112e5e4`  
> **Safety Note:** No cloud resources, DNS records, or paid plans have been provisioned yet. Execute live provisioning only after Phase 6 CI (`ci.yml`) turns **green**.

---

## 1. Architecture & Domain Topology

```mermaid
flowchart LR
    U[Browser / Mobile] -->|HTTPS| FE["Frontend SPA\napp.&lt;domain&gt;"]
    U -->|HTTPS + Bearer JWT\n(Future HttpOnly Cookie)| API["Spring Boot API (Docker)\napi.&lt;domain&gt;"]
    API -->|Private Network / TLS\napp_user (DML only)| DB[("MySQL 8.4\n(InnoDB, utf8mb4, UTC)")]
    CI["GitHub Actions\n(deploy.yml: tag / manual)"] -->|Controlled Migration\nmigration_user (DDL)| DB
    CI -->|Deploy Image| API
    CI -->|Deploy Static Build| FE
```

- **Same-site domain rule:** Once M2 finishes `HttpOnly + Secure + SameSite=Lax` refresh cookies (`SEC-2`), frontend (`app.<domain>`) and backend (`api.<domain>`) **must share the same root domain** so modern browsers do not block cookies as third-party.
- **Staging first:** Maintain separate `staging` and `production` environments (separate DB, secrets, and origins).

---

## 2. Hosting Summary (Verified `2026-12-26`)

| Tier | Recommended Option | Est. Monthly Cost | Notes |
|---|---|---|---|
| **Cheaper Fallback (Demo / MVP)** | Railway Hobby (`Dockerfile` + `mysql:8.4` volume) + free non-commercial static frontend | **~$8 – $15 / mo** | Never store real production learner data on a sleeping/expiring free tier |
| **India Production Baseline** | Always-on 1 GB container + AWS RDS MySQL 8.4 `db.t4g.micro` (`ap-south-1` Mumbai) + commercial static host | **~$25 – $45 / mo** | Automated backups, PITR, TLS, low India latency |

*(Always confirm final pricing in the provider calculator before provisioning any paid resource.)*

---

## 3. Two-User MySQL 8.4 Security Model (D4)
Run these commands **once** on staging/production as DB admin (replace placeholders; never commit real passwords):

```sql
CREATE DATABASE IF NOT EXISTS driveeaze
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- 1. Migration user (DDL only — used during controlled release step)
CREATE USER 'driveeaze_migrator'@'%' IDENTIFIED BY '<STRONG_MIGRATOR_PASSWORD>' REQUIRE SSL;
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP
  ON driveeaze.* TO 'driveeaze_migrator'@'%';

-- 2. Application user (DML only — no DROP/ALTER!)
CREATE USER 'driveeaze_app'@'%' IDENTIFIED BY '<STRONG_APP_PASSWORD>' REQUIRE SSL;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON driveeaze.* TO 'driveeaze_app'@'%';

FLUSH PRIVILEGES;
```

- **Networking:** Restrict DB ingress to private network or backend egress IP only; require TLS (`sslMode=REQUIRED`).
- **Connection pool:** Keep `DB_POOL_MAX_SIZE` (default `15`) comfortably below DB `max_connections`.

---

## 4. Secret Generation & Rotation (D6)
Generate strong random secrets locally and store them **only** in platform secret stores / GitHub Environments:
```bash
# JWT_SECRET (minimum 32 bytes; 48 random bytes base64-encoded = 64 chars)
openssl rand -base64 48

# DB passwords
openssl rand -base64 24
```
- **Rotation note:** Rotating `JWT_SECRET` invalidates all active access tokens immediately (users must log in again).
- **One-time `OWNER` bootstrap:** Set `BOOTSTRAP_OWNER_EMAIL` & `BOOTSTRAP_OWNER_PASSWORD` on first boot only, log in and change password, then **remove** both env vars from the host.

---

## 5. Backup, Restore Drill & Rollback (D9)
- **Targets (confirm with school owner):** Recommended RPO ≤ 24h (daily automated backups, 7–14 day retention), RTO ≤ 2h.
- **Manual logical backup & scratch-DB restore drill:**
  ```bash
  mysqldump --single-transaction --routines --triggers --set-gtid-purged=OFF \
    -h <DB_HOST> -u driveeaze_migrator -p driveeaze > backup_$(date +%Y%m%d).sql

  # Restore into an ISOLATED scratch DB (never overwrite prod blindly!)
  mysql -h <SCRATCH_HOST> -u <SCRATCH_USER> -p driveeaze_scratch < backup_YYYYMMDD.sql
  ```
- **Failed deploy rollback:** Redeploy previous container image tag (`driveeaze-backend:<prev-sha>`).
- **Failed migration rule:** Migrations are **forward-only**. Never edit an applied Flyway migration — restore from backup or ship a new corrective migration.

---

## 6. Monitoring, Security & Personal Data Checklist (D8, D11)
- [ ] External uptime monitor polling `GET https://api.<domain>/api/health` (alert on non-`200` or latency spike).
- [ ] Alert triggers: downtime, 5xx spikes, DB connection errors, high CPU/RAM/disk, failed CI/deploy, backup failure.
- [ ] **No PII or secrets in logs** (phone, email, address, DOB, tokens, passwords).
- [ ] **MFA enabled** on GitHub, cloud hosting, DB console, and domain registrar accounts.
- [ ] **Frontend headers:** `frontend/vercel.json` sets SPA rewrite, immutable asset caching, `no-cache` on `index.html`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`. Add `Strict-Transport-Security` (HSTS) only **after** HTTPS is verified end-to-end.
- [ ] **Personal data (PII) compliance:** Learners' names, phones, emails, addresses, DOBs, and licence details are stored in MySQL. Have the school owner / legal advisor confirm obligations under applicable law (e.g., India's DPDP Act).

---

## 7. Production Smoke Test Checklist (After Live Deploy)
- [ ] `https://app.<domain>` loads over HTTPS with valid TLS and no console errors.
- [ ] Deep-link browser refresh (e.g., `/login`, `/dashboard`) returns SPA (not `404`).
- [ ] `GET https://api.<domain>/api/health` returns `200 {"status":"UP","service":"DriveEaze Backend","database":"CONNECTED"}`.
- [ ] Login succeeds with `OWNER` / `STAFF` / `INSTRUCTOR`; wrong password returns `401 {"message":"Invalid email or password"}`.
- [ ] CORS preflight allows only exact `CORS_ALLOWED_ORIGINS`.
- [ ] Core flow check: Enquiry → Learner → Enrollment → Schedule → Reschedule → Breakdown → Replace (use clearly labeled test records and clean up only with approval).
- [ ] Backup exists and restore drill completed on scratch DB.
- [ ] Tag release: `git tag -a v1.0.0 -m "DriveEaze v1.0.0 Production Release" && git push origin v1.0.0`.
