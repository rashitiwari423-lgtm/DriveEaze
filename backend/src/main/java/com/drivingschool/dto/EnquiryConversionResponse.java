package com.drivingschool.dto;

/**
 * Atomic response returned after converting an enquiry into a learner and course enrollment.
 */
public record EnquiryConversionResponse(
        EnquiryResponse enquiry,
        LearnerResponse learner,
        EnrollmentResponse enrollment
) {
}
