package com.drivingschool.dto;

import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.VehicleType;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Safe API response representation of a scheduled lesson.
 */
public record LessonResponse(
        Long id,
        Long learnerId,
        String learnerName,
        Long enrollmentId,
        Long courseId,
        String courseName,
        Long instructorId,
        String instructorName,
        Long vehicleId,
        String vehicleNumber,
        VehicleType vehicleType,
        LocalDate lessonDate,
        LocalTime startTime,
        LocalTime endTime,
        int durationMinutes,
        LessonStatus status,
        boolean pickupRequired,
        String pickupLocation,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
}
