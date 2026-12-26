package com.drivingschool.service;

import com.drivingschool.dto.FreezeRequest;
import com.drivingschool.dto.FreezeResponse;
import com.drivingschool.entity.CourseFreeze;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.EnrollmentStatus;
import com.drivingschool.entity.FreezeStatus;
import com.drivingschool.entity.Role;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.repository.CourseFreezeRepository;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.security.LearnerAccessPolicy;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service handling course freeze requests, approval/rejection, and resuming frozen enrollments.
 */
@Service
public class CourseFreezeService {

    private static final List<FreezeStatus> OPEN_FREEZE_STATUSES =
            List.of(FreezeStatus.REQUESTED, FreezeStatus.APPROVED);

    private final CourseFreezeRepository freezeRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LearnerService learnerService;
    private final LearnerAccessPolicy learnerAccessPolicy;

    public CourseFreezeService(
            CourseFreezeRepository freezeRepository,
            EnrollmentRepository enrollmentRepository,
            LearnerService learnerService,
            LearnerAccessPolicy learnerAccessPolicy
    ) {
        this.freezeRepository = freezeRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.learnerService = learnerService;
        this.learnerAccessPolicy = learnerAccessPolicy;
    }

    @Transactional
    public FreezeResponse requestFreeze(Long enrollmentId, FreezeRequest request, CustomUserDetails actor) {
        Enrollment enrollment = requireEnrollment(enrollmentId);
        if (actor.getRole() == Role.LEARNER) {
            learnerService.enforceLearnerReadAccess(enrollment.getLearner(), actor);
        }

        if (freezeRepository.existsByEnrollmentIdAndStatusIn(enrollmentId, OPEN_FREEZE_STATUSES)) {
            throw new DuplicateRecordException("An active or requested freeze already exists for this enrollment.");
        }
        if (enrollment.getStatus() != EnrollmentStatus.ACTIVE) {
            throw new BusinessRuleException("Only an ACTIVE enrollment can be frozen.");
        }

        LocalDate startDate = request.startDate() != null ? request.startDate() : LocalDate.now();
        if (request.endDate() != null && request.endDate().isBefore(startDate)) {
            throw new BusinessRuleException("Freeze end date cannot be earlier than start date.");
        }

        CourseFreeze freeze = new CourseFreeze();
        freeze.setEnrollment(enrollment);
        freeze.setReason(request.reason().trim());
        freeze.setStartDate(startDate);
        freeze.setEndDate(request.endDate());
        freeze.setStatus(FreezeStatus.REQUESTED);

        return toResponse(freezeRepository.save(freeze));
    }

    @Transactional(readOnly = true)
    public FreezeResponse getFreezeForEnrollment(Long enrollmentId, CustomUserDetails actor) {
        Enrollment enrollment = requireEnrollment(enrollmentId);
        learnerAccessPolicy.enforceReadAccess(enrollment.getLearner(), actor);

        CourseFreeze freeze = freezeRepository.findTopByEnrollmentIdOrderByRequestedAtDescIdDesc(enrollmentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No freeze record found for enrollment id: " + enrollmentId
                ));
        return toResponse(freeze);
    }

    @Transactional
    public FreezeResponse approveFreeze(Long freezeId) {
        CourseFreeze freeze = requireFreeze(freezeId);
        if (freeze.getStatus() != FreezeStatus.REQUESTED) {
            throw new BusinessRuleException("Only REQUESTED freezes can be approved.");
        }

        Enrollment enrollment = freeze.getEnrollment();
        if (enrollment.getStatus() != EnrollmentStatus.ACTIVE) {
            throw new BusinessRuleException("Only an ACTIVE enrollment can be frozen.");
        }

        freeze.setStatus(FreezeStatus.APPROVED);
        freeze.setApprovedAt(Instant.now());
        enrollment.setStatus(EnrollmentStatus.FROZEN);
        enrollmentRepository.save(enrollment);

        return toResponse(freezeRepository.save(freeze));
    }

    @Transactional
    public FreezeResponse rejectFreeze(Long freezeId) {
        CourseFreeze freeze = requireFreeze(freezeId);
        if (freeze.getStatus() != FreezeStatus.REQUESTED) {
            throw new BusinessRuleException("Only REQUESTED freezes can be rejected.");
        }

        freeze.setStatus(FreezeStatus.REJECTED);
        return toResponse(freezeRepository.save(freeze));
    }

    @Transactional
    public FreezeResponse resumeCourse(Long freezeId) {
        CourseFreeze freeze = requireFreeze(freezeId);
        if (freeze.getStatus() != FreezeStatus.APPROVED) {
            throw new BusinessRuleException("Only an APPROVED freeze can be resumed.");
        }

        Enrollment enrollment = freeze.getEnrollment();
        if (enrollment.getStatus() != EnrollmentStatus.FROZEN) {
            throw new BusinessRuleException("Enrollment is not currently frozen.");
        }

        freeze.setStatus(FreezeStatus.COMPLETED);
        freeze.setResumedAt(Instant.now());
        enrollment.setStatus(EnrollmentStatus.ACTIVE);
        enrollmentRepository.save(enrollment);

        return toResponse(freezeRepository.save(freeze));
    }

    private Enrollment requireEnrollment(Long id) {
        return enrollmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Enrollment not found with id: " + id));
    }

    private CourseFreeze requireFreeze(Long id) {
        return freezeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Course freeze not found with id: " + id));
    }

    private FreezeResponse toResponse(CourseFreeze f) {
        return new FreezeResponse(
                f.getId(),
                f.getEnrollment().getId(),
                f.getEnrollment().getStatus(),
                f.getReason(),
                f.getStartDate(),
                f.getEndDate(),
                f.getStatus(),
                f.getRequestedAt(),
                f.getApprovedAt(),
                f.getResumedAt()
        );
    }
}
