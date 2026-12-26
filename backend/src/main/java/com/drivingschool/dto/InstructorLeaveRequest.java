package com.drivingschool.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * Request payload for marking an instructor leave date.
 */
public record InstructorLeaveRequest(
        @NotNull(message = "Leave date is required")
        LocalDate date,

        @Size(max = 255, message = "Reason must not exceed 255 characters")
        String reason
) {
}
