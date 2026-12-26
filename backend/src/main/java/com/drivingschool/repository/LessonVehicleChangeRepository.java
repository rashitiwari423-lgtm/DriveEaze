package com.drivingschool.repository;

import com.drivingschool.entity.LessonVehicleChange;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for immutable lesson vehicle replacement history.
 */
public interface LessonVehicleChangeRepository extends JpaRepository<LessonVehicleChange, Long> {

    @EntityGraph(attributePaths = {"lesson", "oldVehicle", "newVehicle", "changedBy"})
    List<LessonVehicleChange> findByLessonIdOrderByChangedAtDesc(Long lessonId);
}
