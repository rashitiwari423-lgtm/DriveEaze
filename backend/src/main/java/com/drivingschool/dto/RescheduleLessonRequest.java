package com.drivingschool.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Request payload for rescheduling an existing lesson with full conflict re-validation.
 */
public record RescheduleLessonRequest(
        @NotNull(message = "Lesson date is required")
        LocalDate lessonDate,

        @NotNull(message = "Start time is required")
        LocalTime startTime,

        LocalTime endTime,

        Long instructorId,

        Long vehicleId,

        Boolean pickupRequired,

        @Size(max = 255, message = "Pickup location must not exceed 255 characters")
        String pickupLocation,

        @Size(max = 500, message = "Notes must not exceed 500 characters")
        String notes
) {
}
