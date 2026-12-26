package com.drivingschool.dto;

/**
 * Authentication response returned on successful login.
 */
public record AuthResponse(
        String token,
        UserSummaryResponse user
) {
}
