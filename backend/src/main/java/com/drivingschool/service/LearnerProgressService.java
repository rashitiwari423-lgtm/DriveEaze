package com.drivingschool.service;

import com.drivingschool.dto.LearnerProgressSummaryResponse;
import com.drivingschool.dto.LearnerSkillProgressResponse;
import com.drivingschool.dto.LogbookFeedbackItem;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.EnrollmentStatus;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.PracticeTest;
import com.drivingschool.entity.SkillStatus;
import com.drivingschool.mapper.ProgressMapper;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.LessonProgressRepository;
import com.drivingschool.repository.PracticeTestRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.security.LearnerAccessPolicy;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Computes authoritative progress statistics, completion percentages, skill counts, and summaries.
 */
@Service
public class LearnerProgressService {

    private final LearnerService learnerService;
    private final LearnerAccessPolicy learnerAccessPolicy;
    private final EnrollmentRepository enrollmentRepository;
    private final LessonProgressRepository progressRepository;
    private final PracticeTestRepository practiceTestRepository;
    private final SkillProgressService skillProgressService;
    private final ProgressMapper progressMapper;

    public LearnerProgressService(
            LearnerService learnerService,
            LearnerAccessPolicy learnerAccessPolicy,
            EnrollmentRepository enrollmentRepository,
            LessonProgressRepository progressRepository,
            PracticeTestRepository practiceTestRepository,
            SkillProgressService skillProgressService,
            ProgressMapper progressMapper
    ) {
        this.learnerService = learnerService;
        this.learnerAccessPolicy = learnerAccessPolicy;
        this.enrollmentRepository = enrollmentRepository;
        this.progressRepository = progressRepository;
        this.practiceTestRepository = practiceTestRepository;
        this.skillProgressService = skillProgressService;
        this.progressMapper = progressMapper;
    }

    @Transactional(readOnly = true)
    public LearnerProgressSummaryResponse getProgressSummary(Long learnerId, CustomUserDetails actor) {
        Learner learner = learnerService.requireLearner(learnerId);
        learnerAccessPolicy.enforceReadAccess(learner, actor);
        return buildSummaryForLearner(learner);
    }

    public LearnerProgressSummaryResponse buildSummaryForLearner(Learner learner) {
        Long learnerId = learner.getId();
        EnrollmentSummaryCounts counts = computeEnrollmentCounts(learnerId);

        Double rawAvgPerformance = progressRepository.findAveragePerformanceByLearnerId(learnerId);
        double avgPerformance = rawAvgPerformance != null ? roundTwo(rawAvgPerformance) : 0.0;

        List<LearnerSkillProgressResponse> skills = skillProgressService.buildMergedSkillsForLearner(learner);
        int skillsConfident = (int) skills.stream().filter(s -> s.status() == SkillStatus.CONFIDENT).count();
        int skillsImproving = (int) skills.stream().filter(s -> s.status() == SkillStatus.IMPROVING).count();

        List<PracticeTest> tests = practiceTestRepository.findByLearnerIdOrderByAttemptedAtDesc(learnerId);
        int testsAttempted = tests.size();
        int testsPassed = (int) tests.stream().filter(PracticeTest::isPassed).count();
        double avgTestScore = tests.isEmpty()
                ? 0.0
                : roundTwo(tests.stream()
                        .mapToDouble(t -> t.getScore().doubleValue())
                        .average()
                        .orElse(0.0));

        List<LogbookFeedbackItem> recentFeedback = progressRepository
                .findByLearnerIdOrderByCreatedAtDesc(learnerId)
                .stream()
                .limit(5)
                .map(progressMapper::toFeedbackItem)
                .toList();

        return new LearnerProgressSummaryResponse(
                learner.getId(),
                learner.getFullName(),
                counts.totalLessons(),
                counts.completedLessons(),
                counts.remainingLessons(),
                counts.completionPercentage(),
                avgPerformance,
                skillsConfident,
                skillsImproving,
                testsAttempted,
                testsPassed,
                avgTestScore,
                skills,
                recentFeedback
        );
    }

    public EnrollmentSummaryCounts computeEnrollmentCounts(Long learnerId) {
        List<Enrollment> enrollments = enrollmentRepository.findByLearnerIdOrderByCreatedAtDesc(learnerId);
        Optional<Enrollment> primary = enrollments.stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                .findFirst()
                .or(() -> enrollments.stream().findFirst());

        if (primary.isEmpty()) {
            return new EnrollmentSummaryCounts(0, 0, 0, 0.0);
        }

        Enrollment e = primary.get();
        int total = Math.max(0, e.getTotalLessons());
        int completed = Math.min(total, Math.max(0, e.getCompletedLessons()));
        int remaining = Math.max(0, total - completed);
        double pct = total == 0 ? 0.0 : roundTwo((completed * 100.0) / total);
        return new EnrollmentSummaryCounts(total, completed, remaining, pct);
    }

    private double roundTwo(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }

    public record EnrollmentSummaryCounts(
            int totalLessons,
            int completedLessons,
            int remainingLessons,
            double completionPercentage
    ) {
    }
}
