package com.drivingschool.service;

import com.drivingschool.dto.CreateEnrollmentRequest;
import com.drivingschool.dto.EnrollmentResponse;
import com.drivingschool.dto.UpdateEnrollmentRequest;
import com.drivingschool.entity.Course;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.EnrollmentStatus;
import com.drivingschool.entity.Enquiry;
import com.drivingschool.entity.Learner;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.EnrollmentMapper;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.EnquiryRepository;
import com.drivingschool.security.CustomUserDetails;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing course enrollments and enforcing Phase 2 lesson/fee/active-entity invariants.
 */
@Service
public class EnrollmentService {

    private final EnrollmentRepository enrollmentRepository;
    private final EnquiryRepository enquiryRepository;
    private final LearnerService learnerService;
    private final CourseService courseService;
    private final EnrollmentMapper enrollmentMapper;

    public EnrollmentService(
            EnrollmentRepository enrollmentRepository,
            EnquiryRepository enquiryRepository,
            LearnerService learnerService,
            CourseService courseService,
            EnrollmentMapper enrollmentMapper
    ) {
        this.enrollmentRepository = enrollmentRepository;
        this.enquiryRepository = enquiryRepository;
        this.learnerService = learnerService;
        this.courseService = courseService;
        this.enrollmentMapper = enrollmentMapper;
    }

    @Transactional
    public EnrollmentResponse createEnrollment(CreateEnrollmentRequest request) {
        Learner learner = learnerService.requireActiveLearner(request.learnerId());
        Course course = courseService.requireActiveCourse(request.courseId());
        Enquiry sourceEnquiry = null;
        if (request.sourceEnquiryId() != null) {
            sourceEnquiry = enquiryRepository.findById(request.sourceEnquiryId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Source enquiry not found with id: " + request.sourceEnquiryId()
                    ));
        }

        Enrollment saved = createEnrollmentEntity(
                learner,
                course,
                sourceEnquiry,
                request.enrollmentDate(),
                request.startDate(),
                request.expectedEndDate(),
                request.agreedFee()
        );
        return enrollmentMapper.toResponse(saved);
    }

    @Transactional
    public Enrollment createEnrollmentEntity(
            Learner learner,
            Course course,
            Enquiry sourceEnquiry,
            LocalDate enrollmentDate,
            LocalDate startDate,
            LocalDate expectedEndDate,
            BigDecimal customAgreedFee
    ) {
        if (!learner.isActive()) {
            throw new BusinessRuleException("Cannot create enrollment for an inactive learner: " + learner.getFullName());
        }
        if (!course.isActive()) {
            throw new BusinessRuleException("Cannot enroll in an inactive course: " + course.getName());
        }

        if (enrollmentRepository.existsByLearnerIdAndCourseIdAndStatus(
                learner.getId(),
                course.getId(),
                EnrollmentStatus.ACTIVE
        )) {
            throw new DuplicateRecordException(
                    "Learner already has an active enrollment for course: " + course.getName()
            );
        }

        validateDateRange(startDate, expectedEndDate);

        int totalLessons = course.getTotalLessons();
        BigDecimal fee = customAgreedFee != null ? customAgreedFee : course.getPrice();

        Enrollment enrollment = new Enrollment();
        enrollment.setLearner(learner);
        enrollment.setCourse(course);
        enrollment.setSourceEnquiry(sourceEnquiry);
        enrollment.setEnrollmentDate(enrollmentDate != null ? enrollmentDate : LocalDate.now());
        enrollment.setStartDate(startDate);
        enrollment.setExpectedEndDate(expectedEndDate);
        enrollment.setStatus(EnrollmentStatus.ACTIVE);
        enrollment.setTotalLessons(totalLessons);
        enrollment.setCompletedLessons(0);
        enrollment.setRemainingLessons(totalLessons);
        enrollment.setAgreedFee(fee);

        return enrollmentRepository.save(enrollment);
    }

    @Transactional(readOnly = true)
    public List<EnrollmentResponse> getAllEnrollments() {
        return enrollmentRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(enrollmentMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public EnrollmentResponse getEnrollmentById(Long id, CustomUserDetails actor) {
        Enrollment enrollment = requireEnrollment(id);
        learnerService.enforceLearnerReadAccess(enrollment.getLearner(), actor);
        return enrollmentMapper.toResponse(enrollment);
    }

    @Transactional(readOnly = true)
    public List<EnrollmentResponse> getEnrollmentsByLearner(Long learnerId, CustomUserDetails actor) {
        Learner learner = learnerService.requireLearner(learnerId);
        learnerService.enforceLearnerReadAccess(learner, actor);
        return enrollmentRepository.findByLearnerIdOrderByCreatedAtDesc(learnerId)
                .stream()
                .map(enrollmentMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<EnrollmentResponse> getOwnEnrollments(CustomUserDetails actor) {
        Learner learner = learnerService.findLearnerForActor(actor)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No learner profile is linked to your account."
                ));
        return enrollmentRepository.findByLearnerIdOrderByCreatedAtDesc(learner.getId())
                .stream()
                .map(enrollmentMapper::toResponse)
                .toList();
    }

    @Transactional
    public EnrollmentResponse updateEnrollment(Long id, UpdateEnrollmentRequest request) {
        Enrollment enrollment = requireEnrollment(id);

        if (request.status() == EnrollmentStatus.FROZEN) {
            throw new BusinessRuleException("Course freeze is not supported in Phase 2.");
        }

        LocalDate nextStartDate = request.startDate() != null ? request.startDate() : enrollment.getStartDate();
        LocalDate nextExpectedEndDate = request.expectedEndDate() != null
                ? request.expectedEndDate()
                : enrollment.getExpectedEndDate();
        validateDateRange(nextStartDate, nextExpectedEndDate);

        enrollment.setStartDate(nextStartDate);
        enrollment.setExpectedEndDate(nextExpectedEndDate);

        if (request.agreedFee() != null) {
            enrollment.setAgreedFee(request.agreedFee());
        }

        if (request.status() != null && request.status() != enrollment.getStatus()) {
            if (enrollment.getStatus() == EnrollmentStatus.CANCELLED) {
                throw new BusinessRuleException("Cancelled enrollments cannot change status.");
            }
            enrollment.setStatus(request.status());
        }

        return enrollmentMapper.toResponse(enrollmentRepository.save(enrollment));
    }

    @Transactional
    public EnrollmentResponse cancelEnrollment(Long id) {
        Enrollment enrollment = requireEnrollment(id);
        if (enrollment.getStatus() == EnrollmentStatus.CANCELLED) {
            throw new BusinessRuleException("Enrollment is already cancelled.");
        }
        if (enrollment.getStatus() == EnrollmentStatus.COMPLETED) {
            throw new BusinessRuleException("Completed enrollments cannot be cancelled.");
        }
        enrollment.setStatus(EnrollmentStatus.CANCELLED);
        return enrollmentMapper.toResponse(enrollmentRepository.save(enrollment));
    }

    private Enrollment requireEnrollment(Long id) {
        return enrollmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Enrollment not found with id: " + id));
    }

    private void validateDateRange(LocalDate startDate, LocalDate expectedEndDate) {
        if (startDate != null && expectedEndDate != null && expectedEndDate.isBefore(startDate)) {
            throw new BusinessRuleException("Expected end date cannot be before start date.");
        }
    }
}
