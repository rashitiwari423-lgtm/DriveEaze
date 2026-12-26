# DriveEaze — Phase 5 API Documentation

## Module 5: Lesson Progress + Skill Tracking + Practice Tests + Digital Learner Logbook

Base URL: `http://localhost:8080/api`  
Authentication: Bearer JWT (`Authorization: Bearer <token>`)

---

## 1. Lesson Progress APIs

### 1.1 Record Lesson Progress
- **Endpoint:** `POST /api/lessons/{lessonId}/progress`
- **Roles:** `OWNER`, `STAFF`, `INSTRUCTOR` (assigned to the lesson)
- **Request Body:**
```json
{
  "performanceRating": 4,
  "attendanceStatus": "PRESENT",
  "practicedTopics": ["Clutch Control", "Gear Shifting", "Turning"],
  "improvementAreas": ["Smooth clutch release in 2nd gear"],
  "instructorComment": "Good road awareness today. Practice slower turns."
}
```
- **Rules:**
  - `performanceRating` must be between `1` and `5`.
  - `attendanceStatus` must be `PRESENT`, `ABSENT`, or `LATE`.
  - Cannot record progress for a `CANCELLED` lesson (`400 Bad Request`).
  - Only one progress record per lesson; duplicate `POST` returns `409 Conflict`.
  - If `PRESENT` or `LATE`: lesson transitions to `COMPLETED`, `enrollment.completedLessons` increments (capped at `totalLessons`), `enrollment.remainingLessons` decrements cleanly, and matched catalog skills in `practicedTopics` update automatically.
  - If `ABSENT`: lesson is NOT marked completed and enrollment counters do NOT increment.
- **Response (`201 Created`):**
```json
{
  "id": 1,
  "lessonId": 12,
  "learnerId": 3,
  "learnerName": "Rahul Verma",
  "instructorId": 1,
  "instructorName": "Amit Deshmukh",
  "lessonDate": "2026-12-28",
  "startTime": "07:00:00",
  "endTime": "07:45:00",
  "performanceRating": 4,
  "attendanceStatus": "PRESENT",
  "practicedTopics": ["Clutch Control", "Gear Shifting", "Turning"],
  "improvementAreas": ["Smooth clutch release in 2nd gear"],
  "instructorComment": "Good road awareness today. Practice slower turns.",
  "createdAt": "2026-12-28T07:50:00Z",
  "updatedAt": "2026-12-28T07:50:00Z"
}
```

### 1.2 Update Lesson Progress
- **Endpoint:** `PUT /api/lessons/{lessonId}/progress`
- **Roles:** `OWNER`, `STAFF`, `INSTRUCTOR` (assigned to the lesson)
- **Request Body:** Same schema as `POST /api/lessons/{lessonId}/progress`.
- **Response (`200 OK`):** Updated `LessonProgressResponse`. Safely reconciles lesson status and enrollment counters if `attendanceStatus` changes between attended and `ABSENT`.

### 1.3 View Lesson Progress
- **Endpoint:** `GET /api/lessons/{lessonId}/progress`
- **Roles:** `OWNER`, `STAFF`, `INSTRUCTOR` (assigned), `LEARNER` (owning lesson)
- **Response (`200 OK`):** `LessonProgressResponse`.

---

## 2. Skill Catalog & Learner Skill Tracking APIs

### 2.1 List Active Skill Catalog
- **Endpoint:** `GET /api/skills?vehicleType=CAR` (`vehicleType` optional: `CAR` or `TWO_WHEELER`)
- **Roles:** Any authenticated user
- **Response (`200 OK`):** Array of `{ id, name, vehicleType, description, active }`.
  - Seeded defaults: 11 `CAR` skills, 8 `TWO_WHEELER` skills.

### 2.2 View Learner Skills
- **Endpoint:** `GET /api/learners/{learnerId}/skills`
- **Roles:** `OWNER`, `STAFF`, `INSTRUCTOR` (assigned), `LEARNER` (self only)
- **Response (`200 OK`):** Merged list of relevant skills for the learner's active/latest course (`NOT_STARTED` / score `0` for unstarted skills).

