# Phase 0: Foundation Setup & Connectivity

## Objective
Establish a minimal, runnable full-stack foundation for **DriveEaze** with verified local connectivity across the React frontend, Spring Boot backend, and MySQL database—before implementing any domain or authentication features.

## Tech Stack
- **Frontend**: React, Vite, JavaScript
- **Backend**: Java 21, Spring Boot, Maven
- **Database**: MySQL (`driveeaze` schema)

## Frontend Structure (`frontend/`)
- `frontend/package.json`, `frontend/vite.config.js`, `frontend/index.html`
- `frontend/src/main.jsx`, `frontend/src/App.jsx`, `frontend/src/services/api/apiClient.js`, `frontend/src/services/api/healthApi.js`

## Backend Structure (`backend/`)
- `DriveEazeApplication.java`, `config/CorsConfig.java`, `config/DatabaseConnectionCheck.java`, `controller/HealthController.java`, `exception/GlobalExceptionHandler.java`

## How to Run
1. Configure `.env` from `.env.example` and ensure MySQL `driveeaze` schema exists.
2. Backend: `cd backend && mvn spring-boot:run`
3. Frontend: `cd frontend && npm install && npm run dev`
