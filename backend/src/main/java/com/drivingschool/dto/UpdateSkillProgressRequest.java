package com.drivingschool.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Request payload for instructors/admins to update a learner's skill score and comment.
 */
public record UpdateSkillProgressRequest(
        @NotNull(message = "Score is required")
        @Min(value = 0, message = "Score must be between 0 and 100")
        @Max(value = 100, message = "Score must be between 0 and 100")
        Integer score,

        @Size(max = 500, message = "Instructor comment must not exceed 500 characters")
        String instructorComment
) {
}
