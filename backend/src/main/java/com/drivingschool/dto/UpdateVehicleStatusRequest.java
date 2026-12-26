package com.drivingschool.dto;

import com.drivingschool.entity.VehicleStatus;
import jakarta.validation.constraints.NotNull;

/**
 * Request payload for updating a vehicle's operational status.
 */
public record UpdateVehicleStatusRequest(
        @NotNull(message = "Status is required")
        VehicleStatus status
) {
}