### 2.3 View Single Learner Skill
- **Endpoint:** `GET /api/learners/{learnerId}/skills/{skillId}`
- **Roles:** `OWNER`, `STAFF`, `INSTRUCTOR` (assigned), `LEARNER` (self only)
- **Response (`200 OK`):** `{ id, learnerId, skillId, skillName, vehicleType, status, score, instructorComment, lastUpdatedAt }`.

### 2.4 Update Learner Skill
- **Endpoint:** `PATCH /api/learners/{learnerId}/skills/{skillId}`
- **Roles:** `OWNER`, `STAFF`, `INSTRUCTOR` (assigned to learner)
- **Request Body:**
```json
{
  "score": 82,
  "instructorComment": "Parking alignment improved well"
}
```
- **Score-to-Status Mapping:**
  - `0` -> `NOT_STARTED`
  - `1–39` -> `LEARNING`
  - `40–74` -> `IMPROVING`
  - `75–100` -> `CONFIDENT`
- **Response (`200 OK`):** Updated `LearnerSkillProgressResponse`.

---

## 3. Practice Test APIs

### 3.1 Record Practice Test Result
- **Endpoint:** `POST /api/learners/{learnerId}/practice-tests`
- **Roles:** `OWNER`, `STAFF`, `LEARNER` (self only)
- **Request Body:**
```json
{
  "testType": "ROAD_SIGNS",
  "totalQuestions": 20,
  "correctAnswers": 17
}
```
- **Rules:**
  - `testType`: `ROAD_SIGNS`, `TRAFFIC_RULES`, `GENERAL_THEORY`.
  - `totalQuestions > 0`, `0 <= correctAnswers <= totalQuestions`.
  - Backend computes `score` (`(correctAnswers / totalQuestions) * 100`, rounded to 2 decimals) and `passed` (`score >= 60.0` configurable via `app.practice-test.passing-percentage`).
- **Response (`201 Created`):** `{ id, learnerId, testType, totalQuestions, correctAnswers, score, passed, attemptedAt }`.

### 3.2 List Practice Tests for Learner
- **Endpoint:** `GET /api/learners/{learnerId}/practice-tests`
- **Roles:** `OWNER`, `STAFF`, `INSTRUCTOR` (assigned), `LEARNER` (self only)
- **Response (`200 OK`):** List of `PracticeTestResponse` ordered newest first.

### 3.3 View Single Practice Test
- **Endpoint:** `GET /api/practice-tests/{id}`
- **Roles:** `OWNER`, `STAFF`, `INSTRUCTOR` (assigned), `LEARNER` (owner)
- **Response (`200 OK`):** `PracticeTestResponse`.

---

## 4. Progress Summary, Digital Logbook & Feedback APIs

### 4.1 Learner Progress Summary
- **Endpoint:** `GET /api/learners/{learnerId}/progress`
- **Roles:** `OWNER`, `STAFF`, `INSTRUCTOR` (assigned), `LEARNER` (self only)
- **Response (`200 OK`):** Server-calculated `totalLessons`, `completedLessons`, `remainingLessons`, `completionPercentage`, `averagePerformance`, `skillsConfidentCount`, `skillsImprovingCount`, `practiceTestsAttempted`, `practiceTestsPassed`, `practiceTestAverageScore`, `skills`, `recentFeedback`.

### 4.2 Digital Learner Logbook
- **Endpoint:** `GET /api/learners/{learnerId}/logbook`
- **Roles:** `OWNER`, `STAFF`, `INSTRUCTOR` (assigned), `LEARNER` (self only)
- **Response (`200 OK`):** Aggregated training dossier containing `learner`, `course`, `enrollment`, `lessonSummary`, `recentLessons`, `skills`, `practiceTests`, `instructorFeedback`, and chronological `timeline`.

### 4.3 Instructor Feedback Timeline
- **Endpoint:** `GET /api/learners/{learnerId}/feedback`
- **Roles:** `OWNER`, `STAFF`, `INSTRUCTOR` (assigned), `LEARNER` (self only)
- **Response (`200 OK`):** List of `{ lessonId, lessonDate, instructorName, performanceRating, attendanceStatus, instructorComment, practicedTopics, improvementAreas, recordedAt }`.
