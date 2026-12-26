package com.drivingschool.dto;

import java.time.Instant;

/**
 * Standard API error payload returned by the global exception handler.
 */
public record ApiErrorResponse(
        int status,
        String error,
        String message,
        String path,
        Instant timestamp
) {
}

