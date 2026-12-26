package com.drivingschool.dto;

import com.drivingschool.entity.EnrollmentStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Safe API response representation of a learner enrollment.
 */
public record EnrollmentResponse(
        Long id,
        Long learnerId,
        String learnerName,
        Long courseId,
        String courseName,
        Long sourceEnquiryId,
        LocalDate enrollmentDate,
        LocalDate startDate,
        LocalDate expectedEndDate,
        EnrollmentStatus status,
        int totalLessons,
        int completedLessons,
        int remainingLessons,
        BigDecimal agreedFee,
        Instant createdAt,
        Instant updatedAt
) {
}
