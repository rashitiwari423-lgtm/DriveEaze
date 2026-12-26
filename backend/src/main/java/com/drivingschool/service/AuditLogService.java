package com.drivingschool.service;

import com.drivingschool.dto.AuditLogResponse;
import com.drivingschool.entity.AuditAction;
import com.drivingschool.entity.AuditLog;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.User;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.mapper.BreakdownMapper;
import com.drivingschool.repository.AuditLogRepository;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.util.TextNormalizer;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service persisting operational audit log entries for breakdown and replacement actions.
 */
@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;
    private final BreakdownMapper breakdownMapper;

    public AuditLogService(
            AuditLogRepository auditLogRepository,
            UserRepository userRepository,
            BreakdownMapper breakdownMapper
    ) {
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
        this.breakdownMapper = breakdownMapper;
    }

    @Transactional
    public void recordAction(
            CustomUserDetails actor,
            AuditAction action,
            String entityType,
            Long entityId,
            Lesson lesson,
            Vehicle oldVehicle,
            Vehicle newVehicle,
            String reason,
            String details
    ) {
        User actorUser = actor != null ? userRepository.findById(actor.getId()).orElse(null) : null;
        String actorLabel = actor != null
                ? actor.getRole().name() + "-" + actor.getId()
                : "SYSTEM";

        AuditLog entry = new AuditLog();
        entry.setActorUser(actorUser);
        entry.setActorLabel(actorLabel);
        entry.setAction(action);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        entry.setLesson(lesson);
        entry.setOldVehicle(oldVehicle);
        entry.setNewVehicle(newVehicle);
        entry.setReason(TextNormalizer.trimToNull(reason));
        entry.setDetails(TextNormalizer.trimToNull(details));

        auditLogRepository.save(entry);
    }

    @Transactional(readOnly = true)
    public List<AuditLogResponse> getLessonAuditLogs(Long lessonId) {
        return auditLogRepository.findByLessonIdOrderByCreatedAtDesc(lessonId)
                .stream()
                .map(breakdownMapper::toAuditLogResponse)
                .toList();
    }
}
