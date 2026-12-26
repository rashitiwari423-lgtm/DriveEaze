# DriveEaze Multi-Tenant SaaS Architecture (Phase 10.1)

## Tenancy Model Decision (`D1`)
**Chosen Model:** Shared database + `tenant_id` discriminator column (with future exit path to database-per-tenant for large enterprise schools).
- **Why:** Lowest retrofit effort and migration overhead on our existing 41-table schema while keeping a single Flyway pass and low hosting cost per school.
- **Honest Limitation:** MySQL 8.4 has **no Row-Level Security (RLS)**, and Hibernate 6.6 `@TenantId` does **not** automatically filter native SQL queries, bulk `UPDATE`/`DELETE` statements, or DB `UNIQUE` constraints. Therefore isolation relies on **application controls + explicit tenant parameters + composite DB constraints + automated isolation tests**.

## Migration Strategy (Live-Safe)
1. **Expand + Backfill (`V202612262800` — DONE):** Added `tenants`, `plans`, `plan_limits`, `tenant_subscriptions`, seeded Tenant #1 (`firstgear-pune`) on `INTERNAL` plan, and added nullable `tenant_id` FK + index on 13 core tables backfilled to Tenant #1.
2. **Contract (Next — after all services are tenant-scoped & tested):** Enforce `tenant_id NOT NULL`, convert global `UNIQUE` constraints to `(tenant_id, business_key)`, and update `number_sequences` / generated columns (`active_key`, `active_*_slot`).
