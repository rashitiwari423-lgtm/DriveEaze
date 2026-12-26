package com.drivingschool.exception;

/**
 * Thrown when creating or updating a record violates uniqueness or duplicate business rules (409 Conflict).
 */
public class DuplicateRecordException extends RuntimeException {

    public DuplicateRecordException(String message) {
        super(message);
    }
}
