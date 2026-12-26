package com.drivingschool.repository;

import com.drivingschool.entity.PracticeTest;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for learner theory and road-sign practice test attempts.
 */
public interface PracticeTestRepository extends JpaRepository<PracticeTest, Long> {

    @EntityGraph(attributePaths = {"learner"})
    List<PracticeTest> findByLearnerIdOrderByAttemptedAtDesc(Long learnerId);
}
