# DriveEaze Project Structure

This document describes the initial directory layout inside `DriveEaze/` and the intended purpose of each major folder.

## Root Files (`DriveEaze/`)
- `README.md`: Project title and brief overview.
- `.gitignore`: Ignore rules for `.env`, React/Node, Java/Maven/Spring Boot, Docker/MySQL, IDE, and OS files.
- `.env.example`: Empty placeholder environment variable names for frontend, backend, and MySQL.
- `docker-compose.yml`: Placeholder for containerized local development services.

## `frontend/` (React Application)
Client-side user interface, strictly separated from backend source code.
- `frontend/public/assets/`: Static public files served directly.
- `frontend/src/assets/`: Bundled images, icons, fonts, and styles.
- `frontend/src/components/`: Reusable UI building blocks (`common/`, `layout/`, `forms/`, `tables/`, `cards/`, `modals/`).
- `frontend/src/pages/`: Feature-scoped page modules (`auth/`, `dashboard/`, `learners/`, `enquiries/`, `courses/`, `instructors/`, `vehicles/`, `lessons/`, `progress/`, `licences/`, `payments/`, `reports/`, `fraud/`, `chatbot/`, `logbook/`).
- `frontend/src/services/`: External integration layers (`api/`, `auth/`, `notifications/`).
- `frontend/src/hooks/`: Reusable custom React hooks.
- `frontend/src/context/`: Application-wide React context providers.
- `frontend/src/routes/`: Route definitions and navigation guards.
- `frontend/src/utils/`: Pure frontend helper utilities.
- `frontend/src/App.jsx`: Root React application placeholder.

## `backend/` (Java Spring Boot + Maven)
Server-side REST API organized around the layered `Controller -> Service -> Repository -> Entity/DTO` pattern.
- `backend/pom.xml`: Maven build and dependency configuration placeholder.
- `backend/src/main/java/com/drivingschool/`:
  - `config/`: Spring configuration classes.
  - `controller/`: HTTP REST API endpoints.
  - `service/`: Business logic layer.
  - `repository/`: Data access interfaces.
  - `entity/`: Persistence entity models.
  - `dto/`: Request and response data transfer objects.
  - `mapper/`: Entity-to-DTO mapping helpers.
  - `security/`: Authentication and authorization configuration.
  - `exception/`: Custom exceptions and global error handling.
  - `scheduler/`: Scheduled background tasks and reminders.
  - `util/`: Shared backend helper utilities.
- `backend/src/main/resources/`: Spring configuration (`application.properties`) and database migrations (`db/migration/`).
- `backend/src/test/`: Unit and integration test suite root.

## `database/` (MySQL Scripts & Diagrams)
Standalone database scripts kept separate from Java source code.
- `database/schema.sql`: Core MySQL DDL schema placeholder.
- `database/seed.sql`: Initial development seed script placeholder.
- `database/er-diagram.png`: Entity-relationship diagram placeholder.

## `docs/` (Project Documentation)
Architecture, API specs, database notes, wireframes, and test plans kept separate from implementation code.
- `docs/PROJECT_STRUCTURE.md`: This structure reference.
- `docs/architecture/`: System architecture and phase plans.
- `docs/api/`: REST API contracts and endpoint specifications.
- `docs/database/`: Schema design notes and data dictionary.
- `docs/wireframes/`: UI/UX wireframes and screen flows.
- `docs/testing/`: Test plans, checklists, and QA reports.

## `screenshots/`
Visual captures of UI screens, milestones, and verification screenshots.
