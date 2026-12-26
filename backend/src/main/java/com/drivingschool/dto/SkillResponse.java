package com.drivingschool.dto;

import com.drivingschool.entity.SkillVehicleType;

/**
 * Safe API response representation of a catalog Skill.
 */
public record SkillResponse(
        Long id,
        String name,
        SkillVehicleType vehicleType,
        String description,
        boolean active
) {
}
