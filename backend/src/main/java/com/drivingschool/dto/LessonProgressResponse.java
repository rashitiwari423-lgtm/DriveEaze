package com.drivingschool.dto;

import com.drivingschool.entity.AttendanceStatus;
import com.drivingschool.entity.LessonStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Safe API response representation of a LessonProgress record including lesson context.
 */
public record LessonProgressResponse(
        Long id,
        Long lessonId,
        LocalDate lessonDate,
        LocalTime startTime,
        LocalTime endTime,
        LessonStatus lessonStatus,
        Long learnerId,
        String learnerName,
        Long instructorId,
        String instructorName,
        int performanceRating,
        AttendanceStatus attendanceStatus,
        List<String> practicedTopics,
        List<String> improvementAreas,
        String instructorComment,
        Instant createdAt,
        Instant updatedAt
) {
}
