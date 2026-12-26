package com.drivingschool.dto;

import com.drivingschool.entity.ExpenseCategory;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record ExpenseResponse(
        Long id,
        ExpenseCategory category,
        BigDecimal amount,
        String description,
        LocalDate expenseDate,
        Instant createdAt
) {
}
