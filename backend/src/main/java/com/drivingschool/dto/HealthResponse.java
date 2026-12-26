package com.drivingschool.dto;

/**
 * Response payload for the health-check endpoint including real database connectivity status.
 */
public record HealthResponse(String status, String service, String database) {
}
