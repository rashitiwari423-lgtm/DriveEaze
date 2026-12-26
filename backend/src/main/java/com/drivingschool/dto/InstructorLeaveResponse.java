package com.drivingschool.dto;

import java.time.LocalDate;

/**
 * Response payload representing an instructor leave record.
 */
public record InstructorLeaveResponse(
        Long id,
        Long instructorId,
        LocalDate date,
        String reason,
        boolean active
) {
}
