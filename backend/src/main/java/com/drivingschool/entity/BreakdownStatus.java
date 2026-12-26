package com.drivingschool.entity;

/**
 * Lifecycle status of a reported vehicle breakdown.
 */
public enum BreakdownStatus {
    OPEN,
    REPORTED,
    UNDER_REVIEW,
    REPAIR_IN_PROGRESS,
    RESOLVED,
    CLOSED
}
