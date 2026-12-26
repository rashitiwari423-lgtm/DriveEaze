package com.drivingschool.repository;

import com.drivingschool.entity.LearnerLicence;
import com.drivingschool.entity.LicenceStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Repository for learner's licence persistence and expiry window queries.
 */
public interface LearnerLicenceRepository extends JpaRepository<LearnerLicence, Long> {

    List<LearnerLicence> findAllByOrderByCreatedAtDesc();

    Optional<LearnerLicence> findTopByLearnerIdOrderByCreatedAtDescIdDesc(Long learnerId);

    boolean existsByLicenceNumberIgnoreCase(String licenceNumber);

    boolean existsByLicenceNumberIgnoreCaseAndIdNot(String licenceNumber, Long id);

    boolean existsByLearnerIdAndStatusIn(Long learnerId, List<LicenceStatus> statuses);

    List<LearnerLicence> findByStatusNotAndExpiryDateBetweenOrderByExpiryDateAsc(
            LicenceStatus excludedStatus,
            LocalDate startDate,
            LocalDate endDate
    );

    List<LearnerLicence> findByStatusNotAndExpiryDateBeforeOrderByExpiryDateAsc(
            LicenceStatus excludedStatus,
            LocalDate today
    );
}
