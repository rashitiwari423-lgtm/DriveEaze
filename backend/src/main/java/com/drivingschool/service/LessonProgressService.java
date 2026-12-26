package com.drivingschool.service;

import com.drivingschool.dto.CreateLessonProgressRequest;
import com.drivingschool.dto.LessonProgressResponse;
import com.drivingschool.dto.LogbookFeedbackItem;
import com.drivingschool.dto.UpdateLessonProgressRequest;
import com.drivingschool.entity.AttendanceStatus;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonProgress;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.SkillVehicleType;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ForbiddenOperationException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.ProgressMapper;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.LessonProgressRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.security.LearnerAccessPolicy;
import com.drivingschool.util.SkillStatusMapper;
import com.drivingschool.util.TextNormalizer;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service handling lesson progress submission, duplicate prevention, lesson completion,
 * enrollment lesson counters, and automatic learner skill progression.
 */
@Service
public class LessonProgressService {

    private final LessonProgressRepository progressRepository;
    private final LessonRepository lessonRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final SkillProgressService skillProgressService;
    private final LearnerService learnerService;
    private final LearnerAccessPolicy learnerAccessPolicy;
    private final ProgressMapper progressMapper;
    private final FraudAlertService fraudAlertService;

    public LessonProgressService(
            LessonProgressRepository progressRepository,
            LessonRepository lessonRepository,
            EnrollmentRepository enrollmentRepository,
            SkillProgressService skillProgressService,
            LearnerService learnerService,
            LearnerAccessPolicy learnerAccessPolicy,
            ProgressMapper progressMapper,
            FraudAlertService fraudAlertService
    ) {
        this.progressRepository = progressRepository;
        this.lessonRepository = lessonRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.skillProgressService = skillProgressService;
        this.learnerService = learnerService;
        this.learnerAccessPolicy = learnerAccessPolicy;
        this.progressMapper = progressMapper;
        this.fraudAlertService = fraudAlertService;
    }

    @Transactional
    public LessonProgressResponse createProgress(
            Long lessonId,
            CreateLessonProgressRequest request,
            CustomUserDetails actor
    ) {
        Lesson lesson = requireLesson(lessonId);
        enforceProgressWriteAccess(lesson, actor);

        if (lesson.getStatus() == LessonStatus.CANCELLED) {
            throw new BusinessRuleException("Cannot record progress for a cancelled lesson.");
        }

        if (progressRepository.existsByLessonId(lessonId)) {
            throw new DuplicateRecordException(
                    "Progress has already been recorded for this lesson. Use PUT to update it."
            );
        }

        LessonProgress progress = new LessonProgress();
        progress.setLesson(lesson);
        progress.setLearner(lesson.getLearner());
        progress.setInstructor(lesson.getInstructor());
        applyProgressFields(
                progress,
                request.performanceRating(),
                request.attendanceStatus(),
                request.practicedTopics(),
                request.improvementAreas(),
                request.instructorComment()
        );

        LessonProgress saved = progressRepository.save(progress);
        syncLessonCompletionAndEnrollment(lesson, null, request.attendanceStatus());
        triggerSkillUpdatesIfAttended(lesson, saved);
        fraudAlertService.checkLearnerDayAndOverlap(lesson.getLearner().getId(), lesson.getLessonDate());

        return progressMapper.toLessonProgressResponse(saved);
    }

    @Transactional
    public LessonProgressResponse updateProgress(
            Long lessonId,
            UpdateLessonProgressRequest request,
            CustomUserDetails actor
    ) {
        Lesson lesson = requireLesson(lessonId);
        enforceProgressWriteAccess(lesson, actor);

        LessonProgress progress = progressRepository.findByLessonId(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No progress record exists yet for lesson id: " + lessonId
                ));

        AttendanceStatus previousAttendance = progress.getAttendanceStatus();
        applyProgressFields(
                progress,
                request.performanceRating(),
                request.attendanceStatus(),
                request.practicedTopics(),
                request.improvementAreas(),
                request.instructorComment()
        );

        LessonProgress saved = progressRepository.save(progress);
        syncLessonCompletionAndEnrollment(lesson, previousAttendance, request.attendanceStatus());
        triggerSkillUpdatesIfAttended(lesson, saved);
        fraudAlertService.checkLearnerDayAndOverlap(lesson.getLearner().getId(), lesson.getLessonDate());

