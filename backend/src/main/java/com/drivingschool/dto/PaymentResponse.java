package com.drivingschool.dto;

import com.drivingschool.entity.PaymentMethod;
import com.drivingschool.entity.PaymentType;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record PaymentResponse(
        Long id,
        Long learnerId,
        String learnerName,
        Long enrollmentId,
        String courseName,
        BigDecimal amount,
        PaymentMethod paymentMethod,
        PaymentType paymentType,
        String transactionReference,
        LocalDate paymentDate,
        String notes,
        Instant createdAt
) {
}
