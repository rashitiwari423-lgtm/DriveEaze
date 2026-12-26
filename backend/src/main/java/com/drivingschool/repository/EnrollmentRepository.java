package com.drivingschool.repository;

import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.EnrollmentStatus;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for learner course enrollments.
 */
public interface EnrollmentRepository extends JpaRepository<Enrollment, Long> {

    @Override
    @EntityGraph(attributePaths = {"learner", "course", "sourceEnquiry"})
    List<Enrollment> findAll();

    @EntityGraph(attributePaths = {"learner", "course", "sourceEnquiry"})
    List<Enrollment> findByLearnerIdOrderByCreatedAtDesc(Long learnerId);

    @EntityGraph(attributePaths = {"learner", "course", "sourceEnquiry"})
    List<Enrollment> findAllByOrderByCreatedAtDesc();

    boolean existsByLearnerIdAndCourseIdAndStatus(
            Long learnerId,
            Long courseId,
            EnrollmentStatus status
    );
}
