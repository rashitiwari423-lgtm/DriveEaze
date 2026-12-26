package com.drivingschool.exception;

/**
 * Thrown when a lesson booking or reschedule conflicts with an occupied slot or resource constraint (409 Conflict).
 */
public class SchedulingConflictException extends RuntimeException {

    public SchedulingConflictException(String message) {
        super(message);
    }
}
