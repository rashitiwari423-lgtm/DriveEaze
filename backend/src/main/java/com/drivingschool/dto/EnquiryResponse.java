package com.drivingschool.dto;

import com.drivingschool.entity.EnquirySource;
import com.drivingschool.entity.EnquiryStatus;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Safe API response representation of an Enquiry.
 */
public record EnquiryResponse(
        Long id,
        String name,
        String email,
        String phone,
        String courseInterested,
        String vehicleType,
        String preferredTime,
        boolean pickupRequired,
        EnquirySource source,
        EnquiryStatus status,
        String notes,
        LocalDate followUpDate,
        Long convertedLearnerId,
        Instant createdAt,
        Instant updatedAt
) {
}
