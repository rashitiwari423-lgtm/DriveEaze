package com.drivingschool.repository;

import com.drivingschool.entity.BreakdownAffectedLesson;
import com.drivingschool.entity.BreakdownRecoveryStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Repository for per-lesson breakdown recovery snapshot records.
 */
public interface BreakdownAffectedLessonRepository extends JpaRepository<BreakdownAffectedLesson, Long> {

    List<BreakdownAffectedLesson> findByBreakdownIdOrderByIdAsc(Long breakdownId);

    Optional<BreakdownAffectedLesson> findByBreakdownIdAndLessonId(Long breakdownId, Long lessonId);

    List<BreakdownAffectedLesson> findByLessonIdAndRecoveryStatus(
            Long lessonId,
            BreakdownRecoveryStatus recoveryStatus
    );

    boolean existsByBreakdownIdAndLessonId(Long breakdownId, Long lessonId);
}
