package com.drivingschool.dto;

import com.drivingschool.entity.LicenceStatus;
import com.drivingschool.entity.LicenceType;
import java.time.Instant;
import java.time.LocalDate;

public record LicenceResponse(
        Long id,
        Long learnerId,
        String learnerName,
        String licenceNumber,
        LocalDate issueDate,
        LocalDate expiryDate,
        LocalDate eligibilityDate,
        LicenceType licenceType,
        LicenceStatus status,
        long daysUntilExpiry,
        boolean eligibleForTest,
        Instant createdAt,
        Instant updatedAt
) {
}
