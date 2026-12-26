# DriveEaze Database Setup Guide

## Requirements
- **Java 21** (e.g., Eclipse Temurin 21)
- **Maven** 3.9+
- **Docker Desktop** (recommended for MySQL `8.0`) *or* native **MySQL 8.0**

> **macOS note:** If multiple JDKs are installed, set `JAVA_HOME` explicitly:
> ```bash
> export JAVA_HOME=/Users/satyamkumar/Library/Java/JavaVirtualMachines/temurin-21.0.12.1/Contents/Home
> java -version
> ```

---

## Option A — Local MySQL 8.0 via Docker Compose (Recommended)
1. Copy env template and set strong local passwords (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
   Ensure `.env` contains `DB_USERNAME`, `DB_PASSWORD`, and `MYSQL_ROOT_PASSWORD` (plus `JWT_SECRET`, minimum 32 bytes).
2. Start MySQL:
   ```bash
   docker compose up -d mysql
   ```
3. Useful commands:
   ```bash
   docker compose ps
   docker compose logs -f mysql
   docker compose exec mysql mysql -u root -p
   docker compose stop mysql
   ```
4. **Reset local DB (DESTRUCTIVE WARNING):**
   > Removing the named volume **DELETES ALL local database data permanently**.
   ```bash
   docker compose down -v
   docker compose up -d mysql
   ```

---

## Option B — Native MySQL 8.0 (No Docker)
Connect as root and create a **least-privilege** application user (do NOT run the app as `root`):
```sql
CREATE DATABASE IF NOT EXISTS driveeaze
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'driveeaze_app'@'localhost' IDENTIFIED BY '<strong_local_password>';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP
  ON driveeaze.* TO 'driveeaze_app'@'localhost';
FLUSH PRIVILEGES;
```

---

## Running Backend & Verifying Flyway
> Remember: a Docker Compose `.env` file is **NOT** automatically loaded by OS-level tools. Export env vars in your shell/IDE run config (`application.properties` also imports optional `.env[.properties]`).

```bash
cd backend
mvn spring-boot:run
```
Verify applied migrations:
```sql
SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank;
SHOW TABLES;
```
Verify health endpoint:
```bash
curl http://localhost:8080/api/health
```

---

## Common Errors & Troubleshooting
- **`FlywayException: Validate failed: Detected applied migration not resolved locally / checksum mismatch`:** Someone edited a migration after it ran locally. On a **local dev DB only**, recreate the DB or run `flyway repair`. Never edit merged migrations.
- **`JWT_SECRET environment variable must be configured with at least 32 bytes`:** Set `JWT_SECRET` in `.env` or shell environment.
- **`Access denied for user`:** Check `DB_USERNAME`/`DB_PASSWORD` match the MySQL user created in Option A/B.
- **Wrong Java version error:** Verify `java -version` prints `21.x`.
