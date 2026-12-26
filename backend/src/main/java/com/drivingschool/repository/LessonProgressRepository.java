package com.drivingschool.repository;

import com.drivingschool.entity.LessonProgress;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Data access repository for lesson progress and instructor feedback records.
 */
public interface LessonProgressRepository extends JpaRepository<LessonProgress, Long> {

    boolean existsByLessonId(Long lessonId);

    @EntityGraph(attributePaths = {"lesson", "lesson.vehicle", "lesson.enrollment", "lesson.enrollment.course", "learner", "instructor"})
    Optional<LessonProgress> findByLessonId(Long lessonId);

    @EntityGraph(attributePaths = {"lesson", "lesson.vehicle", "learner", "instructor"})
    List<LessonProgress> findByLearnerIdOrderByCreatedAtDesc(Long learnerId);

    @Query("SELECT AVG(lp.performanceRating) FROM LessonProgress lp WHERE lp.learner.id = :learnerId")
    Double findAveragePerformanceByLearnerId(@Param("learnerId") Long learnerId);
}
