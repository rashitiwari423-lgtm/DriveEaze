package com.drivingschool.dto;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Safe API response representation of a driving course.
 */
public record CourseResponse(
        Long id,
        String name,
        String description,
        String vehicleType,
        BigDecimal price,
        int totalLessons,
        int lessonDurationMinutes,
        int theoryClasses,
        int simulatorSessions,
        boolean licenceServiceIncluded,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
}
