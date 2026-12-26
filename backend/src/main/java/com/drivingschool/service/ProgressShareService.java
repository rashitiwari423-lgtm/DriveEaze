package com.drivingschool.service;

import com.drivingschool.dto.CreateShareLinkRequest;
import com.drivingschool.dto.LearnerProgressSummaryResponse;
import com.drivingschool.dto.ShareLinkResponse;
import com.drivingschool.dto.SharedProgressResponse;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.EnrollmentStatus;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.ProgressShareLink;
import com.drivingschool.entity.Role;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.exception.ShareLinkUnavailableException;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.PracticeTestRepository;
import com.drivingschool.repository.ProgressShareLinkRepository;
import com.drivingschool.security.CustomUserDetails;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing secure progress share tokens, revocation, regeneration, and safe public projection.
 */
@Service
public class ProgressShareService {

    private static final String LINK_UNAVAILABLE_MESSAGE = "This progress link is no longer available.";
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final ProgressShareLinkRepository shareLinkRepository;
    private final LearnerService learnerService;
    private final LearnerProgressService learnerProgressService;
    private final EnrollmentRepository enrollmentRepository;
    private final PracticeTestRepository practiceTestRepository;
    private final int defaultExpiryDays;

    public ProgressShareService(
            ProgressShareLinkRepository shareLinkRepository,
            LearnerService learnerService,
            LearnerProgressService learnerProgressService,
            EnrollmentRepository enrollmentRepository,
            PracticeTestRepository practiceTestRepository,
            @Value("${app.progress-share.default-expiry-days:30}") int defaultExpiryDays
    ) {
        this.shareLinkRepository = shareLinkRepository;
        this.learnerService = learnerService;
        this.learnerProgressService = learnerProgressService;
        this.enrollmentRepository = enrollmentRepository;
        this.practiceTestRepository = practiceTestRepository;
        this.defaultExpiryDays = defaultExpiryDays;
    }

    @Transactional
    public ShareLinkResponse createShareLink(
            Long learnerId,
            CreateShareLinkRequest request,
            CustomUserDetails actor
    ) {
        Learner learner = learnerService.requireLearner(learnerId);
        enforceManageAccess(learner, actor);

        // Keep at most one active share link per learner
        revokeActiveLinks(learnerId);

        Instant expiresAt = resolveExpiry(request);
        ProgressShareLink link = new ProgressShareLink();
        link.setLearner(learner);
        link.setToken(generateSecureToken());
        link.setActive(true);
        link.setExpiresAt(expiresAt);

        ProgressShareLink saved = shareLinkRepository.save(link);
        return toLinkResponse(saved, "Progress sharing link created");
    }

    @Transactional(readOnly = true)
    public ShareLinkResponse getCurrentLink(Long learnerId, CustomUserDetails actor) {
        Learner learner = learnerService.requireLearner(learnerId);
        enforceManageAccess(learner, actor);

        ProgressShareLink link = shareLinkRepository.findTopByLearnerIdOrderByCreatedAtDescIdDesc(learnerId)
                .orElseThrow(() -> new ResourceNotFoundException("No progress share link found for this learner."));
        return toLinkResponse(link, isCurrentlyUsable(link) ? "Active progress sharing link" : "Inactive progress sharing link");
    }

    @Transactional
    public ShareLinkResponse regenerateShareLink(
            Long learnerId,
            CreateShareLinkRequest request,
            CustomUserDetails actor
    ) {
        return createShareLink(learnerId, request, actor);
    }

    @Transactional
    public Map<String, String> revokeShareLink(Long linkId, CustomUserDetails actor) {
        ProgressShareLink link = shareLinkRepository.findById(linkId)
                .orElseThrow(() -> new ResourceNotFoundException("Progress share link not found."));
        enforceManageAccess(link.getLearner(), actor);

        if (link.isActive()) {
            link.setActive(false);
            link.setRevokedAt(Instant.now());
            shareLinkRepository.save(link);
        }
        return Map.of("message", "Progress sharing link revoked");
    }

