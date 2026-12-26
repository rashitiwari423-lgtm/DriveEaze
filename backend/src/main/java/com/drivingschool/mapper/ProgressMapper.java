package com.drivingschool.mapper;

import com.drivingschool.dto.LearnerSkillProgressResponse;
import com.drivingschool.dto.LessonProgressResponse;
import com.drivingschool.dto.LogbookFeedbackItem;
import com.drivingschool.dto.PracticeTestResponse;
import com.drivingschool.dto.SkillResponse;
import com.drivingschool.entity.LearnerSkillProgress;
import com.drivingschool.entity.LessonProgress;
import com.drivingschool.entity.PracticeTest;
import com.drivingschool.entity.Skill;
import com.drivingschool.entity.SkillStatus;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Maps Phase 5 progress, skill, feedback, and practice-test entities to API DTOs.
 */
@Component
public class ProgressMapper {

    public LessonProgressResponse toLessonProgressResponse(LessonProgress progress) {
        return new LessonProgressResponse(
                progress.getId(),
                progress.getLesson().getId(),
                progress.getLesson().getLessonDate(),
                progress.getLesson().getStartTime(),
                progress.getLesson().getEndTime(),
                progress.getLesson().getStatus(),
                progress.getLearner().getId(),
                progress.getLearner().getFullName(),
                progress.getInstructor().getId(),
                progress.getInstructor().getFullName(),
                progress.getPerformanceRating(),
                progress.getAttendanceStatus(),
                List.copyOf(progress.getPracticedTopics()),
                List.copyOf(progress.getImprovementAreas()),
                progress.getInstructorComment(),
                progress.getCreatedAt(),
                progress.getUpdatedAt()
        );
    }

    public LogbookFeedbackItem toFeedbackItem(LessonProgress progress) {
        return new LogbookFeedbackItem(
                progress.getId(),
                progress.getLesson().getId(),
                progress.getLesson().getLessonDate(),
                progress.getInstructor().getFullName(),
                progress.getPerformanceRating(),
                progress.getAttendanceStatus(),
                List.copyOf(progress.getPracticedTopics()),
                List.copyOf(progress.getImprovementAreas()),
                progress.getInstructorComment(),
                progress.getCreatedAt()
        );
    }

    public SkillResponse toSkillResponse(Skill skill) {
        return new SkillResponse(
                skill.getId(),
                skill.getName(),
                skill.getVehicleType(),
                skill.getDescription(),
                skill.isActive()
        );
    }

    public LearnerSkillProgressResponse toLearnerSkillResponse(LearnerSkillProgress progress) {
        return new LearnerSkillProgressResponse(
                progress.getSkill().getId(),
                progress.getSkill().getName(),
                progress.getSkill().getVehicleType(),
                progress.getStatus(),
                progress.getScore(),
                progress.getInstructorComment(),
                progress.getLastUpdatedAt()
        );
    }

    public LearnerSkillProgressResponse unstartedSkillResponse(Skill skill) {
        return new LearnerSkillProgressResponse(
                skill.getId(),
                skill.getName(),
                skill.getVehicleType(),
                SkillStatus.NOT_STARTED,
                0,
                null,
                null
        );
    }

    public PracticeTestResponse toPracticeTestResponse(PracticeTest test) {
        return new PracticeTestResponse(
                test.getId(),
                test.getLearner().getId(),
                test.getTestType(),
                test.getTotalQuestions(),
                test.getCorrectAnswers(),
                test.getScore(),
                test.isPassed(),
                test.getAttemptedAt()
        );
    }
}
