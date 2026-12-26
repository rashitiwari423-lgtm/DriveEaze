package com.drivingschool.tenant;

/**
 * Request-scoped tenant context populated strictly from the authenticated server principal.
 *
 * SECURITY RULES:
 *   1. NEVER populate TenantContext from client request headers, body, or query params.
 *   2. ALWAYS call clear() in a finally block at the end of every request/filter.
 *   3. NEVER rely on ThreadLocal across @Async, executor threads, or @Scheduled jobs;
 *      pass tenantId explicitly as a method parameter for background work.
 */
public final class TenantContext {

    private static final ThreadLocal<Long> CURRENT_TENANT = new ThreadLocal<>();

    private TenantContext() {
    }

    public static void setTenantId(Long tenantId) {
        CURRENT_TENANT.set(tenantId);
    }

    public static Long getTenantId() {
        return CURRENT_TENANT.get();
    }

    public static Long requireTenantId() {
        Long tenantId = CURRENT_TENANT.get();
        if (tenantId == null) {
            throw new IllegalStateException("Tenant context is not set for the current request.");
        }
        return tenantId;
    }

    public static void clear() {
        CURRENT_TENANT.remove();
    }
}
