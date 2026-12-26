package com.drivingschool.dto;

import com.drivingschool.entity.SkillStatus;
import com.drivingschool.entity.SkillVehicleType;
import java.time.Instant;

/**
 * Safe API response representation of a learner's score and status on a Skill.
 */
public record LearnerSkillProgressResponse(
        Long skillId,
        String skillName,
        SkillVehicleType vehicleType,
        SkillStatus status,
        int score,
        String instructorComment,
        Instant lastUpdatedAt
) {
}
