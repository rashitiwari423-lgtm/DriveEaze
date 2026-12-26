package com.drivingschool.entity;

/**
 * Append-only event types recorded in lesson_status_history.
 */
public enum LessonHistoryEventType {
    SCHEDULED,
    RESCHEDULED,
    CANCELLED,
    COMPLETED,
    UPDATED
}
