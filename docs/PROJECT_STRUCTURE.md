# DriveEaze Project Structure

This document describes the directory layout inside `DriveEaze/` and the intended purpose of each major folder.

## Root Files (`DriveEaze/`)
- `README.md`: Project overview, setup/run guide, and functional specification.
- `.gitignore`: Ignore rules for `.env`, Node/React artifacts, Maven `target/`, IDE metadata, and OS files.
- `.env.example`: Secret-free placeholder environment variables (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, etc.).
- `docker-compose.yml`: Placeholder for containerized local development services.

## `frontend/` (React + Vite Application)
- `frontend/package.json`, `frontend/vite.config.js`, `frontend/index.html`: React + Vite configuration.
- `frontend/src/components/`: Reusable UI building blocks (`common/`, `layout/`, `forms/`, `tables/`, `cards/`, `modals/`).
- `frontend/src/pages/`: Module pages (`auth/`, `dashboard/`, `learners/`, `instructors/`, etc.).
- `frontend/src/services/`: Centralized API client (`api/apiClient.js`, `api/healthApi.js`, `auth/authApi.js`).
- `frontend/src/context/`: `AuthContext.jsx` managing session, login, logout, and refresh restoration.
- `frontend/src/routes/`: `ProtectedRoute.jsx` and `roleRoutes.js`.
- `frontend/src/utils/`: `authStorage.js` token/user storage abstraction.

## `backend/` (Java Spring Boot + Maven)
- `backend/pom.xml`: Spring Boot 3.4 Maven configuration (Web, Data JPA, Security, Validation, Flyway, JJWT, MySQL Driver).
- `backend/src/main/java/com/drivingschool/`: `config/`, `controller/`, `service/`, `repository/`, `entity/`, `dto/`, `mapper/`, `security/`, `exception/`, `scheduler/`, `util/`.
- `backend/src/main/resources/`: `application.properties` and Flyway migrations (`db/migration/V1__create_users_table.sql`).
- `backend/src/test/`: Integration tests (`AuthIntegrationTest.java`).

## `database/`
- `database/schema.sql`, `database/seed.sql`, `database/er-diagram.png`.

## `docs/` & `screenshots/`
- `docs/PROJECT_STRUCTURE.md`, `docs/architecture/PHASE_0.md`, `docs/architecture/PHASE_1.md`, `docs/api/AUTHENTICATION.md`.
- `screenshots/`: Visual captures.
