package com.drivingschool.repository;

import com.drivingschool.entity.Notification;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for operational Phase 4 notification events.
 */
public interface NotificationRepository extends JpaRepository<Notification, Long> {

    @EntityGraph(attributePaths = {"recipientUser", "lesson"})
    List<Notification> findByRecipientUserIdOrderByCreatedAtDesc(Long recipientUserId);

    @EntityGraph(attributePaths = {"recipientUser", "lesson"})
    List<Notification> findByLessonIdOrderByCreatedAtDesc(Long lessonId);
}
