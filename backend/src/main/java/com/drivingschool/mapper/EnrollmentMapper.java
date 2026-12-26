package com.drivingschool.mapper;

import com.drivingschool.dto.EnrollmentResponse;
import com.drivingschool.entity.Enrollment;
import org.springframework.stereotype.Component;

/**
 * Maps Enrollment entities to API response DTOs.
 */
@Component
public class EnrollmentMapper {

    public EnrollmentResponse toResponse(Enrollment enrollment) {
        return new EnrollmentResponse(
                enrollment.getId(),
                enrollment.getLearner().getId(),
                enrollment.getLearner().getFullName(),
                enrollment.getCourse().getId(),
                enrollment.getCourse().getName(),
                enrollment.getSourceEnquiry() != null ? enrollment.getSourceEnquiry().getId() : null,
                enrollment.getEnrollmentDate(),
                enrollment.getStartDate(),
                enrollment.getExpectedEndDate(),
                enrollment.getStatus(),
                enrollment.getTotalLessons(),
                enrollment.getCompletedLessons(),
                enrollment.getRemainingLessons(),
                enrollment.getAgreedFee(),
                enrollment.getCreatedAt(),
                enrollment.getUpdatedAt()
        );
    }
}
