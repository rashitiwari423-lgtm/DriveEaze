package com.drivingschool.repository;

import com.drivingschool.entity.LearnerSkillProgress;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for per-learner skill progress entries.
 */
public interface LearnerSkillProgressRepository extends JpaRepository<LearnerSkillProgress, Long> {

    @EntityGraph(attributePaths = {"skill", "learner"})
    List<LearnerSkillProgress> findByLearnerIdOrderBySkillIdAsc(Long learnerId);

    @EntityGraph(attributePaths = {"skill", "learner"})
    Optional<LearnerSkillProgress> findByLearnerIdAndSkillId(Long learnerId, Long skillId);
}
