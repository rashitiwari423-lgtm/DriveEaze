package com.drivingschool.service;

import com.drivingschool.dto.NotificationResponse;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.Notification;
import com.drivingschool.entity.NotificationType;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.BreakdownMapper;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.NotificationRepository;
import com.drivingschool.security.CustomUserDetails;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lightweight Phase 4 service recording operational notification events for learners and instructors.
 */
@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final LessonRepository lessonRepository;
    private final LearnerService learnerService;
    private final BreakdownMapper breakdownMapper;

    public NotificationService(
            NotificationRepository notificationRepository,
            LessonRepository lessonRepository,
            LearnerService learnerService,
            BreakdownMapper breakdownMapper
    ) {
        this.notificationRepository = notificationRepository;
        this.lessonRepository = lessonRepository;
        this.learnerService = learnerService;
        this.breakdownMapper = breakdownMapper;
    }

    @Transactional
    public void recordVehicleReplaced(Lesson lesson, Vehicle oldVehicle, Vehicle newVehicle) {
        String message = String.format(
                "Your lesson vehicle has been changed from %s to %s due to a vehicle breakdown.",
                oldVehicle.getVehicleNumber(),
                newVehicle.getVehicleNumber()
        );
        saveForLessonParticipants(lesson, NotificationType.VEHICLE_REPLACED, message);
    }

    @Transactional
    public void recordReplacementUnavailable(Lesson lesson, String reason) {
        String message = String.format(
                "No replacement vehicle is currently available for your %s lesson (%s). Staff will reschedule it shortly.",
                lesson.getLessonDate(),
                reason
        );
        saveForLessonParticipants(lesson, NotificationType.REPLACEMENT_UNAVAILABLE, message);
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getMyNotifications(CustomUserDetails actor) {
        return notificationRepository.findByRecipientUserIdOrderByCreatedAtDesc(actor.getId())
                .stream()
                .map(breakdownMapper::toNotificationResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getNotificationsForLesson(Long lessonId, CustomUserDetails actor) {
        Lesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException("Lesson not found with id: " + lessonId));
        if (actor.getRole() == Role.LEARNER) {
            learnerService.enforceLearnerReadAccess(lesson.getLearner(), actor);
        }
        return notificationRepository.findByLessonIdOrderByCreatedAtDesc(lessonId)
                .stream()
                .map(breakdownMapper::toNotificationResponse)
                .toList();
    }

    private void saveForLessonParticipants(Lesson lesson, NotificationType type, String message) {
        Set<User> recipients = new LinkedHashSet<>();
        if (lesson.getLearner().getUser() != null) {
            recipients.add(lesson.getLearner().getUser());
        }
        if (lesson.getInstructor().getUser() != null) {
            recipients.add(lesson.getInstructor().getUser());
        }

        if (recipients.isEmpty()) {
            Notification event = new Notification();
            event.setLesson(lesson);
            event.setNotificationType(type);
            event.setMessage(message);
            notificationRepository.save(event);
            return;
        }

        List<Notification> batch = new ArrayList<>();
        for (User recipient : recipients) {
            Notification n = new Notification();
            n.setRecipientUser(recipient);
            n.setLesson(lesson);
            n.setNotificationType(type);
            n.setMessage(message);
            batch.add(n);
        }
        notificationRepository.saveAll(batch);
    }
}
