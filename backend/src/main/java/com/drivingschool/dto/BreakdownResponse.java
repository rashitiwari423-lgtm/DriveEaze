package com.drivingschool.dto;

import com.drivingschool.entity.BreakdownSeverity;
import com.drivingschool.entity.BreakdownStatus;
import java.time.Instant;

/**
 * Safe API response representation of a VehicleBreakdown incident.
 */
public record BreakdownResponse(
        Long id,
        Long vehicleId,
        String vehicleNumber,
        Long reportedByUserId,
        String reportedByName,
        Instant reportedAt,
        String reason,
        BreakdownSeverity severity,
        BreakdownStatus status,
        Instant resolvedAt,
        Long resolvedByUserId
) {
}
