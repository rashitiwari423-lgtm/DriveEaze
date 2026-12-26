package com.drivingschool.mapper;

import com.drivingschool.dto.InstructorAvailabilityResponse;
import com.drivingschool.dto.InstructorLeaveResponse;
import com.drivingschool.dto.InstructorResponse;
import com.drivingschool.entity.Instructor;
import com.drivingschool.entity.InstructorAvailability;
import com.drivingschool.entity.InstructorLeave;
import java.util.EnumSet;
import org.springframework.stereotype.Component;

/**
 * Maps Instructor, InstructorAvailability, and InstructorLeave entities to DTOs.
 */
@Component
public class InstructorMapper {

    public InstructorResponse toResponse(Instructor instructor) {
        return new InstructorResponse(
                instructor.getId(),
                instructor.getUser() != null ? instructor.getUser().getId() : null,
                instructor.getEmployeeCode(),
                instructor.getFullName(),
                instructor.getPhone(),
                instructor.getExperienceYears(),
                instructor.getStatus(),
                instructor.isActive(),
                instructor.getPreferredShift(),
                instructor.getSkills().isEmpty() ? EnumSet.noneOf(com.drivingschool.entity.InstructorSkill.class)
                        : EnumSet.copyOf(instructor.getSkills()),
                instructor.getCreatedAt(),
                instructor.getUpdatedAt()
        );
    }

    public InstructorAvailabilityResponse toAvailabilityResponse(InstructorAvailability availability) {
        return new InstructorAvailabilityResponse(
                availability.getId(),
                availability.getInstructor().getId(),
                availability.getDayOfWeek(),
                availability.getStartTime(),
                availability.getEndTime(),
                availability.isActive()
        );
    }

    public InstructorLeaveResponse toLeaveResponse(InstructorLeave leave) {
        return new InstructorLeaveResponse(
                leave.getId(),
                leave.getInstructor().getId(),
                leave.getDate(),
                leave.getReason(),
                leave.isActive()
        );
    }
}
