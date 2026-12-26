package com.drivingschool.repository;

import com.drivingschool.entity.InstructorLeave;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for instructor leave/unavailability dates.
 */
public interface InstructorLeaveRepository extends JpaRepository<InstructorLeave, Long> {

    List<InstructorLeave> findByInstructorIdAndActiveTrueOrderByDateAsc(Long instructorId);

    boolean existsByInstructorIdAndDateAndActiveTrue(Long instructorId, LocalDate date);
}
