package com.drivingschool.exception;

/**
 * Thrown when a requested entity record does not exist (404 Not Found).
 */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
