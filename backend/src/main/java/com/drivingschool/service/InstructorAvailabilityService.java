package com.drivingschool.service;

import com.drivingschool.dto.InstructorAvailabilityRequest;
import com.drivingschool.dto.InstructorAvailabilityResponse;
import com.drivingschool.dto.InstructorLeaveRequest;
import com.drivingschool.dto.InstructorLeaveResponse;
import com.drivingschool.entity.Instructor;
import com.drivingschool.entity.InstructorAvailability;
import com.drivingschool.entity.InstructorLeave;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.InstructorMapper;
import com.drivingschool.repository.InstructorAvailabilityRepository;
import com.drivingschool.repository.InstructorLeaveRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.util.SchedulingRules;
import com.drivingschool.util.TextNormalizer;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing weekly instructor availability windows and date-based leave blocks.
 */
@Service
public class InstructorAvailabilityService {

    private final InstructorService instructorService;
    private final InstructorAvailabilityRepository availabilityRepository;
    private final InstructorLeaveRepository leaveRepository;
    private final InstructorMapper instructorMapper;

    public InstructorAvailabilityService(
            InstructorService instructorService,
            InstructorAvailabilityRepository availabilityRepository,
            InstructorLeaveRepository leaveRepository,
            InstructorMapper instructorMapper
    ) {
        this.instructorService = instructorService;
        this.availabilityRepository = availabilityRepository;
        this.leaveRepository = leaveRepository;
        this.instructorMapper = instructorMapper;
    }

    @Transactional(readOnly = true)
    public List<InstructorAvailabilityResponse> getAvailability(
            Long instructorId,
            CustomUserDetails actor
    ) {
        Instructor instructor = instructorService.requireInstructor(instructorId);
        instructorService.enforceInstructorReadAccess(instructor, actor);
        return availabilityRepository.findByInstructorIdOrderByDayOfWeekAscStartTimeAsc(instructorId)
                .stream()
                .map(instructorMapper::toAvailabilityResponse)
                .toList();
    }

    @Transactional
    public InstructorAvailabilityResponse addAvailability(
            Long instructorId,
            InstructorAvailabilityRequest request
    ) {
        SchedulingRules.validateWithinSchoolHours(request.startTime(), request.endTime());
        Instructor instructor = instructorService.requireInstructor(instructorId);

        boolean active = request.active() == null || request.active();
        if (active && availabilityRepository.existsOverlappingWindow(
                instructorId,
                request.dayOfWeek(),
                request.startTime(),
                request.endTime(),
                null
        )) {
            throw new DuplicateRecordException(
                    "Availability window overlaps an existing active window for " + request.dayOfWeek()
            );
        }

        InstructorAvailability availability = new InstructorAvailability();
        availability.setInstructor(instructor);
        availability.setDayOfWeek(request.dayOfWeek());
        availability.setStartTime(request.startTime());
        availability.setEndTime(request.endTime());
        availability.setActive(active);

        return instructorMapper.toAvailabilityResponse(availabilityRepository.save(availability));
    }

    @Transactional
    public InstructorAvailabilityResponse updateAvailability(
            Long instructorId,
            Long availabilityId,
            InstructorAvailabilityRequest request
    ) {
        SchedulingRules.validateWithinSchoolHours(request.startTime(), request.endTime());
        instructorService.requireInstructor(instructorId);

        InstructorAvailability availability = availabilityRepository.findById(availabilityId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Instructor availability not found with id: " + availabilityId
                ));

        if (!availability.getInstructor().getId().equals(instructorId)) {
            throw new BusinessRuleException("Availability window does not belong to instructor " + instructorId);
        }

        boolean effectiveActive = request.active() != null ? request.active() : availability.isActive();
        if (effectiveActive && availabilityRepository.existsOverlappingWindow(
                instructorId,
                request.dayOfWeek(),
                request.startTime(),
                request.endTime(),
                availabilityId
        )) {
            throw new DuplicateRecordException(
                    "Availability window overlaps an existing active window for " + request.dayOfWeek()
            );
        }

        availability.setDayOfWeek(request.dayOfWeek());
        availability.setStartTime(request.startTime());
        availability.setEndTime(request.endTime());
        if (request.active() != null) {
            availability.setActive(request.active());
        }

        return instructorMapper.toAvailabilityResponse(availabilityRepository.save(availability));
    }

    @Transactional
    public void deleteAvailability(Long instructorId, Long availabilityId) {
        instructorService.requireInstructor(instructorId);
        InstructorAvailability availability = availabilityRepository.findById(availabilityId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Instructor availability not found with id: " + availabilityId
                ));
        if (!availability.getInstructor().getId().equals(instructorId)) {
            throw new BusinessRuleException("Availability window does not belong to instructor " + instructorId);
        }
        // Soft-deactivate instead of hard delete to preserve historical scheduling references.
        availability.setActive(false);
        availabilityRepository.save(availability);
    }

    @Transactional(readOnly = true)
    public List<InstructorLeaveResponse> getLeaves(Long instructorId, CustomUserDetails actor) {
        Instructor instructor = instructorService.requireInstructor(instructorId);
        instructorService.enforceInstructorReadAccess(instructor, actor);
        return leaveRepository.findByInstructorIdAndActiveTrueOrderByDateAsc(instructorId)
                .stream()
                .map(instructorMapper::toLeaveResponse)
                .toList();
    }

    @Transactional
    public InstructorLeaveResponse addLeave(Long instructorId, InstructorLeaveRequest request) {
        Instructor instructor = instructorService.requireInstructor(instructorId);
        if (leaveRepository.existsByInstructorIdAndDateAndActiveTrue(instructorId, request.date())) {
            throw new DuplicateRecordException("An active leave record already exists for this date.");
        }

        InstructorLeave leave = new InstructorLeave();
        leave.setInstructor(instructor);
        leave.setDate(request.date());
        leave.setReason(TextNormalizer.trimToNull(request.reason()));
        leave.setActive(true);

        return instructorMapper.toLeaveResponse(leaveRepository.save(leave));
    }

    @Transactional
    public void deleteLeave(Long instructorId, Long leaveId) {
        instructorService.requireInstructor(instructorId);
        InstructorLeave leave = leaveRepository.findById(leaveId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Instructor leave not found with id: " + leaveId
                ));
        if (!leave.getInstructor().getId().equals(instructorId)) {
            throw new BusinessRuleException("Leave record does not belong to instructor " + instructorId);
        }
        // Soft-deactivate instead of hard delete to preserve historical leave records.
        leave.setActive(false);
        leaveRepository.save(leave);
    }
}
