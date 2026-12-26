package com.drivingschool.mapper;

import com.drivingschool.dto.EnquiryResponse;
import com.drivingschool.entity.Enquiry;
import org.springframework.stereotype.Component;

/**
 * Maps Enquiry entities to API response DTOs.
 */
@Component
public class EnquiryMapper {

    public EnquiryResponse toResponse(Enquiry enquiry) {
        return new EnquiryResponse(
                enquiry.getId(),
                enquiry.getName(),
                enquiry.getEmail(),
                enquiry.getPhone(),
                enquiry.getCourseInterested(),
                enquiry.getVehicleType(),
                enquiry.getPreferredTime(),
                enquiry.isPickupRequired(),
                enquiry.getSource(),
                enquiry.getStatus(),
                enquiry.getNotes(),
                enquiry.getFollowUpDate(),
                enquiry.getConvertedLearner() != null ? enquiry.getConvertedLearner().getId() : null,
                enquiry.getCreatedAt(),
                enquiry.getUpdatedAt()
        );
    }
}
