package com.drivingschool.repository;

import com.drivingschool.entity.RtoTest;
import com.drivingschool.entity.RtoTestResult;
import com.drivingschool.entity.RtoTestStatus;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Repository for RTO driving test bookings, attempt numbers, and result filtering.
 */
public interface RtoTestRepository extends JpaRepository<RtoTest, Long> {

    List<RtoTest> findAllByOrderByTestDateDescIdDesc();

    List<RtoTest> findByLearnerIdOrderByAttemptNumberDesc(Long learnerId);

    List<RtoTest> findByLearnerIdOrderByAttemptNumberAsc(Long learnerId);

    Optional<RtoTest> findTopByLearnerIdOrderByAttemptNumberDesc(Long learnerId);

    int countByLearnerId(Long learnerId);

    boolean existsByLearnerIdAndTestDateAndTestTimeAndStatusIn(
            Long learnerId,
            LocalDate testDate,
            LocalTime testTime,
            List<RtoTestStatus> statuses
    );

    boolean existsByLearnerIdAndTestDateAndTestTimeIsNullAndStatusIn(
            Long learnerId,
            LocalDate testDate,
            List<RtoTestStatus> statuses
    );

    List<RtoTest> findByStatusInAndTestDateGreaterThanEqualOrderByTestDateAscTestTimeAsc(
            List<RtoTestStatus> statuses,
            LocalDate fromDate
    );

    List<RtoTest> findByResultOrderByTestDateDescIdDesc(RtoTestResult result);
}
