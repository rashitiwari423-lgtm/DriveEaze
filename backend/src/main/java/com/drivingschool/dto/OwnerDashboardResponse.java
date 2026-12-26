package com.drivingschool.dto;

import java.math.BigDecimal;

public record OwnerDashboardResponse(
        long totalLearners,
        long activeLearners,
        long newEnquiries,
        long todayLessons,
        long completedLessons,
        BigDecimal pendingPayments,
        BigDecimal monthlyRevenue,
        BigDecimal monthlyExpenses,
        long expiringLicences,
        long vehicleAlerts,
        long fraudAlerts
) {
}
