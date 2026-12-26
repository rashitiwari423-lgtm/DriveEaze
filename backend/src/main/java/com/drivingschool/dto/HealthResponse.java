package com.drivingschool.dto;

import java.time.Instant;

/**
 * Response payload returned by the backend health-check endpoint.
 */
public record HealthResponse(
        String status,
        String application,
        String database,
        Instant timestamp) {
}
