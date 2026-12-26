# Developer Tenant Isolation Guide (Phase 10)

Every developer adding or modifying backend code MUST follow these rules:

1. **Tenant source of truth:** Resolve `tenantId` ONLY from the authenticated server principal (`JWT` claim cross-checked against DB user record). Never trust `X-Tenant-Id`, request bodies, or query params as authority.
2. **Always clear `TenantContext`:** Set after authentication in a servlet filter and call `TenantContext.clear()` inside a `finally` block.
3. **Background work:** Never rely on `ThreadLocal` inside `@Scheduled`, `@Async`, or thread pools — pass `Long tenantId` explicitly.
4. **Native SQL & bulk queries:** Always include `AND tenant_id = :tenantId` explicitly (Hibernate `@TenantId` does NOT cover native SQL or bulk JPQL updates).
5. **Cross-tenant IDs return `404`:** Do not return `403` when a record belongs to another school, to avoid leaking its existence.
6. **Number sequences & unique keys:** All business numbers (`ENQ-`, `LRN-`, `ENR-`, `LSN-`, `BRK-`, `receipt_number`) must be scoped per tenant in the Contract migration.
7. **Super Admin separation:** Platform admins live in a separate `platform_users` table (Phase 10.6), never inside tenant `users`.
