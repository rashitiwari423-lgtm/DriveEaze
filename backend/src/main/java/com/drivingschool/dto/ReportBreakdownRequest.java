package com.drivingschool.dto;

import com.drivingschool.entity.BreakdownSeverity;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Request payload for reporting a vehicle breakdown.
 */
public record ReportBreakdownRequest(
        @NotBlank(message = "Breakdown reason is required")
        @Size(max = 255, message = "Reason must not exceed 255 characters")
        String reason,

        @NotNull(message = "Severity is required")
        BreakdownSeverity severity
) {
}
