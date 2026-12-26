package com.drivingschool.service;

import com.drivingschool.dto.CreateLicenceRequest;
import com.drivingschool.dto.ExpiringLicenceResponse;
import com.drivingschool.dto.LicenceResponse;
import com.drivingschool.dto.LicenceStatusResponse;
import com.drivingschool.dto.UpdateLicenceRequest;
import com.drivingschool.dto.UpdateLicenceStatusRequest;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.LearnerLicence;
import com.drivingschool.entity.LicenceStatus;
import com.drivingschool.entity.RtoTest;
import com.drivingschool.entity.RtoTestResult;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.repository.LearnerLicenceRepository;
import com.drivingschool.repository.RtoTestRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.security.LearnerAccessPolicy;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing learner's licences, expiry queries, and combined licence/test status summaries.
 */
@Service
public class LicenceService {

    private final LearnerLicenceRepository licenceRepository;
    private final RtoTestRepository rtoTestRepository;
    private final LearnerService learnerService;
    private final LearnerAccessPolicy learnerAccessPolicy;
    private final LicenceStatusService statusService;

    public LicenceService(
            LearnerLicenceRepository licenceRepository,
            RtoTestRepository rtoTestRepository,
            LearnerService learnerService,
            LearnerAccessPolicy learnerAccessPolicy,
            LicenceStatusService statusService
    ) {
        this.licenceRepository = licenceRepository;
        this.rtoTestRepository = rtoTestRepository;
        this.learnerService = learnerService;
        this.learnerAccessPolicy = learnerAccessPolicy;
        this.statusService = statusService;
    }

    @Transactional
    public LicenceResponse createLicence(CreateLicenceRequest request) {
        Learner learner = learnerService.requireLearner(request.learnerId());
        String licenceNumber = request.licenceNumber().trim().toUpperCase();

        if (licenceRepository.existsByLicenceNumberIgnoreCase(licenceNumber)) {
            throw new DuplicateRecordException("Licence number already exists: " + licenceNumber);
        }

        // Allow renewal only if no non-cancelled, non-expired licence exists for the learner
        Optional<LearnerLicence> existing = licenceRepository.findTopByLearnerIdOrderByCreatedAtDescIdDesc(learner.getId());
        if (existing.isPresent()) {
            LicenceStatus existingStatus = statusService.computeStatus(existing.get(), LocalDate.now());
            if (existingStatus == LicenceStatus.ACTIVE || existingStatus == LicenceStatus.EXPIRING) {
                throw new DuplicateRecordException(
                        "Learner already has an active learner's licence. Update or cancel it before creating another."
                );
            }
        }

        LocalDate eligibilityDate = statusService.resolveEligibilityDate(
                request.issueDate(), request.expiryDate(), request.eligibilityDate()
        );

        LearnerLicence licence = new LearnerLicence();
        licence.setLearner(learner);
        licence.setLicenceNumber(licenceNumber);
        licence.setIssueDate(request.issueDate());
        licence.setExpiryDate(request.expiryDate());
        licence.setEligibilityDate(eligibilityDate);
        licence.setLicenceType(request.licenceType());
        licence.setStatus(LicenceStatus.ACTIVE);
        licence.setStatus(statusService.computeStatus(licence, LocalDate.now()));

        return toResponse(licenceRepository.save(licence));
    }

    @Transactional(readOnly = true)
    public List<LicenceResponse> getAllLicences() {
        return licenceRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public LicenceResponse getLicenceById(Long id, CustomUserDetails actor) {
        LearnerLicence licence = requireLicence(id);
        learnerAccessPolicy.enforceReadAccess(licence.getLearner(), actor);
        return toResponse(licence);
    }

    @Transactional(readOnly = true)
    public LicenceResponse getLicenceForLearner(Long learnerId, CustomUserDetails actor) {
        Learner learner = learnerService.requireLearner(learnerId);
        learnerAccessPolicy.enforceReadAccess(learner, actor);

        LearnerLicence licence = licenceRepository.findTopByLearnerIdOrderByCreatedAtDescIdDesc(learnerId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No learner's licence found for learner id: " + learnerId
                ));
        return toResponse(licence);
    }

    @Transactional
    public LicenceResponse updateLicence(Long id, UpdateLicenceRequest request) {
        LearnerLicence licence = requireLicence(id);
        String licenceNumber = request.licenceNumber().trim().toUpperCase();

        if (licenceRepository.existsByLicenceNumberIgnoreCaseAndIdNot(licenceNumber, id)) {
            throw new DuplicateRecordException("Licence number already exists: " + licenceNumber);
        }

        LocalDate eligibilityDate = statusService.resolveEligibilityDate(
                request.issueDate(), request.expiryDate(), request.eligibilityDate()
        );

        licence.setLicenceNumber(licenceNumber);
        licence.setIssueDate(request.issueDate());
        licence.setExpiryDate(request.expiryDate());
        licence.setEligibilityDate(eligibilityDate);
        licence.setLicenceType(request.licenceType());
        if (licence.getStatus() != LicenceStatus.CANCELLED) {
            licence.setStatus(statusService.computeStatus(licence, LocalDate.now()));
        }

        return toResponse(licenceRepository.save(licence));
    }

