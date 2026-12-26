package com.drivingschool.repository;

import com.drivingschool.entity.LessonStatusHistory;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Append-only repository for lesson scheduling and status transition history.
 */
public interface LessonStatusHistoryRepository extends JpaRepository<LessonStatusHistory, Long> {

    List<LessonStatusHistory> findByLessonIdOrderByChangedAtAsc(Long lessonId);
}
