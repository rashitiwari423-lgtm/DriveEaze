package com.drivingschool.dto;

import com.drivingschool.entity.AttendanceStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Request payload for updating an existing lesson progress record without duplicating it.
 */
public record UpdateLessonProgressRequest(
        @NotNull(message = "Performance rating is required")
        @Min(value = 1, message = "Performance rating must be between 1 and 5")
        @Max(value = 5, message = "Performance rating must be between 1 and 5")
        Integer performanceRating,

        @NotNull(message = "Attendance status is required")
        AttendanceStatus attendanceStatus,

        List<String> practicedTopics,

        List<String> improvementAreas,

        @Size(max = 1000, message = "Instructor comment must not exceed 1000 characters")
        String instructorComment
) {
}