    @Transactional
    public LicenceResponse updateLicenceStatus(Long id, UpdateLicenceStatusRequest request) {
        LearnerLicence licence = requireLicence(id);
        LocalDate today = LocalDate.now();

        if (request.status() == LicenceStatus.CANCELLED) {
            licence.setStatus(LicenceStatus.CANCELLED);
        } else if (request.status() == LicenceStatus.EXPIRED) {
            if (!licence.getExpiryDate().isBefore(today)) {
                throw new BusinessRuleException("Cannot mark a non-expired licence as EXPIRED.");
            }
            licence.setStatus(LicenceStatus.EXPIRED);
        } else {
            if (licence.getExpiryDate().isBefore(today)) {
                throw new BusinessRuleException("Cannot activate an expired licence. Update expiryDate first.");
            }
            licence.setStatus(LicenceStatus.ACTIVE);
            licence.setStatus(statusService.computeStatus(licence, today));
        }

        return toResponse(licenceRepository.save(licence));
    }

    @Transactional(readOnly = true)
    public List<ExpiringLicenceResponse> getExpiringLicences(int days) {
        if (days < 0) {
            throw new BusinessRuleException("Days parameter must be >= 0.");
        }
        LocalDate today = LocalDate.now();
        return licenceRepository
                .findByStatusNotAndExpiryDateBetweenOrderByExpiryDateAsc(
                        LicenceStatus.CANCELLED, today, today.plusDays(days)
                )
                .stream()
                .map(l -> new ExpiringLicenceResponse(
                        l.getId(),
                        l.getLearner().getId(),
                        l.getLearner().getFullName(),
                        l.getLearner().getPhone(),
                        l.getLicenceNumber(),
                        l.getLicenceType(),
                        l.getExpiryDate(),
                        statusService.daysUntilExpiry(l.getExpiryDate(), today),
                        statusService.computeStatus(l, today)
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ExpiringLicenceResponse> getExpiredLicences() {
        LocalDate today = LocalDate.now();
        return licenceRepository
                .findByStatusNotAndExpiryDateBeforeOrderByExpiryDateAsc(LicenceStatus.CANCELLED, today)
                .stream()
                .map(l -> new ExpiringLicenceResponse(
                        l.getId(),
                        l.getLearner().getId(),
                        l.getLearner().getFullName(),
                        l.getLearner().getPhone(),
                        l.getLicenceNumber(),
                        l.getLicenceType(),
                        l.getExpiryDate(),
                        statusService.daysUntilExpiry(l.getExpiryDate(), today),
                        LicenceStatus.EXPIRED
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public LicenceStatusResponse getLicenceStatusForLearner(Long learnerId, CustomUserDetails actor) {
        Learner learner = learnerService.requireLearner(learnerId);
        learnerAccessPolicy.enforceReadAccess(learner, actor);

        Optional<LearnerLicence> licenceOpt = licenceRepository.findTopByLearnerIdOrderByCreatedAtDescIdDesc(learnerId);
        List<RtoTest> tests = rtoTestRepository.findByLearnerIdOrderByAttemptNumberDesc(learnerId);
        RtoTestResult latestResult = tests.isEmpty() ? null : tests.get(0).getResult();
        boolean passed = tests.stream().anyMatch(t -> t.getResult() == RtoTestResult.PASSED);

        if (licenceOpt.isEmpty()) {
            return new LicenceStatusResponse(
                    learner.getId(), learner.getFullName(), false,
                    null, null, null, null, null, null, null,
                    false, null, tests.size(), latestResult, passed
            );
        }

        LearnerLicence l = licenceOpt.get();
        LocalDate today = LocalDate.now();
        return new LicenceStatusResponse(
                learner.getId(),
                learner.getFullName(),
                true,
                l.getId(),
                l.getLicenceNumber(),
                l.getLicenceType(),
                statusService.computeStatus(l, today),
                l.getIssueDate(),
                l.getExpiryDate(),
                l.getEligibilityDate(),
                statusService.isEligibleForTest(l, today),
                statusService.daysUntilExpiry(l.getExpiryDate(), today),
                tests.size(),
                latestResult,
                passed
        );
    }

    public LearnerLicence requireLicence(Long id) {
        return licenceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Learner licence not found with id: " + id));
    }

    public LicenceResponse toResponse(LearnerLicence l) {
        LocalDate today = LocalDate.now();
        return new LicenceResponse(
                l.getId(),
                l.getLearner().getId(),
                l.getLearner().getFullName(),
                l.getLicenceNumber(),
                l.getIssueDate(),
                l.getExpiryDate(),
                l.getEligibilityDate(),
                l.getLicenceType(),
                statusService.computeStatus(l, today),
                statusService.daysUntilExpiry(l.getExpiryDate(), today),
                statusService.isEligibleForTest(l, today),
                l.getCreatedAt(),
                l.getUpdatedAt()
        );
    }
}
