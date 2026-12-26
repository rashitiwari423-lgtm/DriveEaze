package com.drivingschool.repository;

import com.drivingschool.entity.Course;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for configurable driving courses.
 */
public interface CourseRepository extends JpaRepository<Course, Long> {

    List<Course> findByActiveTrueOrderByIdAsc();

    List<Course> findAllByOrderByIdAsc();

    boolean existsByNameIgnoreCase(String name);
}
