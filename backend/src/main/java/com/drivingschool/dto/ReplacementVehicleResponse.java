package com.drivingschool.dto;

import com.drivingschool.entity.VehicleType;

/**
 * Candidate replacement vehicle eligible to cover a specific lesson slot.
 */
public record ReplacementVehicleResponse(
        Long vehicleId,
        String vehicleNumber,
        String model,
        VehicleType vehicleType
) {
}
