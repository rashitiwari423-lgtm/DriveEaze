package com.drivingschool.dto;

import com.drivingschool.entity.PracticeTestType;
import com.drivingschool.entity.SkillStatus;
import com.drivingschool.entity.SkillVehicleType;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Safe public projection of learner progress; excludes contact info, payments, licences, and internal IDs.
 */
public record SharedProgressResponse(
        String learnerName,
        String courseName,
        int totalLessons,
        int completedLessons,
        int remainingLessons,
        double completionPercentage,
        List<PublicSkillItem> skills,
        List<PublicFeedbackItem> recentFeedback,
        List<PublicPracticeTestItem> practiceTests
) {
    public record PublicSkillItem(
            String skillName,
            SkillVehicleType vehicleType,
            SkillStatus status,
            int score
    ) {
    }

    public record PublicFeedbackItem(
            LocalDate lessonDate,
            int performanceRating,
            List<String> practicedTopics,
            String instructorComment
    ) {
    }

    public record PublicPracticeTestItem(
            PracticeTestType testType,
            int totalQuestions,
            int correctAnswers,
            BigDecimal score,
            boolean passed,
            Instant attemptedAt
    ) {
    }
}
