package com.drivingschool.repository;

import com.drivingschool.entity.AuditLog;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for operational audit trail entries.
 */
public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    List<AuditLog> findByLessonIdOrderByCreatedAtDesc(Long lessonId);

    List<AuditLog> findByEntityTypeAndEntityIdOrderByCreatedAtDesc(String entityType, Long entityId);

    long countByLessonId(Long lessonId);
}
