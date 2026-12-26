package com.drivingschool.dto;

import com.drivingschool.entity.NotificationType;
import java.time.Instant;

/**
 * Safe API response representation of a persisted notification event.
 */
public record NotificationResponse(
        Long id,
        Long recipientUserId,
        Long lessonId,
        NotificationType notificationType,
        String message,
        boolean read,
        Instant createdAt
) {
}
