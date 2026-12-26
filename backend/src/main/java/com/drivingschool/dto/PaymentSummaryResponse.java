package com.drivingschool.dto;

import java.math.BigDecimal;

public record PaymentSummaryResponse(
        Long enrollmentId,
        BigDecimal totalFee,
        BigDecimal paidAmount,
        BigDecimal remainingAmount
) {
}
