package com.drivingschool.dto;

import com.drivingschool.entity.VehicleStatus;
import com.drivingschool.entity.VehicleType;
import java.time.Instant;

/**
 * Safe API response representation of a training vehicle.
 */
public record VehicleResponse(
        Long id,
        String vehicleNumber,
        String model,
        VehicleType vehicleType,
        String fuelType,
        VehicleStatus status,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
}
