package com.drivingschool.dto;

import com.drivingschool.entity.PaymentMethod;
import com.drivingschool.entity.PaymentType;
import java.math.BigDecimal;
import java.time.LocalDate;

public record PaymentReceiptResponse(
        Long paymentId,
        String learnerName,
        String course,
        BigDecimal amount,
        PaymentMethod paymentMethod,
        PaymentType paymentType,
        LocalDate paymentDate,
        String transactionReference,
        BigDecimal totalPaid,
        BigDecimal remainingAmount
) {
}
