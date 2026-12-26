package com.drivingschool.entity;

/**
 * Per-lesson recovery workflow status linked to a vehicle breakdown snapshot.
 */
public enum BreakdownRecoveryStatus {
    PENDING,
    REPLACED,
    RESCHEDULED,
    CANCELLED,
    DISMISSED
}
