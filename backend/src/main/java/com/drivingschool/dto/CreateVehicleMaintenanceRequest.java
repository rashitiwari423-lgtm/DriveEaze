package com.drivingschool.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

/**
 * Request payload for creating a maintenance unavailability window for a vehicle.
 */
public record CreateVehicleMaintenanceRequest(
        @NotNull(message = "Maintenance start date/time is required")
        LocalDateTime startDateTime,

        @NotNull(message = "Maintenance end date/time is required")
        LocalDateTime endDateTime,

        @Size(max = 255, message = "Reason must not exceed 255 characters")
        String reason
) {
}
