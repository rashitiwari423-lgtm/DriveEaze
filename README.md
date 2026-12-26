# DriveEaze — Driving School Management System

A full-stack driving school management platform designed to manage enquiries, learner enrollments, scheduling, instructor/vehicle operations, progress tracking, licence deadlines, payments, anomaly alerts, and reporting.

- **Current Status:** Full-Stack Integrated (Phases 0–11 connected end-to-end; `OWNER`, `STAFF`, `INSTRUCTOR`, `LEARNER`)
- **Tech Stack:** React 19 + TypeScript + Vite + Tailwind v4 (Frontend) · Java 21 + Spring Boot 3.4.3 + Spring Security + JWT + Flyway (Backend) · MySQL (Database)
- **Docs:** [FINAL_INTEGRATION.md](docs/integration/FINAL_INTEGRATION.md) · [FINAL_TEST_REPORT.md](docs/testing/FINAL_TEST_REPORT.md) · [docs/api/AUTHENTICATION.md](docs/api/AUTHENTICATION.md) · [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md)

## Quick Start

1. **MySQL Setup**: Ensure MySQL is running locally and create the database:
   ```sql
   CREATE DATABASE IF NOT EXISTS driveeaze CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
   Copy `.env.example` to `.env` in the root folder and set:
   - `DB_URL` (e.g., `jdbc:mysql://localhost:3306/driveeaze`; update port if your MySQL runs on another port such as `3307`)
   - `DB_USERNAME`
   - `DB_PASSWORD`
   - `JWT_SECRET` (at least 32 characters)
   - `CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000`
   - Optional: `BOOTSTRAP_OWNER_EMAIL` and `BOOTSTRAP_OWNER_PASSWORD` (creates an initial `OWNER` only if none exists)

2. **Run Backend (JDK 21)**:
   ```bash
   cd backend
   export JAVA_HOME=$(/usr/libexec/java_home -v 21) # macOS
   mvn spring-boot:run
   ```
   Flyway automatically applies all schema migrations (through `v202612262900`) and Hibernate validates entity mappings. Verify health at `http://localhost:8080/api/health`.

3. **Run Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:3000/login`.

4. **Run Tests & Builds**:
   ```bash
   # Backend (use an isolated database!)
   cd backend
   DB_URL='jdbc:mysql://localhost:3307/driveeaze_test' DB_USERNAME='root' DB_PASSWORD='YOUR_PASSWORD' JWT_SECRET='YOUR_32_CHAR_SECRET' mvn -B test

   # Frontend
   cd frontend
   npm run typecheck
   npm run build
   npx tsx src/utils/domain.test.ts
   ```

## Frontend Folder Structure (Integrated Live Layer)

- `frontend/src/services/api/` — Single centralized Axios client (`client.ts`), DTO types (`types.ts`), and typed wrappers for all 27 backend controllers (`endpoints.ts`)
- `frontend/src/context/AuthContext.tsx` — Live JWT auth (`/api/auth/login`, `/api/auth/me`, `/api/auth/logout`) + `/api/health` check
- `frontend/src/features/live/` — Backend-connected pages for Enquiries, Learners, Courses, Instructors, Vehicles & Breakdown Replacement, Lessons & Progress, Digital Logbook, Licence & RTO, Payments & Course Freeze, Progress Sharing, Public Shared Progress (`/shared/progress/:token`), Suspicious Activity Alerts, Owner Dashboard, Reports, Expenses, and Assistant Chatbot (`/api/chat`)

## User Roles

| Role | Access |
|---|---|
| `OWNER` | Full access: Owner Dashboard, Enquiries, Learners, Courses, Instructors, Vehicles, Breakdowns, Lessons, Progress/Logbook, Licences/RTO, Payments, Course Freeze, Expenses, All Reports (including Revenue/Courses/Payments), Suspicious Activity, Progress Share, Chatbot |
| `STAFF` | Enquiries, Learners, Courses (read), Instructors, Vehicles, Breakdowns, Lessons, Progress/Logbook, Licences/RTO, Payments, Course Freeze, Expenses, Operational Reports, Suspicious Activity, Progress Share, Chatbot |
| `INSTRUCTOR` | Dashboard (today's lessons), My Lessons, Learners, Progress & Skills, Digital Logbook, Report Vehicle Breakdown, Licence view, Chatbot |
| `LEARNER` | My Dashboard, My Lessons, My Progress, Digital Logbook, My Licence & RTO, Payments & Receipts, Request Course Freeze, Share Progress |

---

## Product Requirements & Functional Specification

> Project requirements, functional specification and developer implementation guide

**Document version:** 1.1  
**Project name:** Driveeaze  
**Client:** FirstGear Driving School, Pune, India  
**Implementation approach:** Odoo-first, functional configuration with small custom extensions where necessary  
**Status:** Proposed specifications — development and testing pending

## 1. Project Overview

FirstGear is a driving school serving approximately 120 new learners each month, with 12 dual-control cars, 6 scooters, 10 instructors and an office team. It currently relies on phone calls, WhatsApp, paper records and a whiteboard timetable.

Driveeaze is an integrated platform designed to manage the entire journey from initial enquiry to course completion and licence assistance, while giving the owner visibility into operations, revenue and expenses.

The platform should support the original Driving School Management System problem statement and seven additional capabilities:

1. Vehicle replacement during an interrupted driving lesson or vehicle breakdown.
2. Secure, shareable learner progress reports.
3. Automated licence expiry and RTO eligibility tracking.
4. A digital learner logbook.
5. Course freeze and resume (pause enrollment, not automatic cancellation of course fees).
6. Rule-based fraud and anomaly alerts.
7. A permission-aware chatbot for both operational assistance and business reporting.

The solution must be easy to use, mobile-friendly, reliable and suitable for a small driving school's daily operations. Prioritize practical business workflows over unnecessary architectural complexity.

## 2. Goals and Success Criteria

- No enquiry is lost; staff can follow up and convert it into an enrollment without duplicate data entry.
- Learners can book, reschedule and view lessons without double-booking an instructor, vehicle or themselves.
- Instructors can record lesson outcomes on a phone, even when a student changes instructors.
- Course credits, freeze periods, vehicle replacements and late cancellations are accounted for correctly.
- Licence, insurance, maintenance and document deadlines are visible before expiry.
- Learners can track and selectively share their progress without exposing private information.
- Staff can handle breakdowns, absences and anomalies using clear exception workflows.
- Owners can view trustworthy financial and operational reports and ask simple questions through a chatbot.

## 3. Users and Access Permissions

| Role | Responsibilities and access |
|---|---|
| Owner / Administrator | Manage settings, courses, staff, finances, dashboards, fraud review, reports and approval of sensitive exceptions. |
| Reception / Sales Staff | Manage enquiries, trials, contacts, enrollment, scheduling and follow-ups. View necessary fee status, without unrestricted accounting access. |
| Instructor | View assigned lessons, relevant learner history, attendance and skills; report incidents and submit lesson reports. No unrestricted financial access. |
| Fleet Manager / Office Operator | Manage vehicles, service, insurance, fuel, fines, breakdowns and replacement allocation. |
| Licence Desk Staff | Manage required documents, licence stages, deadlines, test booking and results. |
| Accountant | Manage invoices, receipts, expenses, instructor payouts, balances and financial reports. |
| Learner | Access own enrollment, booking, digital logbook, practice tests, payments, licence status, freeze requests and progress-sharing controls. |
| Parent / External Viewer | Read only the progress summary explicitly shared through a valid link; no account or administrative access required. |

For a small team, one employee can have several roles. Enforce permissions server-side on every record, report and chatbot request, not merely through hidden UI elements. A portal user must never gain access to another learner's records.

## 4. End-to-End Business Workflow

```mermaid
flowchart TD
    A[New enquiry] --> B[Follow-up and trial, if requested]
    B --> C[Course selection and enrollment]
    C --> D[Documents and enrollment consent]
    D --> E[Invoice and payment arrangement]
    E --> F[Active enrollment]
    F --> G[Lesson booking]
    G --> H[Attendance and training]
    H --> I[Instructor report and digital logbook]
    H --> J[Breakdown or interruption]
    J --> K[Replace vehicle or reschedule]
    K --> I
    I --> L{More lessons?}
    L -->|Yes| G
    L -->|No| M[Course completion]
    F --> N[Freeze enrollment]
    N --> O[Resume enrollment]
    O --> F
    D --> P[Licence paperwork where applicable]
    P --> Q[RTO eligibility and test booking]
    Q --> R{Test result}
    R -->|Fail| S[Extra lessons and retest]
    S --> Q
    R -->|Pass| T[Licence outcome and review request]
    M --> U[Feedback and next-course offer]
    T --> U
