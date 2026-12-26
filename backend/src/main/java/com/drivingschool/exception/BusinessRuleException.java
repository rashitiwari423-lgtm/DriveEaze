package com.drivingschool.exception;

/**
 * Thrown when an operation violates domain/workflow rules such as inactive entities or invalid transitions (400 Bad Request).
 */
public class BusinessRuleException extends RuntimeException {

    public BusinessRuleException(String message) {
        super(message);
    }
}
