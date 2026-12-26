package com.drivingschool.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * Request payload for creating a driving-school learner profile.
 */
public record CreateLearnerRequest(
        Long userId,

        @NotBlank(message = "Full name is required")
        @Size(max = 120, message = "Full name must not exceed 120 characters")
        String fullName,

        @Email(message = "Please enter a valid email address")
        @Size(max = 150, message = "Email must not exceed 150 characters")
        String email,

        @NotBlank(message = "Phone is required")
        @Size(max = 20, message = "Phone must not exceed 20 characters")
        String phone,

        LocalDate dateOfBirth,

        @Size(max = 255, message = "Address must not exceed 255 characters")
        String address,

        @Size(max = 120, message = "Emergency contact must not exceed 120 characters")
        String emergencyContact,

        @Size(max = 40, message = "Vehicle preference must not exceed 40 characters")
        String vehiclePreference,

        @Size(max = 255, message = "Pickup location must not exceed 255 characters")
        String pickupLocation,

        @Size(max = 80, message = "Existing licence must not exceed 80 characters")
        String existingLicence
) {
}
