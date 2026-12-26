package com.drivingschool.dto;

import com.drivingschool.entity.AttendanceStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Instructor feedback item derived from LessonProgress entries.
 */
public record LogbookFeedbackItem(
        Long progressId,
        Long lessonId,
        LocalDate lessonDate,
        String instructorName,
        int performanceRating,
        AttendanceStatus attendanceStatus,
        List<String> practicedTopics,
        List<String> improvementAreas,
        String instructorComment,
        Instant recordedAt
) {
}
