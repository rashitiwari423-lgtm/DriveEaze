package com.drivingschool.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record FreezeRequest(
        @NotBlank(message = "Freeze reason is required")
        @Size(max = 255, message = "Reason must not exceed 255 characters")
        String reason,

        LocalDate startDate,

        LocalDate endDate
) {
}
