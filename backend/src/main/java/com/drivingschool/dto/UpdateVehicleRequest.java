package com.drivingschool.dto;

import com.drivingschool.entity.VehicleType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Request payload for updating a training vehicle's details.
 */
public record UpdateVehicleRequest(
        @NotBlank(message = "Vehicle number is required")
        @Size(max = 30, message = "Vehicle number must not exceed 30 characters")
        String vehicleNumber,

        @NotBlank(message = "Model is required")
        @Size(max = 120, message = "Model must not exceed 120 characters")
        String model,

        @NotNull(message = "Vehicle type is required")
        VehicleType vehicleType,

        @NotBlank(message = "Fuel type is required")
        @Size(max = 30, message = "Fuel type must not exceed 30 characters")
        String fuelType
) {
}
