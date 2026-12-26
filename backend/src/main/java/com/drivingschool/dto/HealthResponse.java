package com.drivingschool.dto;

/**
 * Response payload for the health-check endpoint.
 */
public record HealthResponse(String status, String service) {
}
