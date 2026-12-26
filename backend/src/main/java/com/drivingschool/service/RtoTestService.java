package com.drivingschool.service;

import com.drivingschool.dto.CreateRtoTestRequest;
import com.drivingschool.dto.RtoTestResponse;
import com.drivingschool.dto.UpdateRtoResultRequest;
import com.drivingschool.dto.UpdateRtoTestRequest;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.LearnerLicence;
import com.drivingschool.entity.RtoTest;
import com.drivingschool.entity.RtoTestResult;
import com.drivingschool.entity.RtoTestStatus;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.repository.LearnerLicenceRepository;
import com.drivingschool.repository.RtoTestRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.security.LearnerAccessPolicy;
import com.drivingschool.util.TextNormalizer;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing RTO driving test bookings, multi-attempt numbering, cancellations, and results.
 */
@Service
public class RtoTestService {

    private static final List<RtoTestStatus> ACTIVE_BOOKING_STATUSES =
            List.of(RtoTestStatus.PLANNED, RtoTestStatus.BOOKED);

    private final RtoTestRepository rtoTestRepository;
    private final LearnerLicenceRepository licenceRepository;
    private final LearnerService learnerService;
    private final LearnerAccessPolicy learnerAccessPolicy;
    private final LicenceStatusService statusService;

    public RtoTestService(
            RtoTestRepository rtoTestRepository,
            LearnerLicenceRepository licenceRepository,
            LearnerService learnerService,
            LearnerAccessPolicy learnerAccessPolicy,
            LicenceStatusService statusService
    ) {
        this.rtoTestRepository = rtoTestRepository;
        this.licenceRepository = licenceRepository;
        this.learnerService = learnerService;
        this.learnerAccessPolicy = learnerAccessPolicy;
        this.statusService = statusService;
    }

    @Transactional
    public RtoTestResponse createTest(CreateRtoTestRequest request) {
        Learner learner = learnerService.requireLearner(request.learnerId());
        LearnerLicence licence = resolveLicenceForLearner(learner.getId(), request.licenceId());

        statusService.validateBookingEligibility(licence, request.testType(), request.testDate());

        RtoTestStatus initialStatus = request.status() != null ? request.status() : RtoTestStatus.BOOKED;
        if (initialStatus != RtoTestStatus.PLANNED && initialStatus != RtoTestStatus.BOOKED) {
            throw new BusinessRuleException("New RTO tests must start in PLANNED or BOOKED status.");
        }

        ensureNoDuplicateBooking(learner.getId(), request.testDate(), request.testTime());

        int nextAttempt = rtoTestRepository.findTopByLearnerIdOrderByAttemptNumberDesc(learner.getId())
                .map(t -> t.getAttemptNumber() + 1)
                .orElse(1);

        RtoTest test = new RtoTest();
        test.setLearner(learner);
        test.setLicence(licence);
        test.setTestDate(request.testDate());
        test.setTestTime(request.testTime());
        test.setTestType(request.testType());
        test.setTestCenter(request.testCenter().trim());
        test.setBookingReference(TextNormalizer.trimToNull(request.bookingReference()));
        test.setStatus(initialStatus);
        test.setResult(RtoTestResult.PENDING);
        test.setAttemptNumber(nextAttempt);
        test.setNotes(TextNormalizer.trimToNull(request.notes()));

        return toResponse(rtoTestRepository.save(test));
    }

