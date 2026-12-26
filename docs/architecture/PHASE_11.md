# DriveEaze — Phase 11 Architecture Notes

## Scope
Phase 11 implements a **Stateless Rule-Based Business Assistant** (`ChatController -> ChatService -> DashboardService / ReportService`) without external LLM dependencies, embeddings, or chat-history tables.

## Design
1. **Keyword Intent Detection (`ChatService`)**: Normalizes incoming questions and routes matching intents directly to Phase 10 `DashboardService` and `ReportService` methods so numbers always reflect live MySQL state with zero duplicate business math.
2. **Role-Scoped Answers**: Enforces `OWNER` exclusivity on financial/revenue summaries, operational scope for `STAFF`, own-schedule scope for `INSTRUCTOR`, and blocks `LEARNER` access (`403`).
3. **Privacy & Honesty**: Never returns passwords, JWTs, audit secrets, or PII; returns explicit empty-data or period-clarification prompts for ambiguous/empty cases.
