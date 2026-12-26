package com.drivingschool.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Request payload for converting an enquiry into a learner profile and course enrollment.
 */
public record ConvertEnquiryRequest(
        @NotNull(message = "Course ID is required")
        Long courseId,

        Long existingLearnerId,

        Long userId,

        LocalDate dateOfBirth,

        @Size(max = 255, message = "Address must not exceed 255 characters")
        String address,

        @Size(max = 120, message = "Emergency contact must not exceed 120 characters")
        String emergencyContact,

        @Size(max = 255, message = "Pickup location must not exceed 255 characters")
        String pickupLocation,

        @Size(max = 80, message = "Existing licence must not exceed 80 characters")
        String existingLicence,

        LocalDate startDate,

        LocalDate expectedEndDate,

        @DecimalMin(value = "0.0", inclusive = true, message = "Agreed fee must be >= 0")
        BigDecimal agreedFee
) {
}