```

Licence assistance and driving training can run in parallel. A training course may be completed before the learner passes the RTO test. Do not treat completing lessons as passing the government test.

## 5. Course Catalog

| Course | Fee | Training included |
|---|---:|---|
| Two-Wheeler | ₹3,500 | 10 practical scooter lessons × 30 minutes, plus road-signs class |
| Car Learner | ₹7,500 | 20 practical car lessons × 45 minutes, home pickup, theory classes and 4 simulator sessions |
| Car + Licence | ₹10,500 | Everything in Car Learner plus licence-form assistance, RTO test booking and school car on test day |
| Refresher | ₹700 per lesson | One-hour practical lesson for existing licence holders |

**Course configuration:** name, description, vehicle category, prerequisites, price, practical lesson count/duration, theory and simulator entitlements, pickup inclusion, extra-lesson price, active status and optional validity policy.

- Store course fees as saleable services. An enrollment stores a snapshot of purchased price and entitlements so later catalog edits do not change existing students' contracts.
- Track practical, theory and simulator sessions separately; they must not accidentally consume one another's credits.
- Extra practical lessons are separately billable (example: ₹450 per lesson; administrator-configurable).
- A refresher purchase creates the number of one-hour lessons actually purchased, rather than an unlimited entitlement.
- Trial pricing and duration are configurable; a trial does not consume purchased course credits unless explicitly included in an agreed package.

## 6. Core Functional Requirements

### 6.1 CRM and Enquiries

Capture enquiries from phone calls, walk-ins, website forms and WhatsApp (manual capture initially; integrated messaging is optional).

**Fields:** contact, mobile number, email, source, desired course/vehicle, existing learner's licence status, preferred time and pickup location, preference for a woman instructor, notes and next follow-up.

**Pipeline:** New Enquiry → Contacted → Trial Scheduled (optional) → Interested / Quotation Sent → Enrolled; alternatives: Lost / Not Interested.

- Assign a staff member and follow-up date.
- Search by name, phone number or enrollment identifier; flag probable duplicate contacts using normalized phone/email and confirm before merging. Family members may legitimately share a phone number.
- A trial is scheduled against available resources and recorded in the learner's history.
- Convert the same contact into an enrollment after acceptance; no re-entering the same data.
- Track lead sources, conversion rates, trial outcomes and reason for lost enquiries.

### 6.2 Student and Enrollment Management

Each learner has a single profile and may have multiple course enrollments over time.

- Maintain contact information, pickup address, preferences, emergency contact (optional), licence status and enrollment history.
- Collect ID proof, address proof and photographs only as needed; restrict document access to authorized roles.
- Provide acceptance/signature of the enrollment form with timestamp and version; verify appropriate signing functionality before deployment.
- Link enrollment, invoice, payments, lessons, assessments, documents and licence case.
- Enrollment states: Draft → Awaiting activation → Active ↔ Frozen → Completed; alternatively Cancelled.
- Keep billing status separate: Unpaid, Partially Paid, Paid, Refunded / Credit Note where applicable.
- Activate an enrollment after staff confirm the agreed deposit/payment arrangement and prerequisites. Do not require full payment for every course by default.

### 6.3 Instructor and Resource Management

**Instructor profile:** contact, active status, permitted vehicle categories, qualification/credential status, gender preference matching when voluntarily recorded, shift schedule, breaks, leave, availability and hourly pay rate.

**Resource types:** instructor, training car, scooter, simulator and theory class capacity/location where relevant.

- Support morning/evening shifts, weekly schedules and approved leaves.
- Lesson availability requires a qualified available instructor and the correct available resource.
- Instructor absence should surface affected lessons and offer reassignment or rescheduling.
- Preserve historical instructor assignments even if a staff member leaves the school.

### 6.4 Scheduling, Bookings and Attendance

**Operating hours:** 06:00–20:00, Asia/Kolkata. Allow administrators to configure future hours.

- Use the course-specific duration: scooter 30 min, car 45 min, refresher 60 min; other sessions use configured duration.
- Office staff can schedule; learners may book or reschedule their own eligible sessions from available slots.
- Match instructor, vehicle type, pickup needs and requested instructor preference. Do not silently substitute a rejected preference; suggest alternatives.
- Schedule optional configurable travel/pickup and preparation buffers; include reserved buffers in availability calculations.
- Show availability in a calendar by instructor, vehicle and learner.
- Confirm bookings only after checking the enrollment status, lesson credit availability, resource eligibility, shift/leave, service/breakdown status and conflicts.
- Reserve the instructor, vehicle and learner for the full time interval. For overlap, use **existing start < requested end AND existing end > requested start** (including buffers).
- Perform confirmation and credit reservation in one database transaction with appropriate locking/constraints to prevent concurrent double booking. UI checks alone are not sufficient.
- Never book a vehicle marked broken down, under maintenance, out of service or blocked by required document expiry.
- Send a reminder the day before the lesson and notify the learner/instructor on booking changes.
- Attendance is recorded by the instructor; start/end times and status changes are time-stamped.

**Lesson lifecycle:** Scheduled → In Progress → Completed; alternative outcomes: Cancelled Early, Cancelled Late, No-show, Interrupted, Rescheduled or School Cancelled.

**Lesson credit rules:**

| Outcome | Credit effect |
|---|---|
| Confirmed lesson | Reserve one matching available credit; do not yet consume it. |
| Completed practical lesson | Convert its reservation to exactly one consumed credit. |
| Learner cancellation 3 hours or more before start | Release reservation; no charge. |
| Learner cancellation less than 3 hours before start | Consume one reserved credit as a late-cancellation forfeiture; do not count as training completed. |
| School cancellation, instructor absence, unsafe vehicle or school-caused interruption | Release reserved credit or carry it to a replacement booking; never automatically charge learner. |
| Rescheduling | Move or release/recreate reservation atomically, without double counting. Late learner-initiated rescheduling follows the cancellation policy. |
| No-show | Default: forfeit one credit after staff confirmation; policy configurable and disclosed before enrollment. |

Use separate counters for purchased, reserved, consumed, completed and forfeited credits. Available to book = purchased − reserved − consumed. Any extra practice needs a purchased/approved extra credit. An idempotent ledger prevents consuming a lesson twice when a button is pressed repeatedly.

### 6.5 Learning Progress, Assessments and Theory

- After every completed practical lesson, instructors submit a mobile-friendly report: topics practiced, actual training minutes, attendance, skills assessed, rating, notes and recommended next practice.
- Example car skills: steering, clutch control, braking, gear shifting, parking, reversing, hill start, observation, lane discipline and road rules. Scooter skills use a separate configurable checklist.
- Use consistent ratings: Not Assessed, Needs Practice, Improving, Competent. Avoid treating unassessed skills as failed.
- Show skill progress and previous reports to authorized instructors when assignments change.
- Provide online road-sign and traffic-rule MCQ practice tests; track scores, attempts, topic weaknesses and configurable readiness threshold.
- Theory and simulator attendance are recorded separately from practical lessons.
- A readiness indicator is guidance only; it is not an official licence certification.

### 6.6 Licence and RTO Case Management

Support the training and licence-assistance workflow defined by the problem statement. Licence assistance is included in Car + Licence; offer other learners optional assistance without automatically charging them.

**Stages:** Documents Pending → Documents Collected → Learner's Licence Applied → Learner's Licence Issued → Waiting Period / Eligible → RTO Test Booked → Passed / Failed → Closed.

- Record licence/application reference (restricted access), issue date, actual expiry date, test eligibility date, appointment, assigned test vehicle/instructor, result and notes.
- Based on the supplied scenario, earliest test eligibility is learner's licence issue date + 30 days, and expected expiry is six calendar months from issue; confirm against the actual issued document and applicable rules before live deployment.
- Flag dates that are missing, inconsistent, expired, or too early for the RTO appointment.
- Assign the learner's practiced vehicle on test day where safe and available; otherwise propose a compatible substitute and notify the learner.
- After a failed test, recommend/book extra lessons and a retest, subject to approval and applicable rules.
- After passing, request feedback/review and suggest the next suitable course without marking an external licence as issued until verified.
- Maintain test attempt history and first-attempt pass statistics.
- Do not claim automatic submission to an RTO/government portal unless an authorized, supported integration is implemented.

### 6.7 Fleet, Maintenance and Vehicle Expenses

**Vehicle profile:** internal code, vehicle type, registration, make/model, odometer, dual-control capability where applicable, insurance, registration/fitness/other required papers, service schedule, fuel records, cost history, assigned status and attachments.

**Fleet states:** Available, Reserved / In Use (derived from schedule), Under Maintenance, Breakdown, Out of Service.

- Record inspections, odometer readings, fuel quantity/cost, service date/cost, due dates and repairs.
- Block unavailable/unsafe vehicles from assignments.
- Maintain service history and maintenance reminders; report repeated breakdowns and downtime per vehicle.
- Record traffic fines with date/time, vehicle, amount, evidence and responsible driver if verified. Find potential responsible instructor/learner through assignment history, including replacement segments. Escalate ambiguous cases; do not auto-assign liability or penalties.
- Trigger a breakdown incident with affected current and future bookings and notify designated staff.

### 6.8 Fees, Invoicing, Payments and Instructor Payouts

- Create itemized invoices for course sales, add-on lessons, refresher lessons and licence services.
- Show government fees separately from school fees; configure GST treatment, tax rates and accounting rules with the accountant. No invented tax rates or blanket assumptions.
- Support cash, card and UPI records, payment references and receipts. Online payment confirmation requires an actual configured provider; do not mark payments successful from frontend status alone.
- Allow partial payments and configurable balances due before test day; outstanding = posted invoice total minus reconciled payments and applicable credits.
- Maintain invoice, payment and credit-note history. Do not delete posted transactions to fix errors.
- Track vehicle fuel, service, repair, insurance and other expenses; avoid duplicate expense entries from multiple workflows.
- Calculate instructor payout from approved actual teaching minutes × agreed hourly rate; interrupted segments count only actual delivered teaching time, and school-cancelled/forfeited lessons do not automatically count as hours taught. Handle exceptions through an approved adjustment.
- Provide reports for payments pending, earnings, costs and instructor payout periods.

## 7. Extended Features and Their Business Logic

### 7.1 Smart Vehicle Replacement During a Breakdown

**Scenario:** A car breaks down before or during a lesson. The school needs to safely pause training, find a replacement and continue or reschedule without charging the learner twice.

1. Instructor or office staff creates a breakdown incident and marks the original vehicle unavailable immediately. If in motion, safety comes first; stop in a safe location and follow the school's incident procedure before arranging any replacement.
2. Identify affected lessons: current in-progress lesson and future confirmed bookings on that vehicle.
3. Suggest only compatible vehicles that are roadworthy, documented, not blocked and free for the required interval. Check instructor and learner availability, travel/transfer time and dual-control requirement where relevant.
4. Operator selects a replacement and confirms the reassignment atomically. Keep the original vehicle, replacement vehicle, timestamps, reason and operator in an audit trail.
5. Before lesson start: update the existing booking and keep its existing credit reservation. If no substitute exists, reschedule without penalty.
6. During a lesson: pause the existing booking, record actual training minutes already delivered, end the original assignment segment and create a replacement segment for the remaining training time. Do not create a new paid lesson merely because the car changed.
7. Notify the learner and instructor of the replacement or reschedule; update all calendars. If instructor replacement is needed, the same history and conflict rules apply.
8. On completion, consume one credit only after the required teaching duration is delivered (or an explicitly approved documented exception). Waiting and vehicle-transfer time do not count as delivered instruction.
9. If the lesson cannot continue that day, preserve completed minutes and remaining duration under the same lesson obligation/credit. Offer a continuation slot; if fully cancelled by the school without completion, return the credit or use an approved recovery policy.
10. Escalate all other affected future lessons for replacement or school-cancellation; no automatic reassignment into an unsuitable or conflicted resource.

Record a breakdown incident, vehicle assignment segments and delivery history. This feature should be a simple **Replace Vehicle** workflow for office staff rather than a separate giant application.

### 7.2 Secure Progress Report Sharing

Learners should be able to generate a shareable link for a parent, friend or other trusted person.

- Generate a cryptographically random opaque token linked to a specific learner/enrollment and a read-only report; store a hash of the token.
- Link opens a mobile-friendly progress report without requiring the recipient to create an account. Anyone holding the valid link can view the selected summary: tell the learner this when generating it.
- Display only selected information: learner display name (optional), course, completed/total practical sessions, skill ratings, practice-test result summary and last update date.
- Exclude identity documents, phone/email, pickup address, detailed private notes, licence numbers, fees, location and unrelated records.
- Provide explicit share consent, configurable expiry (suggested default seven days), immediate revoke and regenerate options.
- Resolve token and expiry on every request, avoid search indexing/caching of the private page, rate-limit access, and never use a predictable learner ID as the access token.
- Revoke access when the learner disables sharing or the underlying enrollment is archived according to school policy.
- Staff may assist but may not generate external links without learner authorization.

### 7.3 Licence Expiry Tracking and Smart Reminders

- Dashboard categories: Not Issued, Waiting Period, Eligible, Expiring Soon, Expired, Test Booked and Passed.
- Background scheduled action checks upcoming deadlines daily in local time. Suggested licence reminders: 30, 15, 7 and 1 day(s) before expiry; configurable per school.
- Notify the learner and licence desk; show outstanding documents and cases requiring action.
- Mark expiry only from verified expiry dates; a freeze does not pause the validity of a government-issued licence.
- Warn or block licence-dependent lessons/tests when an applicable document is expired or eligibility is not met; staff review exceptions within policy and applicable rules.
- Suppress duplicate reminder events using a key consisting of record, event type and threshold.
- Show a recovery task when expiry occurs; staff can update a renewed licence after verification.

### 7.4 Digital Learner Logbook

A chronological record that acts as a single source of truth for learner training, not a disconnected second database.

**Learner logbook includes:**
- Enrollment and course summary; purchased, reserved, completed, forfeited and available practical credits.
- Past and upcoming sessions with date, planned/actual duration, instructor, vehicle assignment and status.
- Instructor reports, skill evaluations, instructor changes and recommendations.
- Theory/simulator attendance, practice-test attempts and scores.
- Relevant licence stage, test appointment and outcome.
- Freeze/resume periods, course adjustments, interruptions and approved corrections.

Provide a timeline, skill dashboard, filters and a simple downloadable/printable report. Authorized staff may correct mistakes through an audited adjustment; the original history remains recorded. Learners cannot edit instructor reports or attendance. A public progress link shows only the explicitly allowed summary, not the complete private logbook.

### 7.5 Course Freeze and Resume

**Scenario:** A learner becomes ill, travels or cannot attend for personal reasons.

- Learner submits a freeze request with requested effective date, optional expected resume date and brief reason. Do not require sensitive medical details for a routine pause.
- Staff reviews and approves (owner-configurable approval policy); valid transitions: Active → Freeze Requested → Frozen → Active on approved resume. Freeze request status is separate from enrollment state until approval.
- Freeze applies to the enrollment, not the invoice or payment history. Keep paid amounts, outstanding balance and consumed credits unchanged.
- Do not freeze a lesson in progress; complete, interrupt or resolve it first.
- On approval, release future bookings from the effective time and notify affected staff/learners; no new booking may confirm while frozen.
- For the approved freeze, cancel future lessons without deducting credits unless a separate, already assessed cancellation charge applies under the disclosed policy. No retroactive credit reversal without an audited manager adjustment.
- On resume, preserve remaining purchased credits and restore booking eligibility after validating prerequisites, documents and agreed payment policy.
- If a school-defined enrollment validity period applies, extend that deadline by approved freeze duration subject to configured limits. Do not alter licence deadlines or automatically move RTO appointments.
- Notify relevant staff to review any licence/test deadlines or existing appointments. The learner may request resumption at any time; staff handles availability and any necessary review.
- Maintain freeze history, active/frozen status and reports. No automatic refund, fee waiver, new purchase or duplicate enrollment.

### 7.6 Fraud and Anomaly Alerts

Use explainable rules rather than a complex fraud-prediction model. The goal is to catch suspicious data and accounting inconsistencies for staff review, not automatically label a learner or employee as fraudulent.

| Alert rule | Example / expected action |
|---|---|
| Excessive reported completions | A 20-lesson course is marked complete in a single day; flag unusual daily volume and impossible time totals. |
| Duration inconsistency | Completed session has zero/insufficient actual training minutes, or end precedes start. |
| Multiple overlapping completed sessions | Same learner, instructor or vehicle appears in two overlapping completed lessons. |
| Resource mismatch | Lesson claims use of a vehicle that was under maintenance or had a conflicting assignment. |
| Repeated unusual corrections | Unusual number of manual attendance, credit or payment adjustments; flag for review. |
| Credit or payment inconsistency | Negative available credits, duplicate transaction reference, unsupported payment or duplicate completion attempt. |
| Freeze violation | Lesson recorded as delivered while enrollment was frozen. |

- Configure daily volume thresholds by course, actual scheduled availability and instructor shift (e.g., flag more than four practical sessions for one learner in a day initially; not a universal limit). Threshold is a review signal, not definitive proof.
- Hard-stop impossible operations such as confirmed overlapping bookings, negative credit balance, duplicate credit consumption or unauthorized edits. Still record relevant rejected attempts when useful.
- Generate alerts for suspicious but technically possible activity; include reason, affected records, timestamp and severity.
- Fraud workflow: Open → Under Review → Resolved (Confirmed Issue / False Positive). Authorized owner/staff add review notes and corrective actions; record who approved any override.
- Never automatically impose penalties or alter invoices, attendance or licence status purely because of an alert. Allow legitimate intensive training or audited corrections to be reviewed and cleared.

### 7.7 Role-Aware Chatbot and Business Assistant

Start with a small chatbot that uses predefined supported intents and trusted data queries. An external language-model API can be added later if needed; the MVP must not depend on one.

| User | Example question | Assistant behavior |
|---|---|---|
| Owner | "How much income did we receive this month?" | Return posted/reconciled receipts for the selected local-date period, with currency, definition and report link. |
| Owner | "How much did Car 7 cost this month?" | Return approved or posted vehicle-related expenses with category breakdown. |
| Owner | "Which course generates the most revenue?" | Return course-wise posted revenue and distinguish it from cash receipts. |
| Owner | "Who still owes fees?" | Show permitted outstanding-balance summary and link to the accounting report. |
| Reception | "What free car lessons are available tomorrow?" | Return available slots after instructor/vehicle conflict and eligibility checks. |
| Instructor | "What should I teach in Rahul's next lesson?" | Summarize authorized learner skill gaps and next recommended practice. |
| Learner | "How many lessons are left?" | Return own credit breakdown and scheduled lessons. |
| Learner | "When does my learner's licence expire?" | Return verified date or explain that no verified date is recorded. |
| Learner | "How do I freeze my course?" | Explain steps and open the freeze-request page. |

**Assistant rules:**
- Present inside the relevant owner/staff/learner panel, using the authenticated user's current permissions.
- Use narrow, validated, read-only application functions/report queries; never let a model execute arbitrary SQL or access unrestricted records.
- Distinguish invoiced revenue, money collected, outstanding balance, operating expenses and estimated margin. Do not invent numbers; if data is missing or ambiguous, ask a clarifying question.
- Use explicit date ranges, currency, source report and last-updated context for financial answers. Drill-down links inherit normal role restrictions.
- A viewer with only a public shared-progress link cannot ask the chatbot to retrieve private data.
- Bookings, payments, freeze approvals, record changes and refunds require standard authorized workflows and explicit user confirmation. No autonomous execution in the MVP.
- Avoid sending confidential documents or unnecessary personal data to an external AI provider. Keep credentials on the server and make external AI optional.
- Offer a simple fallback menu of questions if the chatbot cannot understand the request.

## 8. Additional Lightweight Improvements

- **Unified notifications:** in-app notifications and configurable email where available for reminders, cancellations, freeze/resume, breakdowns, due dates and payments. WhatsApp/SMS are optional integrations with delivery status and appropriate consent.
- **Search, filters and status badges:** quickly find learners, vehicles, licence cases, payments and bookings; filter by course, period and status.
- **Audit history:** preserve actor, timestamp, previous/new value and reason for important changes (credits, bookings, vehicle swaps, status, money, documents and permissions).
- **Exception inbox:** one simple queue for failed reminders, unassigned lessons, expiring documents, unresolved breakdowns and fraud alerts.
- **Feedback:** course completion/test-pass review requests and learner feedback, with no obligation to leave a positive review.

## 9. Screens and Navigation

Use a consistent, responsive, professional ERP-style UI with a compact sidebar, global search, clear tables, calendar views, status labels and mobile forms. Do not build separate products for each role.

| Area | Required screens |
|---|---|
| Owner | Overview dashboard, financial reports, conversion/academy reports, fraud alerts, exception inbox, chatbot |
| Office | CRM pipeline, learner list/profile, enrollment form, course catalog, booking calendar, freeze requests |
| Instructor | My schedule, lesson start/attendance, progress form, learner logbook, incident report |
| Fleet | Vehicle list/detail, vehicle availability, maintenance/fuel/fines, breakdown and replace-vehicle wizard |
| Licence Desk | Licence case pipeline, document checklist, expiry calendar, RTO appointments and test outcomes |
| Accounting | Quotations/invoices, payments, outstanding fees, expenses, instructor payouts |
| Learner Portal | My dashboard, available lessons, my bookings, digital logbook, skills/tests, fees/invoices, licence status, freeze/resume request, progress sharing, help/chatbot |
| External progress page | Mobile, read-only, restricted progress summary with expired/revoked link handling |

### Dashboard KPIs

Support today, this week, this month and custom dates; define dates in Asia/Kolkata and use consistent filters.

- Enquiries received; learners enrolled; conversion rate for a clearly defined lead cohort.
- Active/frozen/completed enrollments; scheduled/completed/cancelled/forfeited lessons.
- Instructor utilization = approved taught minutes divided by available working minutes for the selected period; show unavailable/leave time separately.
- Vehicle utilization, downtime, repeated breakdowns and operating cost per vehicle.
- Licence deadlines, upcoming tests, results and first-attempt pass rate = first-attempt passes / learners with recorded first-attempt results in the chosen period.
- Invoiced school revenue by course (separate government fees and taxes), collected money, outstanding balances, posted operating costs and estimated operating margin with scope clearly stated.
- Unresolved fraud alerts and required actions.

Support filtered CSV export and a simple print/PDF report where appropriate; all downloads must apply the same permissions.

## 10. Logical Data Model

Reuse existing Odoo records and relationships wherever feasible. Names below describe logical entities, not a requirement to build duplicate database tables or a fixed technical Odoo schema.

| Entity | Key fields / relationships |
|---|---|
| User / Role | Authentication, permissions, linked contact or employee |
| Contact / Learner | Contact details, preferences, documents, enrollment history |
| Enquiry | Contact, lead source, desired course, pipeline stage, follow-up |
| Course | Service/product, fee, entitlements, duration, category |
| Enrollment | Learner, course snapshot, dates, state, invoice reference, entitlement ledger |
| Credit Ledger | Enrollment, credit type, booking reference, reserve/consume/release/adjustment, reason, idempotency identifier |
| Instructor | Employee, permitted categories, shifts, pay rate, status |
| Vehicle / Resource | Vehicle category, status, documentation, availability, operating cost |
| Booking / Lesson | Enrollment or trial, learner, session type, planned interval, state, actual delivered minutes |
| Assignment Segment | Lesson, instructor, vehicle, interval, delivered minutes, replacement reason |
| Lesson Report | Booking, instructor, skill evaluations, training notes, completion/approval |
| Practice Test Attempt | Learner, test, answers/score summary, readiness |
| Licence Case / Test Attempt | Learner, enrolment if relevant, issue/expiry, eligibility, appointment, vehicle, result |
| Maintenance / Fuel / Fine / Incident | Vehicle reference, dates, status, cost, evidence, affected bookings |
| Invoice / Payment / Expense | Standard accounting records, enrollment/vehicle links, amounts and reconciliation |
| Instructor Payout Summary | Employee, approved delivered minutes, rate, period, amount, approval |
| Freeze Request / Period | Enrollment, requested and approved dates, reason, state, approver |
| Shared Progress Link | Enrollment, token hash, scope, expiry, revoked flag, created by |
| Fraud Alert | Rule, linked records, time, severity, review state, resolution |
| Notification / Audit Event | Target record, event, recipient/actor, time, delivery or change history |

```mermaid
erDiagram
    LEARNER ||--o{ ENROLLMENT : purchases
    COURSE ||--o{ ENROLLMENT : defines
    ENROLLMENT ||--o{ BOOKING : includes
    ENROLLMENT ||--o{ CREDIT_LEDGER : accounts_for
    BOOKING ||--o{ ASSIGNMENT_SEGMENT : assigned_in
    VEHICLE ||--o{ ASSIGNMENT_SEGMENT : serves
    INSTRUCTOR ||--o{ ASSIGNMENT_SEGMENT : teaches
    BOOKING ||--o| LESSON_REPORT : produces
    LEARNER ||--o{ LICENCE_CASE : has
    LICENCE_CASE ||--o{ TEST_ATTEMPT : tracks
    ENROLLMENT ||--o{ FREEZE_PERIOD : pauses
    ENROLLMENT ||--o{ SHARE_LINK : authorizes
    VEHICLE ||--o{ INCIDENT : experiences
    ENROLLMENT ||--o{ INVOICE : billed_by
```

## 11. Odoo Implementation Strategy (Functional First)

**Decision rule:** use standard configuration first, extend existing models when necessary, and write custom code only for genuine gaps. The target Odoo version, edition, hosting and available licenses must be confirmed before committing to specific apps or technical dependencies. This matrix identifies candidates, not guarantees of out-of-the-box support.

| Requirement | Investigate Odoo functionality | Extension / gap |
|---|---|---|
| Lead capture and follow-up | CRM, Contacts, Activities, Website forms | Driving preference fields, trial-to-enrollment workflow |
| Course sales and partial fees | Sales, Invoicing/Accounting, service products | Enrollment lifecycle, entitlement snapshots, credit ledger |
| Learner documents and signature | Attachments/Documents, Sign where available | Privacy, learner enrollment checklist/consent |
| Scheduling | Calendar, Planning, Appointments where available, employee leave | Multi-resource booking transaction, overlapping interval protection, slot eligibility, credit reservation |
| Instructor management | Employees, Time Off, schedules | Qualification matching, approved teaching-time summaries |
| Fleet | Fleet, expense/service records, Maintenance if appropriate | Interrupted assignment segments, replacement wizard, resource blocking, fine traceability |
| Theory and quizzes | eLearning, Surveys where available | Link attempts/readiness to private learner logbook |
| Licence lifecycle | Activities, date fields, automated/scheduled actions | Licence case, eligibility checks, retest workflow |
| Digital logbook and learner portal | Portal, Website, authenticated views | Lesson reports, timeline, own-record permissions |
| Share report | Custom read-only portal route | Token hashing, expiry, revocation and privacy-limited view |
| Course freeze and fraud | Workflows, activities, scheduled actions | Freeze/resume controls, deterministic validation and alert inbox |
| Accounting and analysis | Accounting, Expenses, reporting | Per-course/vehicle analytic tags, payouts and custom KPIs |
| Chatbot | Existing supported assistant features if permitted, otherwise minimal custom help widget | Permission-safe reporting/FAQ intents and optional AI integration |

**Suggested architecture:** one Odoo instance with its normal PostgreSQL database, one cohesive driving-school add-on (or a small number of feature modules only if necessary), existing standard apps, and an authenticated learner portal. Use scheduled actions for date reminders and anomaly checks. Avoid a separate SPA/backend, microservices, custom financial engine, real-time GPS tracking, external AI or WhatsApp APIs as mandatory dependencies. Keep integration adapters optional.

If the evaluation expects purely no-code configuration, demonstrate the available standard workflows and list genuine gaps honestly rather than pretending configuration alone can guarantee transactional booking, secure public sharing or credit integrity. For an actual working system, implement and test those gaps.

### Functional Consultant Deliverables

1. Business requirement register, priorities and acceptance criteria.
2. Fit-gap assessment and approved configuration decisions (including edition/app licensing).
3. Configured service products, stages, roles, schedules, documents and reporting settings.
4. Custom feature specifications, demo dataset, training materials and UAT results.
5. Deployment/backup instructions and user-role handover.

## 12. Nonfunctional Requirements and Implementation Safeguards

- **Security:** authentication, least-privilege access, server-side record rules, CSRF protection where applicable and secure session management. Protect uploads, validate file type/size and prevent unrestricted download routes.
- **Privacy:** collect only necessary personal data; apply controlled retention and deletion/anonymization policies without violating accounting record requirements. Never use public links for identity documents.
- **Concurrency:** use transaction-safe scheduling, unique/idempotency controls for ledger/payment writes and atomic replacement/freeze operations.
- **Reliability:** background reminder jobs can retry safely; show failures without silently losing notifications. Reconcile integration events rather than trust browser callbacks.
- **Data integrity:** actual delivered minutes cannot be negative; academic completion differs from credit forfeiture; only approved changes update sensitive records.
- **Accessibility and usability:** responsive portal and instructor forms, readable text, clear error messages, keyboard-accessible controls and visible status feedback.
- **Performance:** index frequently filtered records, use pagination, and aggregate reporting sensibly at the school's expected volume.
- **Operations:** regular database and attachment backups; test restoration; keep test data separate from real learner data.
- **Localization:** INR currency and Asia/Kolkata timezone, with optional Hindi/Marathi language support later.

## 13. Development Roadmap

| Phase | Scope | Acceptance gate |
|---|---|---|
| 1 — Foundation | Confirm Odoo version/edition; configure roles, CRM, courses, learner/enrollment, invoices and payments | Enquiry converts to a correctly billed enrollment with a unique learner history. |
| 2 — Daily Operations | Instructors, vehicles, shifts, availability, bookings, attendance, credits, basic reminders | Conflict checks work even for concurrent requests; credit balance is correct. |
| 3 — Academy and Compliance | Lesson reports, digital logbook, practice tests, licence workflow, expiry reminders, fleet costs | Instructors see learning history; deadlines and test status are reliable. |
| 4 — Exceptions and Portal | Learner self-service, breakdown replacement, freeze/resume, secure report sharing, fraud alerts | Interrupted lessons, paused courses and shared access preserve data and permissions. |
| 5 — Reporting and Assistant | Owner dashboards, payouts, exports, role-aware chatbot, end-to-end UAT | Reports reconcile with source records; chatbot provides permitted, accurate answers. |

Complete each gate before building dependent features. Use a short demo-ready slice first, then add optional integrations only after the core flow is stable.

## 14. UAT / Acceptance Test Checklist

| ID | Scenario | Expected result |
|---|---|---|
| UAT-01 | Convert successful trial enquiry | Same contact/history reused; one enrollment created. |
| UAT-02 | Enroll in Car Learner | 20 × 45-min practical credits, theory and four simulator sessions; configured price retained. |
| UAT-03 | Two users simultaneously book same vehicle/instructor | At most one conflicting request succeeds; no duplicate reservation. |
| UAT-04 | Select unavailable instructor, vehicle, learner, shift or wrong resource | Booking rejected with meaningful alternative/error. |
| UAT-05 | Cancel exactly 3 hours before start, then another at 2 h 59 min | First returns credit; second forfeits one credit and does not increase completed lessons. |
| UAT-06 | Complete lesson, submit twice | Exactly one credit consumed; approved minutes and one report recorded. |
| UAT-07 | Car breaks down before lesson | Safe compatible replacement or school reschedule; existing credit retained or returned. |
| UAT-08 | Car breaks down 20 minutes into 45-minute lesson | Original segment 20 min, remaining segment 25 min; 45 min of teaching total, one credit only, both vehicle histories retained. |
| UAT-09 | No replacement available during interruption | Pending continuation/reschedule, learner notified, no extra charge. |
| UAT-10 | New instructor handles learner on lesson 12 | Prior skills and reports available within access permissions. |
| UAT-11 | Learner generates progress link and revokes it | Valid limited report works; revoked/expired link fails; no private documents exposed. |
| UAT-12 | One learner accesses another learner's linkless portal record | Request denied server-side. |
| UAT-13 | Freeze active enrollment with future lessons booked | Approved future reservations released, new booking blocked, paid fees/consumed credits unchanged. |
| UAT-14 | Resume frozen enrollment | Remaining credits restored as bookable; licence dates unchanged; no duplicate invoice. |
| UAT-15 | Attempt to schedule RTO test before eligibility or after expiry | Rejected/flagged with correct reason; deadline reminders generated once per threshold. |
| UAT-16 | Test vehicle unavailable; learner fails test | Compatible replacement or rescheduling; attempt recorded, extra lessons/retest offered. |
| UAT-17 | Attempt 20 practical completions in one day | Impossible records blocked; suspicious feasible records generate review alerts without automatic punishment. |
| UAT-18 | Broken vehicle receives a future booking | Blocked until cleared by authorized staff. |
| UAT-19 | Fine arrives after vehicle/instructor swap | Assignment history identifies relevant candidate; ambiguous liability goes to review. |
| UAT-20 | Half payment then second payment | Invoice totals, reconciled payments and outstanding amount remain correct; no duplicate receipt. |
| UAT-21 | Extra lessons and instructor payout | Extra credit billed separately; payout based on approved actual teaching minutes. |
| UAT-22 | Owner asks chatbot for monthly income and expenses | Answers match defined accounting reports, with period/currency; no invented figures. |
| UAT-23 | Learner requests school revenue or another learner's data | Chatbot refuses/returns no unauthorized data. |
| UAT-24 | Reminder retry or repeated scheduled job | No duplicate alert/notification event generated. |
| UAT-25 | School closes and vehicle shifts change | Existing bookings surface in exception inbox; no silent deletion or unauthorized credit deduction. |
| UAT-26 | Export owner reports and shared progress PDF | Numbers match underlying data; access and privacy filters remain applied. |

## 15. Demo Dataset and Evaluator Walkthrough

Use fictional data, never real identity documents or payment credentials. Seed the four real course definitions, sample instructors/vehicles matching categories, learner contacts, shifts, licence milestones and a few payment/expense records.

Demonstrate this sequence:
1. A new enquiry is created and a trial booked; convert to an enrollment with partial payment.
2. Learner books a car lesson, then attempt a conflicting booking and show the rejection.
3. Instructor starts the lesson, reports a breakdown and replaces the vehicle; complete the remaining minutes without double deduction.
4. Instructor updates skills; learner opens the logbook and generates a revocable share link.
5. Freeze and resume the enrollment; demonstrate preservation of credits and payments.
6. Show an expiring licence, RTO eligibility, test-vehicle assignment and a reviewable anomaly alert.
7. Owner sees dashboard and uses chatbot to query income, vehicle costs and outstanding balances; learner chatbot only accesses own records.

## 16. Definition of Done

- Core scenarios in the source problem statement and all seven enhancements work end-to-end.
- Access controls tested for owner, staff, instructor, learner and external viewer.
- All critical UAT tests pass, especially double-booking, lesson credit integrity, replacement, freeze, secure sharing and chatbot authorization.
- Dashboard totals reconcile with source records and financial terms are clear.
- Reports, reminders, school settings, demo data, deployment and handover documentation are provided.
- The system handles common failures with visible explanations and recovery actions instead of silent data loss.
- No unsupported feature is presented as working; optional integrations are clearly marked.

## 17. Decisions to Validate Before Implementation

These defaults are design recommendations, not unverified client requirements:

- Select target Odoo version/Community or Enterprise edition and hosting environment; confirm available apps and licences.
- Confirm school operating shifts, buffers, exact trial and extra lesson pricing, daily lesson limits, no-show and late-reschedule rules.
- Confirm deposit requirements, course validity/maximum freeze policy, approval and refund rules.
- Verify local licence/eligibility requirements, document types, tax treatment and whether any RTO integration is authorized.
- Confirm reminder delivery channels, credential management, external report sharing duration and learner consent/retention policies.
- Confirm instructor rates, payout method and reporting definitions with the owner/accountant.

**Source:** Driving_School_Management_System.pdf (original five-page FirstGear business scenario), plus the seven requested feature additions and the explicitly identified implementation recommendations above.

---
**Project principle:** One learner journey, one trusted operational history, consistent credits and accounts, and simple tools that help the staff and learner take the next correct action.
