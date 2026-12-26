package com.drivingschool.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Request payload for replacing the vehicle assigned to an affected lesson.
 */
public record ReplaceVehicleRequest(
        @NotNull(message = "Replacement vehicle ID is required")
        Long replacementVehicleId,

        @NotBlank(message = "Replacement reason is required")
        @Size(max = 255, message = "Reason must not exceed 255 characters")
        String reason
) {
}
