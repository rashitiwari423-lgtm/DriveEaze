package com.drivingschool.util;

import com.drivingschool.entity.InstructorSkill;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.MaintenanceStatus;
import com.drivingschool.entity.VehicleType;
import com.drivingschool.exception.BusinessRuleException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.EnumSet;
import java.util.Set;

/**
 * Centralized Phase 3 constants and course-to-vehicle/skill compatibility helpers.
 */
public final class SchedulingRules {

    public static final ZoneId SCHOOL_ZONE = ZoneId.of("Asia/Kolkata");
    public static final LocalTime SCHOOL_OPEN_TIME = LocalTime.of(6, 0);
    public static final LocalTime SCHOOL_CLOSE_TIME = LocalTime.of(20, 0);
    public static final int SLOT_STEP_MINUTES = 30;
    public static final String LOCK_TIMEOUT_MS = "3000";

    public static final Set<LessonStatus> OCCUPYING_LESSON_STATUSES =
            EnumSet.of(LessonStatus.SCHEDULED, LessonStatus.RESCHEDULED);

    public static final Set<LessonStatus> COUNTED_LESSON_STATUSES =
            EnumSet.of(LessonStatus.SCHEDULED, LessonStatus.RESCHEDULED, LessonStatus.COMPLETED);

    public static final Set<MaintenanceStatus> BLOCKING_MAINTENANCE_STATUSES =
            EnumSet.of(MaintenanceStatus.SCHEDULED, MaintenanceStatus.IN_PROGRESS);

    private SchedulingRules() {
    }

    public static VehicleType mapCourseVehicleType(String courseVehicleType) {
        if (courseVehicleType == null || courseVehicleType.isBlank()) {
            throw new BusinessRuleException("Course vehicle type is missing.");
        }
        String normalized = courseVehicleType.trim().toUpperCase();
        return switch (normalized) {
            case "CAR" -> VehicleType.CAR;
            case "TWO_WHEELER", "SCOOTER" -> VehicleType.SCOOTER;
            default -> throw new BusinessRuleException("Unsupported course vehicle type: " + courseVehicleType);
        };
    }

    public static InstructorSkill requiredSkillFor(VehicleType vehicleType) {
        return switch (vehicleType) {
            case CAR -> InstructorSkill.CAR;
            case SCOOTER -> InstructorSkill.TWO_WHEELER;
        };
    }

    public static void validateWithinSchoolHours(LocalTime startTime, LocalTime endTime) {
        if (startTime == null || endTime == null || !startTime.isBefore(endTime)) {
            throw new BusinessRuleException("Start time must be strictly before end time.");
        }
        if (startTime.isBefore(SCHOOL_OPEN_TIME) || endTime.isAfter(SCHOOL_CLOSE_TIME)) {
            throw new BusinessRuleException(
                    "Lessons and availability must fall within school operating hours (06:00 to 20:00)."
            );
        }
    }

    public static void validateNotInPast(LocalDate lessonDate, LocalTime startTime) {
        if (lessonDate == null || startTime == null) {
            throw new BusinessRuleException("Lesson date and start time are required.");
        }
        LocalDateTime requested = LocalDateTime.of(lessonDate, startTime);
        LocalDateTime nowInSchoolZone = LocalDateTime.now(SCHOOL_ZONE);
        if (requested.isBefore(nowInSchoolZone)) {
            throw new BusinessRuleException("Lessons cannot be scheduled in the past.");
        }
    }
}
