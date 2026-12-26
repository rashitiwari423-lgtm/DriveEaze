package com.drivingschool.dto;

import com.drivingschool.entity.InstructorSkill;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.Set;

/**
 * Request payload for updating an instructor profile and capabilities.
 */
public record UpdateInstructorRequest(
        Long userId,

        @NotBlank(message = "Employee code is required")
        @Size(max = 40, message = "Employee code must not exceed 40 characters")
        String employeeCode,

        @NotBlank(message = "Full name is required")
        @Size(max = 120, message = "Full name must not exceed 120 characters")
        String fullName,

        @NotBlank(message = "Phone is required")
        @Size(max = 20, message = "Phone must not exceed 20 characters")
        String phone,

        @Min(value = 0, message = "Experience years must be >= 0")
        Integer experienceYears,

        @Size(max = 60, message = "Preferred shift must not exceed 60 characters")
        String preferredShift,

        @NotEmpty(message = "At least one instructor skill is required")
        Set<InstructorSkill> skills
) {
}
