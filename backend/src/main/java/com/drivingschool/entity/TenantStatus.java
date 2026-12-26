package com.drivingschool.entity;

/**
 * SaaS lifecycle status for a driving school tenant.
 */
public enum TenantStatus {
    PENDING_VERIFICATION,
    TRIAL,
    ACTIVE,
    PAST_DUE,
    SUSPENDED,
    CANCELLED,
    PENDING_DELETION,
    DELETED
}
