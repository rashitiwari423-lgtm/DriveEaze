package com.drivingschool.mapper;

import com.drivingschool.dto.LessonResponse;
import com.drivingschool.entity.Lesson;
import org.springframework.stereotype.Component;

/**
 * Maps Lesson entities to safe API DTOs.
 */
@Component
public class LessonMapper {

    public LessonResponse toResponse(Lesson lesson) {
        return new LessonResponse(
                lesson.getId(),
                lesson.getLearner().getId(),
                lesson.getLearner().getFullName(),
                lesson.getEnrollment().getId(),
                lesson.getEnrollment().getCourse().getId(),
                lesson.getEnrollment().getCourse().getName(),
                lesson.getInstructor().getId(),
                lesson.getInstructor().getFullName(),
                lesson.getVehicle().getId(),
                lesson.getVehicle().getVehicleNumber(),
                lesson.getVehicle().getVehicleType(),
                lesson.getLessonDate(),
                lesson.getStartTime(),
                lesson.getEndTime(),
                lesson.getDurationMinutes(),
                lesson.getStatus(),
                lesson.isPickupRequired(),
                lesson.getPickupLocation(),
                lesson.getNotes(),
                lesson.getCreatedAt(),
                lesson.getUpdatedAt()
        );
    }
}
