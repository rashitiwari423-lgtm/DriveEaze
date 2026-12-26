# DriveEaze — Phase 8 Architecture Notes

## Scope
Phase 8 adds **Secure Public Progress Sharing** (`Controller -> Service -> Repository`) reusing Phase 5 `LearnerProgressService` and `PracticeTestRepository`.

## Database (`V202612262230`)
- `progress_share_links`: Stores `learner_id`, unique `token`, `active`, `expires_at`, `created_at`, `revoked_at`, and `view_count`.

## Security & Lifecycle Rules
1. **Non-Guessable Tokens**: Generated via 256-bit `SecureRandom` encoded with URL-safe Base64 (no PII or sequential IDs).
2. **One Active Link Per Learner**: Generating or regenerating revokes previous active links immediately so stale links cannot linger.
3. **Public Safe Projection**: `GET /api/shared/progress/{token}` is public (`permitAll`) in `SecurityConfig` and projects only `learnerName`, `courseName`, lesson counts/percentage, skills, recent feedback, and practice tests into `SharedProgressResponse` — excluding contact details, payments, licences, and internal database IDs.
4. **Revocation & Expiry**: Checked on read (`410 Gone` for revoked/expired tokens, `404 Not Found` for unknown tokens) without background cron jobs.
