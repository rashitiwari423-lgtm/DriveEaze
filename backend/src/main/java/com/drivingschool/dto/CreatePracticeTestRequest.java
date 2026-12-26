package com.drivingschool.dto;

import com.drivingschool.entity.PracticeTestType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * Request payload for recording a practice test attempt; score is computed server-side.
 */
public record CreatePracticeTestRequest(
        @NotNull(message = "Test type is required")
        PracticeTestType testType,

        @NotNull(message = "Total questions is required")
        @Min(value = 1, message = "Total questions must be > 0")
        Integer totalQuestions,

        @NotNull(message = "Correct answers count is required")
        @Min(value = 0, message = "Correct answers must be >= 0")
        Integer correctAnswers
) {
}
