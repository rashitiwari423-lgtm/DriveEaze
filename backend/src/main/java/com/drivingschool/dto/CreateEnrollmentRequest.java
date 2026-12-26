package com.drivingschool.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Request payload for creating a learner course enrollment.
 */
public record CreateEnrollmentRequest(
        @NotNull(message = "Learner ID is required")
        Long learnerId,

        @NotNull(message = "Course ID is required")
        Long courseId,

        Long sourceEnquiryId,

        LocalDate enrollmentDate,

        LocalDate startDate,

        LocalDate expectedEndDate,

        @DecimalMin(value = "0.0", inclusive = true, message = "Agreed fee must be >= 0")
        BigDecimal agreedFee
) {
}