        return progressMapper.toLessonProgressResponse(saved);
    }

    @Transactional(readOnly = true)
    public LessonProgressResponse getProgressForLesson(Long lessonId, CustomUserDetails actor) {
        Lesson lesson = requireLesson(lessonId);
        enforceProgressReadAccess(lesson, actor);

        LessonProgress progress = progressRepository.findByLessonId(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Progress has not been recorded for lesson id: " + lessonId
                ));
        return progressMapper.toLessonProgressResponse(progress);
    }

    @Transactional(readOnly = true)
    public List<LogbookFeedbackItem> getLearnerFeedback(Long learnerId, CustomUserDetails actor) {
        var learner = learnerService.requireLearner(learnerId);
        learnerAccessPolicy.enforceReadAccess(learner, actor);

        return progressRepository.findByLearnerIdOrderByCreatedAtDesc(learnerId)
                .stream()
                .map(progressMapper::toFeedbackItem)
                .toList();
    }

    private void syncLessonCompletionAndEnrollment(
            Lesson lesson,
            AttendanceStatus previousAttendance,
            AttendanceStatus newAttendance
    ) {
        boolean wasAttended = previousAttendance == AttendanceStatus.PRESENT
                || previousAttendance == AttendanceStatus.LATE
                || lesson.getStatus() == LessonStatus.COMPLETED;
        boolean nowAttended = newAttendance == AttendanceStatus.PRESENT
                || newAttendance == AttendanceStatus.LATE;

        Enrollment enrollment = lesson.getEnrollment();
        int total = Math.max(0, enrollment.getTotalLessons());

        if (!wasAttended && nowAttended) {
            lesson.setStatus(LessonStatus.COMPLETED);
            lessonRepository.save(lesson);

            int nextCompleted = Math.min(total, enrollment.getCompletedLessons() + 1);
            enrollment.setCompletedLessons(nextCompleted);
            enrollment.setRemainingLessons(Math.max(0, total - nextCompleted));
            enrollmentRepository.save(enrollment);
        } else if (previousAttendance != null && wasAttended && !nowAttended) {
            lesson.setStatus(LessonStatus.SCHEDULED);
            lessonRepository.save(lesson);

            int nextCompleted = Math.max(0, enrollment.getCompletedLessons() - 1);
            enrollment.setCompletedLessons(nextCompleted);
            enrollment.setRemainingLessons(Math.max(0, total - nextCompleted));
            enrollmentRepository.save(enrollment);
        }
    }

    private void triggerSkillUpdatesIfAttended(Lesson lesson, LessonProgress saved) {
        if (saved.getAttendanceStatus() == AttendanceStatus.ABSENT) {
            return;
        }
        SkillVehicleType vehicleType = SkillStatusMapper.mapCourseVehicleType(
                lesson.getEnrollment().getCourse().getVehicleType()
        );
        skillProgressService.applyLessonTopicsUpdate(
                lesson.getLearner(),
                vehicleType,
                saved.getPerformanceRating(),
                saved.getPracticedTopics(),
                saved.getImprovementAreas(),
                saved.getInstructorComment()
        );
    }

    private void applyProgressFields(
            LessonProgress progress,
            Integer rating,
            AttendanceStatus attendance,
            List<String> practicedTopics,
            List<String> improvementAreas,
            String comment
    ) {
        progress.setPerformanceRating(rating);
        progress.setAttendanceStatus(attendance);
        progress.setPracticedTopics(cleanStringList(practicedTopics));
        progress.setImprovementAreas(cleanStringList(improvementAreas));
        progress.setInstructorComment(TextNormalizer.trimToNull(comment));
    }

    private List<String> cleanStringList(List<String> raw) {
        if (raw == null) {
            return List.of();
        }
        return raw.stream()
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .toList();
    }

    private Lesson requireLesson(Long lessonId) {
        return lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException("Lesson not found with id: " + lessonId));
    }

    private void enforceProgressWriteAccess(Lesson lesson, CustomUserDetails actor) {
        if (actor.getRole() == Role.OWNER || actor.getRole() == Role.STAFF) {
            return;
        }
        if (actor.getRole() == Role.INSTRUCTOR
                && lesson.getInstructor().getUser() != null
                && lesson.getInstructor().getUser().getId().equals(actor.getId())) {
            return;
        }
        throw new ForbiddenOperationException(
                "Only the assigned instructor or an administrator may submit progress for this lesson."
        );
    }

    private void enforceProgressReadAccess(Lesson lesson, CustomUserDetails actor) {
        if (actor.getRole() == Role.OWNER || actor.getRole() == Role.STAFF) {
            return;
        }
        if (actor.getRole() == Role.INSTRUCTOR
                && lesson.getInstructor().getUser() != null
                && lesson.getInstructor().getUser().getId().equals(actor.getId())) {
            return;
        }
        if (actor.getRole() == Role.LEARNER) {
            learnerService.enforceLearnerReadAccess(lesson.getLearner(), actor);
            return;
        }
        throw new ForbiddenOperationException("You do not have permission to view this lesson's progress.");
    }
}
