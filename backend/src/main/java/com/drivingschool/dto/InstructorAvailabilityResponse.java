package com.drivingschool.dto;

import java.time.DayOfWeek;
import java.time.LocalTime;

/**
 * Response payload representing a recurring instructor working window.
 */
public record InstructorAvailabilityResponse(
        Long id,
        Long instructorId,
        DayOfWeek dayOfWeek,
        LocalTime startTime,
        LocalTime endTime,
        boolean active
) {
}
