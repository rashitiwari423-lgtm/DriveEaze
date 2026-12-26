package com.drivingschool.dto;

import com.drivingschool.entity.RtoTestResult;
import com.drivingschool.entity.RtoTestStatus;
import com.drivingschool.entity.RtoTestType;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

public record RtoTestResponse(
        Long id,
        Long learnerId,
        String learnerName,
        Long licenceId,
        String licenceNumber,
        LocalDate testDate,
        LocalTime testTime,
        RtoTestType testType,
        String testCenter,
        String bookingReference,
        RtoTestStatus status,
        RtoTestResult result,
        int attemptNumber,
        Integer recommendedAdditionalLessons,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
}
