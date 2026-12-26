package com.drivingschool.dto;

import com.drivingschool.entity.LessonStatus;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Summary of an upcoming lesson impacted by a broken vehicle.
 */
public record AffectedLessonResponse(
        Long lessonId,
        Long learnerId,
        String learnerName,
        LocalDate lessonDate,
        LocalTime startTime,
        LocalTime endTime,
        Long instructorId,
        String instructorName,
        Long vehicleId,
        String vehicleNumber,
        LessonStatus status
) {
}
