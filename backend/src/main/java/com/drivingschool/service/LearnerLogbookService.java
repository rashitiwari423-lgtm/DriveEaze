package com.drivingschool.service;

import com.drivingschool.dto.CourseResponse;
import com.drivingschool.dto.EnrollmentResponse;
import com.drivingschool.dto.LearnerLogbookResponse;
import com.drivingschool.dto.LearnerProgressSummaryResponse;
import com.drivingschool.dto.LicenceResponse;
import com.drivingschool.dto.LogbookFeedbackItem;
import com.drivingschool.dto.LogbookLessonItem;
import com.drivingschool.dto.LogbookTimelineItem;
import com.drivingschool.dto.PracticeTestResponse;
import com.drivingschool.dto.RtoTestResponse;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.EnrollmentStatus;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonProgress;
import com.drivingschool.mapper.CourseMapper;
import com.drivingschool.mapper.EnrollmentMapper;
import com.drivingschool.mapper.LearnerMapper;
import com.drivingschool.mapper.ProgressMapper;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.LearnerLicenceRepository;
import com.drivingschool.repository.LessonProgressRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.PracticeTestRepository;
import com.drivingschool.repository.RtoTestRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.security.LearnerAccessPolicy;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Aggregates the centralized Digital Learner Logbook dynamically across Phase 2-5 training tables.
 */
@Service
public class LearnerLogbookService {

    private final LearnerService learnerService;
    private final LearnerAccessPolicy learnerAccessPolicy;
    private final EnrollmentRepository enrollmentRepository;
    private final LessonRepository lessonRepository;
    private final LessonProgressRepository progressRepository;
    private final PracticeTestRepository practiceTestRepository;
    private final LearnerLicenceRepository licenceRepository;
    private final RtoTestRepository rtoTestRepository;
    private final LearnerProgressService learnerProgressService;
    private final LicenceService licenceService;
    private final RtoTestService rtoTestService;
    private final LearnerMapper learnerMapper;
    private final CourseMapper courseMapper;
    private final EnrollmentMapper enrollmentMapper;
    private final ProgressMapper progressMapper;

    public LearnerLogbookService(
            LearnerService learnerService,
            LearnerAccessPolicy learnerAccessPolicy,
            EnrollmentRepository enrollmentRepository,
            LessonRepository lessonRepository,
            LessonProgressRepository progressRepository,
            PracticeTestRepository practiceTestRepository,
            LearnerLicenceRepository licenceRepository,
            RtoTestRepository rtoTestRepository,
            LearnerProgressService learnerProgressService,
            LicenceService licenceService,
            RtoTestService rtoTestService,
            LearnerMapper learnerMapper,
            CourseMapper courseMapper,
            EnrollmentMapper enrollmentMapper,
            ProgressMapper progressMapper
    ) {
        this.learnerService = learnerService;
        this.learnerAccessPolicy = learnerAccessPolicy;
        this.enrollmentRepository = enrollmentRepository;
        this.lessonRepository = lessonRepository;
        this.progressRepository = progressRepository;
        this.practiceTestRepository = practiceTestRepository;
        this.licenceRepository = licenceRepository;
        this.rtoTestRepository = rtoTestRepository;
        this.learnerProgressService = learnerProgressService;
        this.licenceService = licenceService;
        this.rtoTestService = rtoTestService;
        this.learnerMapper = learnerMapper;
        this.courseMapper = courseMapper;
        this.enrollmentMapper = enrollmentMapper;
        this.progressMapper = progressMapper;
    }

