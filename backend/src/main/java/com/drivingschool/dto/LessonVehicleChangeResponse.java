package com.drivingschool.dto;

import java.time.Instant;

/**
 * Safe API response representation of an immutable lesson vehicle change record.
 */
public record LessonVehicleChangeResponse(
        Long id,
        Long lessonId,
        Long oldVehicleId,
        String oldVehicleNumber,
        Long newVehicleId,
        String newVehicleNumber,
        String reason,
        Long changedByUserId,
        String changedByName,
        Instant changedAt
) {
}
