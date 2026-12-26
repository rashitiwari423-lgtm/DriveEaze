package com.drivingschool.dto;

import java.util.List;

/**
 * Server-calculated progress statistics and skill/feedback/test summary for a learner.
 */
public record LearnerProgressSummaryResponse(
        Long learnerId,
        String learnerName,
        int totalLessons,
        int completedLessons,
        int remainingLessons,
        double completionPercentage,
        double averagePerformance,
        int skillsConfidentCount,
        int skillsImprovingCount,
        int practiceTestsAttempted,
        int practiceTestsPassed,
        double practiceTestAverageScore,
        List<LearnerSkillProgressResponse> skills,
        List<LogbookFeedbackItem> recentFeedback
) {
}
