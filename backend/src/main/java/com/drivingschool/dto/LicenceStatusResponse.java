package com.drivingschool.dto;

import com.drivingschool.entity.LicenceStatus;
import com.drivingschool.entity.LicenceType;
import com.drivingschool.entity.RtoTestResult;
import java.time.LocalDate;

public record LicenceStatusResponse(
        Long learnerId,
        String learnerName,
        boolean hasLicence,
        Long licenceId,
        String licenceNumber,
        LicenceType licenceType,
        LicenceStatus status,
        LocalDate issueDate,
        LocalDate expiryDate,
        LocalDate eligibilityDate,
        boolean eligibleForTest,
        Long daysUntilExpiry,
        int totalAttempts,
        RtoTestResult latestTestResult,
        boolean drivingTestPassed
) {
}
