# DriveEaze Integration Layer Architecture (Phase 12.1)

> **Status:** Core schema + AES-256-GCM credential vault + vendor-neutral error/result types built with **zero new dependencies** and **zero paid external services activated**.

## Design Principles
1. **Ports & Adapters:** Business services depend on capability ports (`PAYMENT`, `EMAIL`, `SMS`, `WHATSAPP`, `GEOCODING`, `CALENDAR`, `ACCOUNTING`), never vendor SDKs.
2. **BYO Tenant Keys:** Each driving school connects its own provider accounts so funds, sender reputation, and compliance stay with the school.
3. **Encrypted at Rest (`CredentialCipher`):** Pure JDK 21 **AES-256-GCM** with unique 12-byte random IVs, 128-bit auth tag, and `key_version` tracking. Secrets are write-only in APIs/UI (masked to last 4 chars max).
4. **MySQL-Backed Job Queue (`integration_jobs`):** No RabbitMQ/Kafka needed until measured scale demands it.
5. **Inbound Webhook Safety (`integration_events_in`):** Verify provider HMAC signature over the **raw request body** (constant-time compare) BEFORE parsing, resolve tenant from our own connection table, and deduplicate on `UNIQUE(provider_code, provider_event_id)`.

## Verified Provider Benchmarks (`2026-12-27`)
- **Email (Amazon SES):** À-la-carte **$0.10 / 1,000 outbound emails** (+ $0.12/GB attachments).
- **WhatsApp (Meta Cloud API India):** Utility **₹0.115**, Authentication **₹0.115**, Marketing **₹0.8631** per delivered message (+ 18% GST); **1,000 free Service replies/mo** per number.
- **SMS (India — TRAI DLT + MSG91):** Mandatory PE ID, 6-char Header (`Service Implicit`), and pre-approved Content Templates with `{#var#}`.
- **Payments (Razorpay India):** **₹0 setup/AMC**, standard domestic **~2% + GST**.

## Database Migration
`V202612262900__create_phase12_integration_core.sql` creates `integration_providers`, `tenant_integrations`, `integration_credentials`, `integration_jobs`, `integration_events_in`, and `integration_usage_counters`.
