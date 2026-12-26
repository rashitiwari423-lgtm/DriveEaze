package com.drivingschool.dto;

import com.drivingschool.entity.LicenceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record CreateLicenceRequest(
        @NotNull(message = "Learner id is required")
        Long learnerId,

        @NotBlank(message = "Licence number is required")
        @Size(min = 5, max = 60, message = "Licence number must be between 5 and 60 characters")
        String licenceNumber,

        @NotNull(message = "Issue date is required")
        LocalDate issueDate,

        @NotNull(message = "Expiry date is required")
        LocalDate expiryDate,

        LocalDate eligibilityDate,

        @NotNull(message = "Licence type is required")
        LicenceType licenceType
) {
}
