package com.drivingschool.exception;

/**
 * Thrown when attempting to create a user with an already registered email.
 */
public class EmailAlreadyExistsException extends RuntimeException {

    public EmailAlreadyExistsException(String message) {
        super(message);
    }
}
