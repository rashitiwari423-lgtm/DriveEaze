package com.drivingschool.repository;

import com.drivingschool.entity.ProgressShareLink;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProgressShareLinkRepository extends JpaRepository<ProgressShareLink, Long> {

    Optional<ProgressShareLink> findByToken(String token);

    List<ProgressShareLink> findByLearnerIdAndActiveTrue(Long learnerId);

    Optional<ProgressShareLink> findTopByLearnerIdOrderByCreatedAtDescIdDesc(Long learnerId);
}
