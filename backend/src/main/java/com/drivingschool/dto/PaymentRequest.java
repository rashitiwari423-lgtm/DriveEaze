package com.drivingschool.dto;

import com.drivingschool.entity.PaymentMethod;
import com.drivingschool.entity.PaymentType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record PaymentRequest(
        @NotNull(message = "Learner id is required")
        Long learnerId,

        @NotNull(message = "Enrollment id is required")
        Long enrollmentId,

        @NotNull(message = "Payment amount is required")
        @DecimalMin(value = "0.01", message = "Payment amount must be greater than 0")
        BigDecimal amount,

        @NotNull(message = "Payment method is required")
        PaymentMethod paymentMethod,

        @NotNull(message = "Payment type is required")
        PaymentType paymentType,

        @Size(max = 120, message = "Transaction reference must not exceed 120 characters")
        String transactionReference,

        LocalDate paymentDate,

        @Size(max = 500, message = "Notes must not exceed 500 characters")
        String notes
) {
}
