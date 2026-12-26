package com.drivingschool.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/**
 * Request payload for creating a configurable driving course.
 */
public record CreateCourseRequest(
        @NotBlank(message = "Course name is required")
        @Size(max = 120, message = "Course name must not exceed 120 characters")
        String name,

        @Size(max = 500, message = "Description must not exceed 500 characters")
        String description,

        @NotBlank(message = "Vehicle type is required")
        @Size(max = 40, message = "Vehicle type must not exceed 40 characters")
        String vehicleType,

        @NotNull(message = "Price is required")
        @DecimalMin(value = "0.0", inclusive = true, message = "Price must be >= 0")
        BigDecimal price,

        @NotNull(message = "Total lessons is required")
        @Min(value = 1, message = "Total lessons must be > 0")
        Integer totalLessons,

        @NotNull(message = "Lesson duration is required")
        @Min(value = 1, message = "Lesson duration must be > 0")
        Integer lessonDurationMinutes,

        @Min(value = 0, message = "Theory classes must be >= 0")
        Integer theoryClasses,

        @Min(value = 0, message = "Simulator sessions must be >= 0")
        Integer simulatorSessions,

        Boolean licenceServiceIncluded
) {
}
