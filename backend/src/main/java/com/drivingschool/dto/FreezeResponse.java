package com.drivingschool.dto;

import com.drivingschool.entity.EnrollmentStatus;
import com.drivingschool.entity.FreezeStatus;
import java.time.Instant;
import java.time.LocalDate;

public record FreezeResponse(
        Long id,
        Long enrollmentId,
        EnrollmentStatus enrollmentStatus,
        String reason,
        LocalDate startDate,
        LocalDate endDate,
        FreezeStatus status,
        Instant requestedAt,
        Instant approvedAt,
        Instant resumedAt
) {
}