    @Transactional
    public SharedProgressResponse getPublicProgress(String token) {
        ProgressShareLink link = shareLinkRepository.findByToken(token)
                .orElseThrow(() -> new ResourceNotFoundException(LINK_UNAVAILABLE_MESSAGE));

        if (!isCurrentlyUsable(link)) {
            throw new ShareLinkUnavailableException(LINK_UNAVAILABLE_MESSAGE);
        }

        link.setViewCount(link.getViewCount() + 1);
        shareLinkRepository.save(link);

        Learner learner = link.getLearner();
        LearnerProgressSummaryResponse summary = learnerProgressService.buildSummaryForLearner(learner);
        String courseName = resolveCourseName(learner.getId());

        List<SharedProgressResponse.PublicSkillItem> publicSkills = summary.skills().stream()
                .map(s -> new SharedProgressResponse.PublicSkillItem(
                        s.skillName(), s.vehicleType(), s.status(), s.score()))
                .toList();

        List<SharedProgressResponse.PublicFeedbackItem> publicFeedback = summary.recentFeedback().stream()
                .map(f -> new SharedProgressResponse.PublicFeedbackItem(
                        f.lessonDate(), f.performanceRating(), f.practicedTopics(), f.instructorComment()))
                .toList();

        List<SharedProgressResponse.PublicPracticeTestItem> publicTests = practiceTestRepository
                .findByLearnerIdOrderByAttemptedAtDesc(learner.getId())
                .stream()
                .map(t -> new SharedProgressResponse.PublicPracticeTestItem(
                        t.getTestType(), t.getTotalQuestions(), t.getCorrectAnswers(),
                        t.getScore(), t.isPassed(), t.getAttemptedAt()))
                .toList();

        return new SharedProgressResponse(
                learner.getFullName(),
                courseName,
                summary.totalLessons(),
                summary.completedLessons(),
                summary.remainingLessons(),
                summary.completionPercentage(),
                publicSkills,
                publicFeedback,
                publicTests
        );
    }

    private void revokeActiveLinks(Long learnerId) {
        Instant now = Instant.now();
        List<ProgressShareLink> activeLinks = shareLinkRepository.findByLearnerIdAndActiveTrue(learnerId);
        for (ProgressShareLink existing : activeLinks) {
            existing.setActive(false);
            existing.setRevokedAt(now);
        }
        if (!activeLinks.isEmpty()) {
            shareLinkRepository.saveAll(activeLinks);
        }
    }

    private void enforceManageAccess(Learner learner, CustomUserDetails actor) {
        if (actor.getRole() == Role.LEARNER) {
            learnerService.enforceLearnerReadAccess(learner, actor);
        }
    }

    private Instant resolveExpiry(CreateShareLinkRequest request) {
        Instant now = Instant.now();
        if (request != null && request.expiresAt() != null) {
            if (!request.expiresAt().isAfter(now)) {
                throw new BusinessRuleException("Share link expiry must be in the future.");
            }
            return request.expiresAt();
        }
        int days = (request != null && request.expiryDays() != null)
                ? request.expiryDays()
                : defaultExpiryDays;
        return now.plus(days, ChronoUnit.DAYS);
    }

    private String generateSecureToken() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private boolean isCurrentlyUsable(ProgressShareLink link) {
        if (!link.isActive()) {
            return false;
        }
        return link.getExpiresAt() == null || !Instant.now().isAfter(link.getExpiresAt());
    }

    private String resolveCourseName(Long learnerId) {
        List<Enrollment> enrollments = enrollmentRepository.findByLearnerIdOrderByCreatedAtDesc(learnerId);
        return enrollments.stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                .findFirst()
                .or(() -> enrollments.stream().findFirst())
                .map(e -> e.getCourse().getName())
                .orElse(null);
    }

    private ShareLinkResponse toLinkResponse(ProgressShareLink link, String message) {
        boolean usable = isCurrentlyUsable(link);
        return new ShareLinkResponse(
                message,
                link.getId(),
                usable ? link.getToken() : null,
                usable ? "/shared/progress/" + link.getToken() : null,
                usable,
                link.getExpiresAt(),
                link.getCreatedAt(),
                link.getRevokedAt(),
                link.getViewCount()
        );
    }
}
