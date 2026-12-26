package com.drivingschool.dto;

import jakarta.validation.constraints.NotNull;

/**
 * Reusable payload for activating or deactivating entities such as learners and courses.
 */
public record UpdateActiveStatusRequest(
        @NotNull(message = "Active flag is required")
        Boolean active
) {
}
