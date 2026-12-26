package com.drivingschool.integration.core;

/**
 * Vendor-neutral error categories used to drive retry and alerting decisions.
 */
public enum IntegrationErrorCode {
    RETRYABLE,
    NON_RETRYABLE,
    AUTH_FAILED,
    RATE_LIMITED,
    PROVIDER_DOWN,
    INVALID_REQUEST
}
