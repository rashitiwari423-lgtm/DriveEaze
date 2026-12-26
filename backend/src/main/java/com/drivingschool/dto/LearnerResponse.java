package com.drivingschool.dto;

import java.time.Instant;
import java.time.LocalDate;

/**
 * Safe API response representation of a Learner profile.
 */
public record LearnerResponse(
        Long id,
        Long userId,
        String fullName,
        String email,
        String phone,
        LocalDate dateOfBirth,
        String address,
        String emergencyContact,
        String vehiclePreference,
        String pickupLocation,
        String existingLicence,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
}
