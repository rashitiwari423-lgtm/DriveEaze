package com.drivingschool.dto;

import com.drivingschool.entity.RtoTestStatus;
import com.drivingschool.entity.RtoTestType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;

public record CreateRtoTestRequest(
        @NotNull(message = "Learner id is required")
        Long learnerId,

        Long licenceId,

        @NotNull(message = "Test date is required")
        LocalDate testDate,

        LocalTime testTime,

        @NotNull(message = "Test type is required")
        RtoTestType testType,

        @NotBlank(message = "Test center is required")
        @Size(max = 150, message = "Test center must not exceed 150 characters")
        String testCenter,

        @Size(max = 80, message = "Booking reference must not exceed 80 characters")
        String bookingReference,

        RtoTestStatus status,

        @Size(max = 500, message = "Notes must not exceed 500 characters")
        String notes
) {
}
