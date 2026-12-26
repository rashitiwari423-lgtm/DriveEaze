package com.drivingschool.dto;

import com.drivingschool.entity.EnquirySource;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * Payload for updating an existing driving-school enquiry.
 */
public record UpdateEnquiryRequest(
        @NotBlank(message = "Name is required")
        @Size(max = 120, message = "Name must not exceed 120 characters")
        String name,

        @Email(message = "Please enter a valid email address")
        @Size(max = 150, message = "Email must not exceed 150 characters")
        String email,

        @NotBlank(message = "Phone is required")
        @Size(max = 20, message = "Phone must not exceed 20 characters")
        String phone,

        @NotBlank(message = "Interested course is required")
        @Size(max = 120, message = "Course interested must not exceed 120 characters")
        String courseInterested,

        @Size(max = 40, message = "Vehicle type must not exceed 40 characters")
        String vehicleType,

        @Size(max = 80, message = "Preferred time must not exceed 80 characters")
        String preferredTime,

        Boolean pickupRequired,

        EnquirySource source,

        String notes,

        LocalDate followUpDate
) {
}
