package com.drivingschool.dto;

import com.drivingschool.entity.InstructorSkill;
import com.drivingschool.entity.InstructorStatus;
import java.time.Instant;
import java.util.Set;

/**
 * Safe API response representation of a driving instructor.
 */
public record InstructorResponse(
        Long id,
        Long userId,
        String employeeCode,
        String fullName,
        String phone,
        int experienceYears,
        InstructorStatus status,
        boolean active,
        String preferredShift,
        Set<InstructorSkill> skills,
        Instant createdAt,
        Instant updatedAt
) {
}
