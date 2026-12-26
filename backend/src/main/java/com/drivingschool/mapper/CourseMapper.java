package com.drivingschool.mapper;

import com.drivingschool.dto.CourseResponse;
import com.drivingschool.entity.Course;
import org.springframework.stereotype.Component;

/**
 * Maps Course entities to API response DTOs.
 */
@Component
public class CourseMapper {

    public CourseResponse toResponse(Course course) {
        return new CourseResponse(
                course.getId(),
                course.getName(),
                course.getDescription(),
                course.getVehicleType(),
                course.getPrice(),
                course.getTotalLessons(),
                course.getLessonDurationMinutes(),
                course.getTheoryClasses(),
                course.getSimulatorSessions(),
                course.isLicenceServiceIncluded(),
                course.isActive(),
                course.getCreatedAt(),
                course.getUpdatedAt()
        );
    }
}
