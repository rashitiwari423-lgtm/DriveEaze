package com.drivingschool.dto;

import com.drivingschool.entity.EnquiryStatus;
import jakarta.validation.constraints.NotNull;

/**
 * Request payload for transitioning an enquiry status.
 */
public record UpdateEnquiryStatusRequest(
        @NotNull(message = "Status is required")
        EnquiryStatus status
) {
}
