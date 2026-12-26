package com.drivingschool.dto;

import com.drivingschool.entity.EnrollmentStatus;
import jakarta.validation.constraints.DecimalMin;
import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Request payload for updating enrollment dates, approved fee, or non-freeze status.
 */
public record UpdateEnrollmentRequest(
        LocalDate startDate,

        LocalDate expectedEndDate,

        @DecimalMin(value = "0.0", inclusive = true, message = "Agreed fee must be >= 0")
        BigDecimal agreedFee,

        EnrollmentStatus status
) {
}
