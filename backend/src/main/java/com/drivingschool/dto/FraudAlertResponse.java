package com.drivingschool.dto;

import com.drivingschool.entity.AlertSeverity;
import com.drivingschool.entity.AlertStatus;
import com.drivingschool.entity.FraudAlertType;
import java.time.Instant;
import java.time.LocalDate;

public record FraudAlertResponse(
        Long id,
        Long learnerId,
        String learnerName,
        Long lessonId,
        LocalDate alertDate,
        FraudAlertType type,
        String message,
        AlertSeverity severity,
        AlertStatus status,
        Instant createdAt,
        Instant resolvedAt,
        Long resolvedByUserId,
        String resolvedByName
) {
}
