package com.drivingschool.mapper;

import com.drivingschool.dto.AffectedLessonResponse;
import com.drivingschool.dto.AuditLogResponse;
import com.drivingschool.dto.BreakdownResponse;
import com.drivingschool.dto.LessonVehicleChangeResponse;
import com.drivingschool.dto.NotificationResponse;
import com.drivingschool.dto.ReplacementVehicleResponse;
import com.drivingschool.entity.AuditLog;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonVehicleChange;
import com.drivingschool.entity.Notification;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.entity.VehicleBreakdown;
import org.springframework.stereotype.Component;

/**
 * Maps Phase 4 breakdown, vehicle change, notification, and audit entities to DTOs.
 */
@Component
public class BreakdownMapper {

    public BreakdownResponse toBreakdownResponse(VehicleBreakdown breakdown) {
        return new BreakdownResponse(
                breakdown.getId(),
                breakdown.getVehicle().getId(),
                breakdown.getVehicle().getVehicleNumber(),
                breakdown.getReportedBy().getId(),
                breakdown.getReportedBy().getFullName(),
                breakdown.getReportedAt(),
                breakdown.getReason(),
                breakdown.getSeverity(),
                breakdown.getStatus(),
                breakdown.getResolvedAt(),
                breakdown.getResolvedBy() != null ? breakdown.getResolvedBy().getId() : null
        );
    }

    public AffectedLessonResponse toAffectedLessonResponse(Lesson lesson) {
        return new AffectedLessonResponse(
                lesson.getId(),
                lesson.getLearner().getId(),
                lesson.getLearner().getFullName(),
                lesson.getLessonDate(),
                lesson.getStartTime(),
                lesson.getEndTime(),
                lesson.getInstructor().getId(),
                lesson.getInstructor().getFullName(),
                lesson.getVehicle().getId(),
                lesson.getVehicle().getVehicleNumber(),
                lesson.getStatus()
        );
    }

    public ReplacementVehicleResponse toReplacementVehicleResponse(Vehicle vehicle) {
        return new ReplacementVehicleResponse(
                vehicle.getId(),
                vehicle.getVehicleNumber(),
                vehicle.getModel(),
                vehicle.getVehicleType()
        );
    }

    public LessonVehicleChangeResponse toVehicleChangeResponse(LessonVehicleChange change) {
        return new LessonVehicleChangeResponse(
                change.getId(),
                change.getLesson().getId(),
                change.getOldVehicle().getId(),
                change.getOldVehicle().getVehicleNumber(),
                change.getNewVehicle().getId(),
                change.getNewVehicle().getVehicleNumber(),
                change.getReason(),
                change.getChangedBy().getId(),
                change.getChangedBy().getFullName(),
                change.getChangedAt()
        );
    }

    public NotificationResponse toNotificationResponse(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getRecipientUser() != null ? notification.getRecipientUser().getId() : null,
                notification.getLesson() != null ? notification.getLesson().getId() : null,
                notification.getNotificationType(),
                notification.getMessage(),
                notification.isRead(),
                notification.getCreatedAt()
        );
    }

    public AuditLogResponse toAuditLogResponse(AuditLog log) {
        return new AuditLogResponse(
                log.getId(),
                log.getActorLabel(),
                log.getAction(),
                log.getEntityType(),
                log.getEntityId(),
                log.getLesson() != null ? log.getLesson().getId() : null,
                log.getOldVehicle() != null ? log.getOldVehicle().getId() : null,
                log.getNewVehicle() != null ? log.getNewVehicle().getId() : null,
                log.getReason(),
                log.getDetails(),
                log.getCreatedAt()
        );
    }
}
