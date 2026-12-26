package com.drivingschool.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Request payload for scheduling a new practical driving lesson.
 */
public record CreateLessonRequest(
        @NotNull(message = "Enrollment ID is required")
        Long enrollmentId,

        @NotNull(message = "Instructor ID is required")
        Long instructorId,

        @NotNull(message = "Vehicle ID is required")
        Long vehicleId,

        @NotNull(message = "Lesson date is required")
        LocalDate lessonDate,

        @NotNull(message = "Start time is required")
        LocalTime startTime,

        LocalTime endTime,

        Boolean pickupRequired,

        @Size(max = 255, message = "Pickup location must not exceed 255 characters")
        String pickupLocation,

        @Size(max = 500, message = "Notes must not exceed 500 characters")
        String notes
) {
}
