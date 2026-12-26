package com.drivingschool.repository;

import com.drivingschool.entity.InstructorAvailability;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Data access repository for recurring instructor availability windows.
 */
public interface InstructorAvailabilityRepository extends JpaRepository<InstructorAvailability, Long> {

    List<InstructorAvailability> findByInstructorIdOrderByDayOfWeekAscStartTimeAsc(Long instructorId);

    List<InstructorAvailability> findByInstructorIdAndDayOfWeekAndActiveTrueOrderByStartTimeAsc(
            Long instructorId,
            DayOfWeek dayOfWeek
    );

    @Query("""
            SELECT COUNT(a) > 0 FROM InstructorAvailability a
            WHERE a.instructor.id = :instructorId
              AND a.dayOfWeek = :dayOfWeek
              AND a.active = true
              AND a.startTime <= :slotStart
              AND a.endTime >= :slotEnd
            """)
    boolean coversSlot(
            @Param("instructorId") Long instructorId,
            @Param("dayOfWeek") DayOfWeek dayOfWeek,
            @Param("slotStart") LocalTime slotStart,
            @Param("slotEnd") LocalTime slotEnd
    );
    @Query("""
            SELECT COUNT(a) > 0 FROM InstructorAvailability a
            WHERE a.instructor.id = :instructorId
              AND a.dayOfWeek = :dayOfWeek
              AND a.active = true
              AND (:excludeId IS NULL OR a.id <> :excludeId)
              AND a.startTime < :newEnd
              AND a.endTime > :newStart
            """)
    boolean existsOverlappingWindow(
            @Param("instructorId") Long instructorId,
            @Param("dayOfWeek") DayOfWeek dayOfWeek,
            @Param("newStart") LocalTime newStart,
            @Param("newEnd") LocalTime newEnd,
            @Param("excludeId") Long excludeId
    );
}
