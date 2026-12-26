package com.drivingschool.dto;

import com.drivingschool.entity.InstructorStatus;
import jakarta.validation.constraints.NotNull;

/**
 * Request payload for updating an instructor's operational status.
 */
public record UpdateInstructorStatusRequest(
        @NotNull(message = "Status is required")
        InstructorStatus status
) {
}
