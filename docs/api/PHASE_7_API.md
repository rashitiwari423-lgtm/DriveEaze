# DriveEaze — Phase 7 API Documentation

## Module 7: Payments + Course Freeze

Base URL: `http://localhost:8080/api`  
Authentication: Bearer JWT (`Authorization: Bearer <token>`)

---

## 1. Payment APIs

### 1.1 Add Payment
- **Endpoint:** `POST /api/payments`
- **Roles:** `OWNER`, `STAFF`
- **Request Body:**
```json
{
  "learnerId": 1,
  "enrollmentId": 5,
  "amount": 4000,
  "paymentMethod": "UPI",
  "paymentType": "COURSE_FEE",
  "transactionReference": "UPI123456"
}
```
- **Rules:**
  - `amount > 0` and cannot exceed remaining payable balance (`agreedFee - paidAmount`).
  - Non-blank `transactionReference` must be unique (`409 Conflict` if duplicated). Optional for `CASH`.

### 1.2 Payment Queries & Receipt
- `GET /api/payments` — `OWNER`, `STAFF`
- `GET /api/payments/{id}` — `OWNER`, `STAFF`, owning `LEARNER`
- `GET /api/learners/{learnerId}/payments` — `OWNER`, `STAFF`, owning `LEARNER`
- `GET /api/enrollments/{enrollmentId}/payments` — `OWNER`, `STAFF`, owning `LEARNER`
- `GET /api/enrollments/{enrollmentId}/payment-summary` — `OWNER`, `STAFF`, owning `LEARNER`
  - Returns `{ enrollmentId, totalFee, paidAmount, remainingAmount }`
- `GET /api/payments/{id}/receipt` — `OWNER`, `STAFF`, owning `LEARNER`
  - Returns `{ paymentId, learnerName, course, amount, paymentMethod, paymentType, paymentDate, transactionReference, totalPaid, remainingAmount }`

*(Instructors do not have access to any payment endpoints.)*

---

## 2. Course Freeze APIs

### 2.1 Request Freeze
- **Endpoint:** `POST /api/enrollments/{enrollmentId}/freeze`
- **Roles:** `OWNER`, `STAFF`, owning `LEARNER`
- **Request Body:**
```json
{
  "reason": "Medical leave",
  "startDate": "2026-12-28"
}
```

### 2.2 View & Manage Freeze
- `GET /api/enrollments/{enrollmentId}/freeze` — `OWNER`, `STAFF`, assigned `INSTRUCTOR`, owning `LEARNER`
- `PATCH /api/freezes/{freezeId}/approve` — `OWNER`, `STAFF` (marks freeze `APPROVED`, enrollment -> `FROZEN`)
- `PATCH /api/freezes/{freezeId}/reject` — `OWNER`, `STAFF` (marks freeze `REJECTED`, enrollment stays `ACTIVE`)
- `PATCH /api/freezes/{freezeId}/resume` — `OWNER`, `STAFF` (marks freeze `COMPLETED`, enrollment -> `ACTIVE`)
