package com.drivingschool.service;

import com.drivingschool.dto.FraudAlertResponse;
import com.drivingschool.dto.FraudScanResponse;
import com.drivingschool.entity.AlertSeverity;
import com.drivingschool.entity.AlertStatus;
import com.drivingschool.entity.FraudAlert;
import com.drivingschool.entity.FraudAlertType;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.ForbiddenOperationException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.repository.AuditLogRepository;
import com.drivingschool.repository.FraudAlertRepository;
import com.drivingschool.repository.LessonProgressRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.security.CustomUserDetails;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Simple rule-based suspicious activity and fraud alert service.
 * Alerts flag anomalies for staff/owner review without automatically blocking learners.
 */
@Service
public class FraudAlertService {

    public static final int MAX_DAILY_LESSONS = 4;
    public static final int SUSPICIOUS_MODIFICATION_THRESHOLD = 5;
    private static final List<AlertStatus> ACTIVE_ALERT_STATUSES =
            List.of(AlertStatus.OPEN, AlertStatus.REVIEWED);

    private final FraudAlertRepository alertRepository;
    private final LessonRepository lessonRepository;
    private final LessonProgressRepository progressRepository;
    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    public FraudAlertService(
            FraudAlertRepository alertRepository,
            LessonRepository lessonRepository,
            LessonProgressRepository progressRepository,
            AuditLogRepository auditLogRepository,
            UserRepository userRepository
    ) {
        this.alertRepository = alertRepository;
        this.lessonRepository = lessonRepository;
        this.progressRepository = progressRepository;
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public FraudScanResponse runRecentScan() {
        LocalDate from = LocalDate.now().minusDays(30);
        LocalDate to = LocalDate.now().plusDays(14);
        List<Lesson> recentLessons = lessonRepository.findByLessonDateBetweenOrderByLessonDateDescStartTimeAsc(from, to);
        int created = evaluateLessons(recentLessons);
        return new FraudScanResponse("Fraud scan completed", created);
    }

    @Transactional
    public int checkLearnerDayAndOverlap(Long learnerId, LocalDate date) {
        List<Lesson> learnerLessons = lessonRepository.findByLearnerIdOrderByLessonDateDescStartTimeDesc(learnerId)
                .stream()
                .filter(l -> date.equals(l.getLessonDate()))
                .toList();
        return evaluateLessons(learnerLessons);
    }

    @Transactional
    public int checkLessonActivity(Lesson lesson) {
        int created = checkLearnerDayAndOverlap(lesson.getLearner().getId(), lesson.getLessonDate());
        if (checkSuspiciousModifications(lesson)) {
            created++;
        }
        return created;
    }

    @Transactional(readOnly = true)
    public List<FraudAlertResponse> getAlerts(
            AlertStatus status,
            AlertSeverity severity,
            FraudAlertType type,
            CustomUserDetails actor
    ) {
        return alertRepository.findAllByOrderByCreatedAtDescIdDesc().stream()
                .filter(a -> status == null || a.getStatus() == status)
                .filter(a -> severity == null || a.getSeverity() == severity)
                .filter(a -> type == null || a.getType() == type)
                .filter(a -> isVisibleToActor(a, actor))
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public FraudAlertResponse getAlertById(Long id, CustomUserDetails actor) {
        FraudAlert alert = requireAlert(id);
        if (!isVisibleToActor(alert, actor)) {
            throw new ForbiddenOperationException("You do not have permission to view this alert.");
        }
        return toResponse(alert);
    }

    @Transactional
    public FraudAlertResponse reviewAlert(Long id) {
        FraudAlert alert = requireAlert(id);
        if (alert.getStatus() != AlertStatus.OPEN) {
            throw new BusinessRuleException("Only OPEN alerts can be marked as REVIEWED.");
        }
        alert.setStatus(AlertStatus.REVIEWED);
        return toResponse(alertRepository.save(alert));
    }

    @Transactional
    public FraudAlertResponse resolveAlert(Long id, CustomUserDetails actor) {
        FraudAlert alert = requireAlert(id);
        if (alert.getStatus() != AlertStatus.OPEN && alert.getStatus() != AlertStatus.REVIEWED) {
            throw new BusinessRuleException("Only OPEN or REVIEWED alerts can be resolved.");
        }
        alert.setStatus(AlertStatus.RESOLVED);
        alert.setResolvedAt(Instant.now());
        alert.setResolvedBy(findActorUser(actor));
        return toResponse(alertRepository.save(alert));
    }

    @Transactional
    public FraudAlertResponse dismissAlert(Long id, CustomUserDetails actor) {
        FraudAlert alert = requireAlert(id);
        if (alert.getStatus() != AlertStatus.OPEN && alert.getStatus() != AlertStatus.REVIEWED) {
            throw new BusinessRuleException("Only OPEN or REVIEWED alerts can be dismissed.");
        }
        alert.setStatus(AlertStatus.DISMISSED);
        alert.setResolvedAt(Instant.now());
        alert.setResolvedBy(findActorUser(actor));
        return toResponse(alertRepository.save(alert));
    }

    private int evaluateLessons(List<Lesson> lessons) {
        int created = 0;

        // Rule 1 & Rule 2: Group non-cancelled lessons by learner + date
        Map<String, List<Lesson>> byLearnerAndDate = lessons.stream()
                .filter(l -> l.getStatus() != LessonStatus.CANCELLED)
                .collect(Collectors.groupingBy(l -> l.getLearner().getId() + "_" + l.getLessonDate()));

        for (List<Lesson> dayLessons : byLearnerAndDate.values()) {
            created += checkTooManyCompletedLessons(dayLessons);
            created += checkOverlappingLessons(dayLessons);
        }

        // Rule 3 & Rule 4: Per-lesson missing progress and suspicious modifications
        for (Lesson lesson : lessons) {
            if (checkMissingProgress(lesson)) {
                created++;
            }
            if (checkSuspiciousModifications(lesson)) {
                created++;
            }
        }
        return created;
    }

    private int checkTooManyCompletedLessons(List<Lesson> dayLessons) {
        List<Lesson> completed = dayLessons.stream()
                .filter(l -> l.getStatus() == LessonStatus.COMPLETED)
                .toList();
        if (completed.size() <= MAX_DAILY_LESSONS) {
            return 0;
        }
        Lesson sample = completed.get(0);
        Learner learner = sample.getLearner();
        LocalDate date = sample.getLessonDate();

        if (alertRepository.existsByLearnerIdAndTypeAndAlertDateAndStatusIn(
                learner.getId(), FraudAlertType.TOO_MANY_LESSONS, date, ACTIVE_ALERT_STATUSES)) {
            return 0;
        }

        createAlert(
                learner,
                sample,
                date,
                FraudAlertType.TOO_MANY_LESSONS,
                AlertSeverity.HIGH,
                learner.getFullName() + " has " + completed.size()
                        + " completed lessons on " + date + " (limit: " + MAX_DAILY_LESSONS + ")."
        );
        return 1;
    }

    private int checkOverlappingLessons(List<Lesson> dayLessons) {
        int created = 0;
        for (int i = 0; i < dayLessons.size(); i++) {
            for (int j = i + 1; j < dayLessons.size(); j++) {
                Lesson a = dayLessons.get(i);
                Lesson b = dayLessons.get(j);
                boolean overlaps = a.getStartTime().isBefore(b.getEndTime())
                        && a.getEndTime().isAfter(b.getStartTime());
                if (!overlaps) {
                    continue;
                }
                if (alertRepository.existsByLessonIdAndTypeAndStatusIn(
                        b.getId(), FraudAlertType.OVERLAPPING_LESSONS, ACTIVE_ALERT_STATUSES)) {
                    continue;
                }
                createAlert(
                        b.getLearner(),
                        b,
                        b.getLessonDate(),
                        FraudAlertType.OVERLAPPING_LESSONS,
                        AlertSeverity.HIGH,
                        "Overlapping lessons #" + a.getId() + " and #" + b.getId()
                                + " detected for " + b.getLearner().getFullName() + " on " + b.getLessonDate() + "."
                );
                created++;
            }
        }
        return created;
    }

    private boolean checkMissingProgress(Lesson lesson) {
        if (lesson.getStatus() != LessonStatus.COMPLETED) {
            return false;
        }
        if (progressRepository.existsByLessonId(lesson.getId())) {
            return false;
        }
        if (alertRepository.existsByLessonIdAndTypeAndStatusIn(
                lesson.getId(), FraudAlertType.MISSING_PROGRESS, ACTIVE_ALERT_STATUSES)) {
            return false;
        }
        createAlert(
                lesson.getLearner(),
                lesson,
                lesson.getLessonDate(),
                FraudAlertType.MISSING_PROGRESS,
                AlertSeverity.MEDIUM,
                "Lesson #" + lesson.getId() + " is marked COMPLETED without a recorded progress entry."
        );
        return true;
    }

    private boolean checkSuspiciousModifications(Lesson lesson) {
        long modCount = auditLogRepository.countByLessonId(lesson.getId());
        if (modCount < SUSPICIOUS_MODIFICATION_THRESHOLD) {
            return false;
        }
        if (alertRepository.existsByLessonIdAndTypeAndStatusIn(
                lesson.getId(), FraudAlertType.SUSPICIOUS_MODIFICATION, ACTIVE_ALERT_STATUSES)) {
            return false;
        }
        createAlert(
                lesson.getLearner(),
                lesson,
                lesson.getLessonDate(),
                FraudAlertType.SUSPICIOUS_MODIFICATION,
                AlertSeverity.MEDIUM,
                "Lesson #" + lesson.getId() + " has " + modCount + " recorded manual modifications."
        );
        return true;
    }

    private void createAlert(
            Learner learner,
            Lesson lesson,
            LocalDate alertDate,
            FraudAlertType type,
            AlertSeverity severity,
            String message
    ) {
        FraudAlert alert = new FraudAlert();
        alert.setLearner(learner);
        alert.setLesson(lesson);
        alert.setAlertDate(alertDate);
        alert.setType(type);
        alert.setSeverity(severity);
        alert.setMessage(message);
        alert.setStatus(AlertStatus.OPEN);
        alertRepository.save(alert);
    }

    private boolean isVisibleToActor(FraudAlert alert, CustomUserDetails actor) {
        if (actor.getRole() == Role.OWNER || actor.getRole() == Role.STAFF) {
            return true;
        }
        if (actor.getRole() == Role.INSTRUCTOR && alert.getLesson() != null
                && alert.getLesson().getInstructor().getUser() != null) {
            return alert.getLesson().getInstructor().getUser().getId().equals(actor.getId());
        }
        return false;
    }

    private FraudAlert requireAlert(Long id) {
        return alertRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Fraud alert not found with id: " + id));
    }

    private User findActorUser(CustomUserDetails actor) {
        return actor != null ? userRepository.findById(actor.getId()).orElse(null) : null;
    }

    private FraudAlertResponse toResponse(FraudAlert a) {
        return new FraudAlertResponse(
                a.getId(),
                a.getLearner() != null ? a.getLearner().getId() : null,
                a.getLearner() != null ? a.getLearner().getFullName() : null,
                a.getLesson() != null ? a.getLesson().getId() : null,
                a.getAlertDate(),
                a.getType(),
                a.getMessage(),
                a.getSeverity(),
                a.getStatus(),
                a.getCreatedAt(),
                a.getResolvedAt(),
                a.getResolvedBy() != null ? a.getResolvedBy().getId() : null,
                a.getResolvedBy() != null ? a.getResolvedBy().getFullName() : null
        );
    }
}
