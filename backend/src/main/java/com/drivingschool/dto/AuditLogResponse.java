package com.drivingschool.dto;

import com.drivingschool.entity.AuditAction;
import java.time.Instant;

/**
 * Safe API response representation of an operational audit trail entry.
 */
public record AuditLogResponse(
        Long id,
        String actorLabel,
        AuditAction action,
        String entityType,
        Long entityId,
        Long lessonId,
        Long oldVehicleId,
        Long newVehicleId,
        String reason,
        String details,
        Instant createdAt
) {
}
