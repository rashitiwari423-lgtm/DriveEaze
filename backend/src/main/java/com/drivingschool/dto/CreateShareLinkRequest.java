package com.drivingschool.dto;

import jakarta.validation.constraints.Min;
import java.time.Instant;

public record CreateShareLinkRequest(
        Instant expiresAt,

        @Min(value = 1, message = "Expiry days must be at least 1")
        Integer expiryDays
) {
}
