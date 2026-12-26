package com.drivingschool.dto;

import com.drivingschool.entity.LicenceStatus;
import com.drivingschool.entity.LicenceType;
import java.time.LocalDate;

public record ExpiringLicenceResponse(
        Long licenceId,
        Long learnerId,
        String learnerName,
        String phone,
        String licenceNumber,
        LicenceType licenceType,
        LocalDate expiryDate,
        long daysUntilExpiry,
        LicenceStatus status
) {
}
