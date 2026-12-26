package com.drivingschool.dto;

import com.drivingschool.entity.LicenceStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateLicenceStatusRequest(
        @NotNull(message = "Licence status is required")
        LicenceStatus status
) {
}
