# DriveEaze — Phase 11 API Documentation

## Module 11: Owner / Staff Chatbot Assistant

Base URL: `http://localhost:8080/api`  
Authentication: Bearer JWT (`Authorization: Bearer <token>`)

---

## 1. Ask Assistant
- **Endpoint:** `POST /api/chat`
- **Roles:**
  - `OWNER`: Full business questions (revenue, expenses, payments, learners, enquiries, courses, licences, RTO tests, vehicles, fraud alerts, lessons)
  - `STAFF`: Operational questions (expenses, learners, enquiries, licences, RTO tests, vehicles, fraud alerts, lessons)
  - `INSTRUCTOR`: Own scheduled today's lessons only
  - `LEARNER`: Forbidden (`403`)
- **Request:**
```json
{
  "message": "How much did we earn this month?"
}
```
- **Response (`200 OK`):**
```json
{
  "answer": "This month's revenue is ₹5,000."
}
```
- **Validation:** Blank or missing `message` returns `400 Bad Request`.
- **Unsupported Prompts:** Returns `"I can currently help with revenue, expenses, learners, enquiries, payments, courses, licences, RTO tests, vehicles and fraud alerts."`
