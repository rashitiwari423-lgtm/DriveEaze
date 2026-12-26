package com.drivingschool.repository;

import com.drivingschool.entity.AlertSeverity;
import com.drivingschool.entity.AlertStatus;
import com.drivingschool.entity.FraudAlert;
import com.drivingschool.entity.FraudAlertType;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FraudAlertRepository extends JpaRepository<FraudAlert, Long> {

    List<FraudAlert> findAllByOrderByCreatedAtDescIdDesc();

    List<FraudAlert> findByStatus(AlertStatus status);

    List<FraudAlert> findBySeverity(AlertSeverity severity);

    List<FraudAlert> findByType(FraudAlertType type);

    boolean existsByLearnerIdAndTypeAndAlertDateAndStatusIn(
            Long learnerId,
            FraudAlertType type,
            LocalDate alertDate,
            List<AlertStatus> statuses
    );

    boolean existsByLessonIdAndTypeAndStatusIn(
            Long lessonId,
            FraudAlertType type,
            List<AlertStatus> statuses
    );
}