    @Transactional(readOnly = true)
    public LearnerLogbookResponse getDigitalLogbook(Long learnerId, CustomUserDetails actor) {
        Learner learner = learnerService.requireLearner(learnerId);
        learnerAccessPolicy.enforceReadAccess(learner, actor);

        List<Enrollment> enrollments = enrollmentRepository.findByLearnerIdOrderByCreatedAtDesc(learnerId);
        Optional<Enrollment> primaryEnrollmentOpt = enrollments.stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                .findFirst()
                .or(() -> enrollments.stream().findFirst());

        CourseResponse courseDto = primaryEnrollmentOpt.map(e -> courseMapper.toResponse(e.getCourse())).orElse(null);
        EnrollmentResponse enrollmentDto = primaryEnrollmentOpt.map(enrollmentMapper::toResponse).orElse(null);

        LearnerProgressSummaryResponse summary = learnerProgressService.getProgressSummary(learnerId, actor);
        LearnerLogbookResponse.LessonSummary lessonSummary = new LearnerLogbookResponse.LessonSummary(
                summary.totalLessons(),
                summary.completedLessons(),
                summary.remainingLessons(),
                summary.completionPercentage(),
                summary.averagePerformance(),
                summary.skillsConfidentCount(),
                summary.skillsImprovingCount(),
                summary.practiceTestsAttempted(),
                summary.practiceTestAverageScore()
        );

        List<Lesson> lessons = lessonRepository.findByLearnerIdOrderByLessonDateDescStartTimeDesc(learnerId);
        List<LessonProgress> allProgress = progressRepository.findByLearnerIdOrderByCreatedAtDesc(learnerId);
        Map<Long, LessonProgress> progressByLessonId = allProgress.stream()
                .collect(Collectors.toMap(lp -> lp.getLesson().getId(), lp -> lp, (a, b) -> a));

        List<LogbookLessonItem> recentLessons = lessons.stream()
                .map(lesson -> {
                    LessonProgress lp = progressByLessonId.get(lesson.getId());
                    return new LogbookLessonItem(
                            lesson.getId(),
                            lesson.getLessonDate(),
                            lesson.getStartTime(),
                            lesson.getEndTime(),
                            lesson.getInstructor().getFullName(),
                            lesson.getVehicle().getVehicleNumber(),
                            lesson.getStatus(),
                            lp != null ? lp.getAttendanceStatus() : null,
                            lp != null ? lp.getPerformanceRating() : null,
                            lp != null ? List.copyOf(lp.getPracticedTopics()) : List.of(),
                            lp != null ? List.copyOf(lp.getImprovementAreas()) : List.of(),
                            lp != null ? lp.getInstructorComment() : null
                    );
                })
                .toList();

        List<PracticeTestResponse> practiceTests = practiceTestRepository
                .findByLearnerIdOrderByAttemptedAtDesc(learnerId)
                .stream()
                .map(progressMapper::toPracticeTestResponse)
                .toList();

        List<LogbookFeedbackItem> feedbackItems = allProgress.stream()
                .map(progressMapper::toFeedbackItem)
                .toList();

        LicenceResponse licence = licenceRepository.findTopByLearnerIdOrderByCreatedAtDescIdDesc(learnerId)
                .map(licenceService::toResponse)
                .orElse(null);

        List<RtoTestResponse> rtoTests = rtoTestRepository.findByLearnerIdOrderByAttemptNumberDesc(learnerId)
                .stream()
                .map(rtoTestService::toResponse)
                .toList();

        List<LogbookTimelineItem> timeline = buildTimeline(recentLessons, practiceTests, licence, rtoTests);

        return new LearnerLogbookResponse(
                learnerMapper.toResponse(learner),
                courseDto,
                enrollmentDto,
                lessonSummary,
                recentLessons,
                summary.skills(),
                practiceTests,
                feedbackItems,
                licence,
                rtoTests,
                timeline
        );
    }

    private List<LogbookTimelineItem> buildTimeline(
            List<LogbookLessonItem> lessons,
            List<PracticeTestResponse> tests,
            LicenceResponse licence,
            List<RtoTestResponse> rtoTests
    ) {
        List<LogbookTimelineItem> items = new ArrayList<>();

        for (LogbookLessonItem l : lessons) {
            String title = "Lesson #" + l.lessonId() + " (" + l.status().name().toLowerCase() + ")";
            String topicsText = l.practicedTopics() != null && !l.practicedTopics().isEmpty()
                    ? String.join(", ", l.practicedTopics()) + " practiced"
                    : "Instructor: " + l.instructorName();
            items.add(new LogbookTimelineItem(l.lessonDate(), "LESSON", title, topicsText));
        }

        for (PracticeTestResponse t : tests) {
            String title = t.testType().name().replace('_', ' ') + " Test";
            String details = "Score: " + t.score() + "% (" + (t.passed() ? "Passed" : "Needs Practice") + ")";
            items.add(new LogbookTimelineItem(
                    t.attemptedAt().atZone(ZoneOffset.UTC).toLocalDate(),
                    "PRACTICE_TEST",
                    title,
                    details
            ));
        }

        if (licence != null) {
            items.add(new LogbookTimelineItem(
                    licence.issueDate(),
                    "LICENCE_ISSUED",
                    "Learner's Licence Issued (" + licence.licenceNumber() + ")",
                    "Type: " + licence.licenceType() + ", Eligible from: " + licence.eligibilityDate()
            ));
            items.add(new LogbookTimelineItem(
                    licence.eligibilityDate(),
                    "LICENCE_ELIGIBILITY",
                    "Driving Test Eligibility Date",
                    licence.eligibleForTest() ? "Eligible for RTO driving test" : "Pending waiting period or renewal"
            ));
            items.add(new LogbookTimelineItem(
                    licence.expiryDate(),
                    "LICENCE_EXPIRY",
                    "Learner's Licence Expiry",
                    "Status: " + licence.status()
            ));
        }

        for (RtoTestResponse rto : rtoTests) {
            items.add(new LogbookTimelineItem(
                    rto.testDate(),
                    "RTO_TEST",
                    "RTO Test Attempt #" + rto.attemptNumber() + " (" + rto.testType() + ")",
                    "Center: " + rto.testCenter() + " | Status: " + rto.status() + " | Result: " + rto.result()
            ));
        }

        items.sort(Comparator.comparing(LogbookTimelineItem::date).reversed());
        return items;
    }
}
