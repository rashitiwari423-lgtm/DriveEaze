package com.drivingschool.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request payload for marking a lesson when no compatible replacement vehicle is available.
 */
public record MarkReplacementUnavailableRequest(
        @NotBlank(message = "Reason is required")
        @Size(max = 255, message = "Reason must not exceed 255 characters")
        String reason
) {
}
