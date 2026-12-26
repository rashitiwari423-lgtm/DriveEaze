# Phase 9.0 — Safe AI Foundation Architecture

> **Status:** Foundation built with **ZERO paid API activation** (`app.ai.enabled=false`, `app.ai.provider=fake`).  
> No external LLM SDK or vector database dependency has been added.

## Design Principles
1. **AI explains, drafts, and summarizes — the backend decides and authorizes.**
2. **No AI where plain code is better:** Free lesson slot discovery stays deterministic in `AvailabilityService`.
3. **Zero PII leaves our servers:** `PiiRedactor` strips phone numbers, emails, JWTs, and 12–19 digit references before any external call.
4. **Prompt-injection defense:** Untrusted free-text (`instructor_comment`, `enquiry.notes`, `cancellation_reason`) is delimited by `PiiRedactor.wrapUntrustedData(...)`.
5. **Numeric grounding:** `NumericGroundingVerifier` rejects any AI-generated number not present in the authoritative tool output set.
6. **MySQL 8.4 Knowledge Base:** Uses `FULLTEXT INDEX (title, content)` on `kb_articles` (MySQL 8.4 Community Edition does **not** natively support `VECTOR`; only `APPROVED` articles are retrievable).

## Tables (`V202612262700__create_phase9_ai_foundation_tables.sql`)
- `kb_articles` — curated policy/RTO articles with `DRAFT`/`APPROVED`/`RETIRED`, jurisdiction, version, reviewer, and `FULLTEXT` index.
- `ai_requests` — token counts, latency, `estimated_cost_usd`, status, error code (**no raw prompts or PII stored**).
- `ai_feedback` — 1–5 rating and optional short comment linked to `ai_requests`.

## Feature Flags & Kill Switch (`app.ai.*`)
| Property | Env Var | Default | Purpose |
|---|---|---|---|
| `app.ai.enabled` | `AI_ENABLED` | `false` | Global kill switch |
| `app.ai.provider` | `AI_PROVIDER` | `fake` | `fake` / future `openai` / `gemini` adapter |
| `app.ai.max-input-chars` | `AI_MAX_INPUT_CHARS` | `2000` | Input size cap |
| `app.ai.max-output-tokens` | `AI_MAX_OUTPUT_TOKENS` | `400` | Output token cap |
| `app.ai.daily-user-quota` | `AI_DAILY_USER_QUOTA` | `30` | Per-user daily limit |
| `app.ai.monthly-budget-usd` | `AI_MONTHLY_BUDGET_USD` | `5.00` | Monthly cost ceiling |

## Next Steps (When Live Provider Is Approved)
1. Add `OpenAiLlmClient` (`gpt-4o-mini`) or `GeminiLlmClient` (`Gemini 2.5 Flash`) behind `LlmClient` using Java 21 `java.net.http.HttpClient`.
2. Wire `kb_articles` `FULLTEXT` retrieval + citations into `ChatService` (Phase 9.1/9.2).
3. Run `docs/testing/phase-9-eval-dataset.json` before enabling any flag in staging/production.
