package com.drivingschool.exception;

/**
 * Thrown when an authenticated user attempts a role-restricted operation.
 */
public class ForbiddenOperationException extends RuntimeException {

    public ForbiddenOperationException(String message) {
        super(message);
    }
}
