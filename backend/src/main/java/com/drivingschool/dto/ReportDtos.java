package com.drivingschool.dto;

import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.VehicleStatus;
import com.drivingschool.entity.VehicleType;
import java.math.BigDecimal;
import java.time.LocalTime;

/**
 * Compact report DTO records used by Phase 10 dashboard and reporting endpoints.
 */
public final class ReportDtos {

    private ReportDtos() {
    }

    public record TodayLessonItem(
            Long lessonId,
            Long learnerId,
            String learnerName,
            String instructorName,
            String vehicleNumber,
            LocalTime startTime,
            LocalTime endTime,
            LessonStatus status
    ) {
    }

    public record LearnerReport(
            long totalLearners,
            long activeLearners,
            long completedLearners,
            long inactiveLearners
    ) {
    }

    public record EnquiryReport(
            long totalEnquiries,
            long newEnquiries,
            long contactedEnquiries,
            long trialEnquiries,
            long enrolledEnquiries,
            long lostEnquiries,
            double conversionRate
    ) {
    }

    public record LessonReport(
            long totalLessons,
            long scheduledLessons,
            long completedLessons,
            long cancelledLessons,
            long completionCount
    ) {
    }

    public record PaymentReport(
            BigDecimal totalRevenue,
            BigDecimal paidAmount,
            BigDecimal pendingAmount,
            long numberOfPayments
    ) {
    }

    public record MonthlyRevenueItem(
            String month,
            BigDecimal revenue
    ) {
    }

    public record MonthlyExpenseItem(
            String month,
            BigDecimal expense
    ) {
    }

    public record CourseReportItem(
            Long courseId,
            String courseName,
            long totalEnrollments,
            long activeEnrollments,
            long completedEnrollments,
            BigDecimal revenue
    ) {
    }

    public record VehicleReportItem(
            Long vehicleId,
            String vehicleNumber,
            VehicleType type,
            VehicleStatus currentStatus,
            long totalLessons,
            long breakdownCount,
            long maintenanceCount
    ) {
    }

    public record LicenceReport(
            long activeLicences,
            long expiringLicences,
            long expiredLicences,
            long upcomingRtoTests,
            long passedTests,
            long failedTests
    ) {
    }

    public record FraudReport(
            long openAlerts,
            long reviewedAlerts,
            long resolvedAlerts,
            long dismissedAlerts,
            long highSeverityAlerts
    ) {
    }

    public record RtoPassRateReport(
            long firstAttemptTotal,
            long firstAttemptPassed,
            long firstAttemptFailed,
            double passRate
    ) {
    }
}
