package com.drivingschool.dto;

import java.util.List;

/**
 * Centralized Digital Learner Logbook aggregating learner, course, enrollment, lessons,
 * skills, practice tests, instructor feedback, and timeline.
 */
public record LearnerLogbookResponse(
        LearnerResponse learner,
        CourseResponse course,
        EnrollmentResponse enrollment,
        LessonSummary lessonSummary,
        List<LogbookLessonItem> recentLessons,
        List<LearnerSkillProgressResponse> skills,
        List<PracticeTestResponse> practiceTests,
        List<LogbookFeedbackItem> instructorFeedback,
        LicenceResponse licence,
        List<RtoTestResponse> rtoTests,
        List<LogbookTimelineItem> timeline
) {
    public record LessonSummary(
            int totalLessons,
            int completedLessons,
            int remainingLessons,
            double completionPercentage,
            double averagePerformance,
            int skillsConfident,
            int skillsImproving,
            int practiceTestsAttempted,
            double practiceTestAverageScore
    ) {
    }
}