    @Transactional(readOnly = true)
    public List<RtoTestResponse> getAllTests() {
        return rtoTestRepository.findAllByOrderByTestDateDescIdDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public RtoTestResponse getTestById(Long id, CustomUserDetails actor) {
        RtoTest test = requireTest(id);
        learnerAccessPolicy.enforceReadAccess(test.getLearner(), actor);
        return toResponse(test);
    }

    @Transactional(readOnly = true)
    public List<RtoTestResponse> getTestsForLearner(Long learnerId, CustomUserDetails actor) {
        Learner learner = learnerService.requireLearner(learnerId);
        learnerAccessPolicy.enforceReadAccess(learner, actor);
        return rtoTestRepository.findByLearnerIdOrderByAttemptNumberDesc(learnerId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RtoTestResponse> getUpcomingTests() {
        return rtoTestRepository
                .findByStatusInAndTestDateGreaterThanEqualOrderByTestDateAscTestTimeAsc(
                        ACTIVE_BOOKING_STATUSES, LocalDate.now()
                )
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RtoTestResponse> getFailedTests() {
        return rtoTestRepository.findByResultOrderByTestDateDescIdDesc(RtoTestResult.FAILED)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RtoTestResponse> getPassedTests() {
        return rtoTestRepository.findByResultOrderByTestDateDescIdDesc(RtoTestResult.PASSED)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public RtoTestResponse updateTest(Long id, UpdateRtoTestRequest request) {
        RtoTest test = requireTest(id);

        if (test.getStatus() == RtoTestStatus.COMPLETED || test.getStatus() == RtoTestStatus.CANCELLED) {
            throw new BusinessRuleException("Completed or cancelled RTO tests cannot be edited.");
        }

        statusService.validateBookingEligibility(test.getLicence(), request.testType(), request.testDate());

        boolean dateTimeChanged = !test.getTestDate().equals(request.testDate())
                || (request.testTime() == null ? test.getTestTime() != null : !request.testTime().equals(test.getTestTime()));
        if (dateTimeChanged) {
            ensureNoDuplicateBooking(test.getLearner().getId(), request.testDate(), request.testTime());
        }

        RtoTestStatus nextStatus = request.status() != null ? request.status() : test.getStatus();
        if (nextStatus == RtoTestStatus.CANCELLED) {
            throw new BusinessRuleException("Use PATCH /api/rto-tests/{id}/cancel to cancel a test.");
        }

        test.setTestDate(request.testDate());
        test.setTestTime(request.testTime());
        test.setTestType(request.testType());
        test.setTestCenter(request.testCenter().trim());
        test.setBookingReference(TextNormalizer.trimToNull(request.bookingReference()));
        test.setStatus(nextStatus);
        test.setNotes(TextNormalizer.trimToNull(request.notes()));

        return toResponse(rtoTestRepository.save(test));
    }

    @Transactional
    public RtoTestResponse cancelTest(Long id) {
        RtoTest test = requireTest(id);
        if (test.getStatus() == RtoTestStatus.COMPLETED) {
            throw new BusinessRuleException("Cannot cancel an already completed RTO test.");
        }
        test.setStatus(RtoTestStatus.CANCELLED);
        return toResponse(rtoTestRepository.save(test));
    }

    @Transactional
    public RtoTestResponse recordResult(Long id, UpdateRtoResultRequest request) {
        RtoTest test = requireTest(id);

        if (test.getStatus() == RtoTestStatus.CANCELLED) {
            throw new BusinessRuleException("Cannot record result for a cancelled RTO test.");
        }
        if (test.getStatus() != RtoTestStatus.COMPLETED) {
            throw new BusinessRuleException("RTO test result can only be recorded once test status is COMPLETED.");
        }
        if (request.result() != RtoTestResult.PASSED && request.result() != RtoTestResult.FAILED) {
            throw new BusinessRuleException("Result must be PASSED or FAILED.");
        }

        test.setResult(request.result());
        test.setRecommendedAdditionalLessons(
                request.result() == RtoTestResult.FAILED ? request.recommendedAdditionalLessons() : null
        );
        if (request.notes() != null && !request.notes().isBlank()) {
            test.setNotes(request.notes().trim());
        }

        return toResponse(rtoTestRepository.save(test));
    }

    private LearnerLicence resolveLicenceForLearner(Long learnerId, Long licenceId) {
        if (licenceId == null) {
            return licenceRepository.findTopByLearnerIdOrderByCreatedAtDescIdDesc(learnerId)
                    .orElseThrow(() -> new BusinessRuleException(
                            "Learner does not have a valid learner's licence."
                    ));
        }
        LearnerLicence licence = licenceRepository.findById(licenceId)
                .orElseThrow(() -> new ResourceNotFoundException("Learner licence not found with id: " + licenceId));
        if (!licence.getLearner().getId().equals(learnerId)) {
            throw new BusinessRuleException("Provided licence does not belong to learner id: " + learnerId);
        }
        return licence;
    }

    private void ensureNoDuplicateBooking(Long learnerId, LocalDate date, LocalTime time) {
        boolean duplicate = time != null
                ? rtoTestRepository.existsByLearnerIdAndTestDateAndTestTimeAndStatusIn(
                        learnerId, date, time, ACTIVE_BOOKING_STATUSES)
                : rtoTestRepository.existsByLearnerIdAndTestDateAndTestTimeIsNullAndStatusIn(
                        learnerId, date, ACTIVE_BOOKING_STATUSES);
        if (duplicate) {
            throw new DuplicateRecordException("Learner already has an active RTO test booking for this date and time.");
        }
    }

    private RtoTest requireTest(Long id) {
        return rtoTestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("RTO test not found with id: " + id));
    }

    public RtoTestResponse toResponse(RtoTest t) {
        return new RtoTestResponse(
                t.getId(),
                t.getLearner().getId(),
                t.getLearner().getFullName(),
                t.getLicence().getId(),
                t.getLicence().getLicenceNumber(),
                t.getTestDate(),
                t.getTestTime(),
                t.getTestType(),
                t.getTestCenter(),
                t.getBookingReference(),
                t.getStatus(),
                t.getResult(),
                t.getAttemptNumber(),
                t.getRecommendedAdditionalLessons(),
                t.getNotes(),
                t.getCreatedAt(),
                t.getUpdatedAt()
        );
    }
}
