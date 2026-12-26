package com.drivingschool.dto;

import com.drivingschool.entity.RtoTestResult;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateRtoResultRequest(
        @NotNull(message = "Test result is required")
        RtoTestResult result,

        @Min(value = 0, message = "Recommended additional lessons must be >= 0")
        Integer recommendedAdditionalLessons,

        @Size(max = 500, message = "Notes must not exceed 500 characters")
        String notes
) {
}
