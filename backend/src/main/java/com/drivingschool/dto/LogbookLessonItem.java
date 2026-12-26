package com.drivingschool.dto;

import com.drivingschool.entity.AttendanceStatus;
import com.drivingschool.entity.LessonStatus;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Lesson entry item included inside a learner's digital logbook.
 */
public record LogbookLessonItem(
        Long lessonId,
        LocalDate lessonDate,
        LocalTime startTime,
        LocalTime endTime,
        String instructorName,
        String vehicleNumber,
        LessonStatus status,
        AttendanceStatus attendanceStatus,
        Integer performanceRating,
        List<String> practicedTopics,
        List<String> improvementAreas,
        String instructorComment
) {
}
