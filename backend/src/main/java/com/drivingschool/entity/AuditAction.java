package com.drivingschool.entity;

/**
 * Operational audit actions recorded during breakdown and replacement workflows.
 */
public enum AuditAction {
    VEHICLE_BREAKDOWN_REPORTED,
    VEHICLE_BREAKDOWN_RESOLVED,
    VEHICLE_REPLACED,
    REPLACEMENT_UNAVAILABLE,
    LESSON_MODIFIED
}
