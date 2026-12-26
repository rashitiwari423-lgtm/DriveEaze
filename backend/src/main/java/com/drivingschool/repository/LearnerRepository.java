package com.drivingschool.repository;

import com.drivingschool.entity.Learner;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Data access repository for learner profiles.
 */
public interface LearnerRepository extends JpaRepository<Learner, Long> {

    Optional<Learner> findByEmailIgnoreCase(String email);

    Optional<Learner> findByUserId(Long userId);

    Optional<Learner> findByFullNameIgnoreCaseAndPhone(String fullName, String phone);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByFullNameIgnoreCaseAndPhone(String fullName, String phone);

    boolean existsByUserId(Long userId);

    List<Learner> findByActiveTrueOrderByCreatedAtDesc();

    List<Learner> findByPhone(String phone);

    @Query("""
            SELECT l FROM Learner l
            WHERE (:activeOnly IS NULL OR l.active = :activeOnly)
              AND (
                LOWER(l.fullName) LIKE LOWER(CONCAT('%', :query, '%'))
                OR LOWER(COALESCE(l.email, '')) LIKE LOWER(CONCAT('%', :query, '%'))
                OR LOWER(l.phone) LIKE LOWER(CONCAT('%', :query, '%'))
              )
            ORDER BY l.createdAt DESC
            """)
    List<Learner> searchLearners(
            @Param("query") String query,
            @Param("activeOnly") Boolean activeOnly
    );
}
