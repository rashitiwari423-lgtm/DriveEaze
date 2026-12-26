package com.drivingschool.repository;

import com.drivingschool.entity.CourseFreeze;
import com.drivingschool.entity.FreezeStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CourseFreezeRepository extends JpaRepository<CourseFreeze, Long> {

    Optional<CourseFreeze> findTopByEnrollmentIdOrderByRequestedAtDescIdDesc(Long enrollmentId);

    boolean existsByEnrollmentIdAndStatusIn(Long enrollmentId, List<FreezeStatus> statuses);
}
