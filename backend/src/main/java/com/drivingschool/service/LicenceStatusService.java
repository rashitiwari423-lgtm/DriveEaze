package com.drivingschool.service;

import com.drivingschool.entity.LearnerLicence;
import com.drivingschool.entity.LicenceStatus;
import com.drivingschool.entity.LicenceType;
import com.drivingschool.entity.RtoTestType;
import com.drivingschool.exception.BusinessRuleException;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Centralized rules for licence eligibility dates, automatic status calculation, and RTO test eligibility.
 */
@Service
public class LicenceStatusService {

    private final int waitingPeriodDays;
    private final int expiringWarningDays;

    public LicenceStatusService(
            @Value("${app.licence.waiting-period-days:30}") int waitingPeriodDays,
            @Value("${app.licence.expiring-warning-days:30}") int expiringWarningDays
    ) {
        this.waitingPeriodDays = waitingPeriodDays;
        this.expiringWarningDays = expiringWarningDays;
    }

    public int getExpiringWarningDays() {
        return expiringWarningDays;
    }

    public LocalDate resolveEligibilityDate(
            LocalDate issueDate,
            LocalDate expiryDate,
            LocalDate requestedEligibilityDate
    ) {
        if (!expiryDate.isAfter(issueDate)) {
            throw new BusinessRuleException("Licence expiry date must be after issue date.");
        }
        LocalDate eligibilityDate = requestedEligibilityDate != null
                ? requestedEligibilityDate
                : issueDate.plusDays(waitingPeriodDays);

        if (eligibilityDate.isBefore(issueDate)) {
            throw new BusinessRuleException("Eligibility date cannot be earlier than issue date.");
        }
        return eligibilityDate;
    }

    public LicenceStatus computeStatus(LearnerLicence licence, LocalDate today) {
        if (licence.getStatus() == LicenceStatus.CANCELLED) {
            return LicenceStatus.CANCELLED;
        }
        if (licence.getExpiryDate().isBefore(today)) {
            return LicenceStatus.EXPIRED;
        }
        if (!licence.getExpiryDate().isAfter(today.plusDays(expiringWarningDays))) {
            return LicenceStatus.EXPIRING;
        }
        return LicenceStatus.ACTIVE;
    }

    public long daysUntilExpiry(LocalDate expiryDate, LocalDate today) {
        return ChronoUnit.DAYS.between(today, expiryDate);
    }

    public boolean isEligibleForTest(LearnerLicence licence, LocalDate today) {
        LicenceStatus effective = computeStatus(licence, today);
        return effective != LicenceStatus.CANCELLED
                && effective != LicenceStatus.EXPIRED
                && !today.isBefore(licence.getEligibilityDate());
    }

    public void validateBookingEligibility(
            LearnerLicence licence,
            RtoTestType testType,
            LocalDate testDate
    ) {
        LocalDate today = LocalDate.now();
        LicenceStatus effectiveNow = computeStatus(licence, today);

        if (effectiveNow == LicenceStatus.CANCELLED) {
            throw new BusinessRuleException("Cannot book RTO test with a cancelled learner's licence.");
        }
        if (effectiveNow == LicenceStatus.EXPIRED || licence.getExpiryDate().isBefore(testDate)) {
            throw new BusinessRuleException("Learner's licence is expired or expires before the requested test date.");
        }
        if (today.isBefore(licence.getEligibilityDate()) || testDate.isBefore(licence.getEligibilityDate())) {
            throw new BusinessRuleException("Learner is not yet eligible for the driving test.");
        }
        if (!isTestTypeAllowed(licence.getLicenceType(), testType)) {
            throw new BusinessRuleException(
                    "Test type " + testType + " does not match learner licence type " + licence.getLicenceType() + "."
            );
        }
    }

    private boolean isTestTypeAllowed(LicenceType licenceType, RtoTestType testType) {
        return switch (licenceType) {
            case BOTH -> true;
            case LEARNER_CAR -> testType == RtoTestType.CAR_DRIVING_TEST;
            case LEARNER_TWO_WHEELER -> testType == RtoTestType.TWO_WHEELER_TEST;
        };
    }
}
