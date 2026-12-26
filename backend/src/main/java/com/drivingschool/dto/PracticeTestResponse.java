package com.drivingschool.dto;

import com.drivingschool.entity.PracticeTestType;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * Safe API response representation of a PracticeTest attempt.
 */
public record PracticeTestResponse(
        Long id,
        Long learnerId,
        PracticeTestType testType,
        int totalQuestions,
        int correctAnswers,
        BigDecimal score,
        boolean passed,
        Instant attemptedAt
) {
}
