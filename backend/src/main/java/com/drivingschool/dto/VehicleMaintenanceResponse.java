package com.drivingschool.dto;

import com.drivingschool.entity.MaintenanceStatus;
import java.time.LocalDateTime;

/**
 * Safe API response representation of a vehicle maintenance record.
 */
public record VehicleMaintenanceResponse(
        Long id,
        Long vehicleId,
        LocalDateTime startDateTime,
        LocalDateTime endDateTime,
        String reason,
        MaintenanceStatus status
) {
}
