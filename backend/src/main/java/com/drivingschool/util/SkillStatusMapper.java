package com.drivingschool.util;

import com.drivingschool.entity.SkillStatus;
import com.drivingschool.entity.SkillVehicleType;

/**
 * Centralized Phase 5 thresholds mapping scores (0-100) to SkillStatus and course vehicle types.
 */
public final class SkillStatusMapper {

    private SkillStatusMapper() {
    }

    public static SkillStatus fromScore(int score) {
        if (score < 25) {
            return SkillStatus.NOT_STARTED;
        }
        if (score < 50) {
            return SkillStatus.LEARNING;
        }
        if (score < 80) {
            return SkillStatus.IMPROVING;
        }
        return SkillStatus.CONFIDENT;
    }

    public static SkillVehicleType mapCourseVehicleType(String courseVehicleType) {
        if (courseVehicleType == null || courseVehicleType.isBlank()) {
            return SkillVehicleType.CAR;
        }
        String normalized = courseVehicleType.trim().toUpperCase();
        if ("TWO_WHEELER".equals(normalized) || "SCOOTER".equals(normalized)) {
            return SkillVehicleType.TWO_WHEELER;
        }
        return SkillVehicleType.CAR;
    }

    public static int ratingToSkillScore(int rating) {
        return switch (rating) {
            case 1 -> 20;
            case 2 -> 40;
            case 3 -> 60;
            case 4 -> 80;
            case 5 -> 95;
            default -> 50;
        };
    }
}
