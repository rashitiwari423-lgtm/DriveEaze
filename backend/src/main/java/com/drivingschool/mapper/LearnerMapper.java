package com.drivingschool.mapper;

import com.drivingschool.dto.LearnerResponse;
import com.drivingschool.entity.Learner;
import org.springframework.stereotype.Component;

/**
 * Maps Learner entities to API response DTOs.
 */
@Component
public class LearnerMapper {

    public LearnerResponse toResponse(Learner learner) {
        return new LearnerResponse(
                learner.getId(),
                learner.getUser() != null ? learner.getUser().getId() : null,
                learner.getFullName(),
                learner.getEmail(),
                learner.getPhone(),
                learner.getDateOfBirth(),
                learner.getAddress(),
                learner.getEmergencyContact(),
                learner.getVehiclePreference(),
                learner.getPickupLocation(),
                learner.getExistingLicence(),
                learner.isActive(),
                learner.getCreatedAt(),
                learner.getUpdatedAt()
        );
    }
}
