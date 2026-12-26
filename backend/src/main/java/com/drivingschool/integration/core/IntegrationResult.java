package com.drivingschool.integration.core;

/**
 * Normalized outcome returned by any integration provider adapter.
 */
public record IntegrationResult<T>(
        boolean success,
        T payload,
        IntegrationErrorCode errorCode,
        String safeMessage,
        String providerReference
) {
    public static <T> IntegrationResult<T> ok(T payload, String providerReference) {
        return new IntegrationResult<>(true, payload, null, null, providerReference);
    }

    public static <T> IntegrationResult<T> failure(IntegrationErrorCode errorCode, String safeMessage) {
        return new IntegrationResult<>(false, null, errorCode, safeMessage, null);
    }

    public boolean isRetryable() {
        return !success && (errorCode == IntegrationErrorCode.RETRYABLE
                || errorCode == IntegrationErrorCode.RATE_LIMITED
                || errorCode == IntegrationErrorCode.PROVIDER_DOWN);
    }
}
