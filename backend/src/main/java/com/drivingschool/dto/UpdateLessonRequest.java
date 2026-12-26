package com.drivingschool.dto;

import jakarta.validation.constraints.Size;

/**
 * Request payload for updating non-slot details on a scheduled lesson (pickup & notes).
 */
public record UpdateLessonRequest(
        Boolean pickupRequired,

        @Size(max = 255, message = "Pickup location must not exceed 255 characters")
        String pickupLocation,

        @Size(max = 500, message = "Notes must not exceed 500 characters")
        String notes
) {
}
