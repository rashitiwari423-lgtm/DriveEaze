package com.drivingschool.repository;

import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonStatus;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Data access repository for scheduled driving lessons with DB-level time overlap queries.
 */
public interface LessonRepository extends JpaRepository<Lesson, Long> {

    @EntityGraph(attributePaths = {"learner", "enrollment", "enrollment.course", "instructor", "vehicle"})
    List<Lesson> findAllByOrderByLessonDateAscStartTimeAsc();

    @EntityGraph(attributePaths = {"learner", "enrollment", "enrollment.course", "instructor", "vehicle"})
    List<Lesson> findByLessonDateOrderByStartTimeAsc(LocalDate lessonDate);

    @EntityGraph(attributePaths = {"learner", "instructor"})
    List<Lesson> findByLessonDateBetweenOrderByLessonDateDescStartTimeAsc(LocalDate fromDate, LocalDate toDate);

    @EntityGraph(attributePaths = {"learner", "enrollment", "enrollment.course", "instructor", "vehicle"})
    List<Lesson> findByLearnerIdOrderByLessonDateDescStartTimeDesc(Long learnerId);

    @EntityGraph(attributePaths = {"learner", "enrollment", "enrollment.course", "instructor", "vehicle"})
    List<Lesson> findByInstructorIdOrderByLessonDateAscStartTimeAsc(Long instructorId);

    @EntityGraph(attributePaths = {"learner", "enrollment", "enrollment.course", "instructor", "vehicle"})
    List<Lesson> findByVehicleIdOrderByLessonDateAscStartTimeAsc(Long vehicleId);

    boolean existsByLearnerIdAndInstructorUserId(Long learnerId, Long instructorUserId);

    long countByEnrollmentIdAndStatusIn(Long enrollmentId, Collection<LessonStatus> activeStatuses);

    @Query("""
            SELECT l FROM Lesson l
            WHERE l.instructor.id = :instructorId
              AND l.lessonDate = :lessonDate
              AND l.status IN :activeStatuses
            ORDER BY l.startTime ASC
            """)
    List<Lesson> findActiveLessonsForInstructorOnDate(
            @Param("instructorId") Long instructorId,
            @Param("lessonDate") LocalDate lessonDate,
            @Param("activeStatuses") Collection<LessonStatus> activeStatuses
    );

    @Query("""
            SELECT l FROM Lesson l
            WHERE l.vehicle.id = :vehicleId
              AND l.lessonDate = :lessonDate
              AND l.status IN :activeStatuses
            ORDER BY l.startTime ASC
            """)
    List<Lesson> findActiveLessonsForVehicleOnDate(
            @Param("vehicleId") Long vehicleId,
            @Param("lessonDate") LocalDate lessonDate,
            @Param("activeStatuses") Collection<LessonStatus> activeStatuses
    );

    @Query("""
            SELECT l FROM Lesson l
            JOIN FETCH l.learner
            JOIN FETCH l.instructor
            JOIN FETCH l.vehicle
            JOIN FETCH l.enrollment e
            JOIN FETCH e.course
            WHERE l.vehicle.id = :vehicleId
              AND l.status IN :occupyingStatuses
              AND (l.lessonDate > :today OR (l.lessonDate = :today AND l.endTime > :nowTime))
            ORDER BY l.lessonDate ASC, l.startTime ASC
            """)
    List<Lesson> findUpcomingAffectedLessonsForVehicle(
            @Param("vehicleId") Long vehicleId,
            @Param("today") LocalDate today,
            @Param("nowTime") LocalTime nowTime,
            @Param("occupyingStatuses") Collection<LessonStatus> occupyingStatuses
    );

    @Query("""
            SELECT COUNT(l) > 0 FROM Lesson l
            WHERE l.vehicle.id = :vehicleId
              AND l.instructor.user.id = :instructorUserId
              AND l.status IN :occupyingStatuses
              AND (l.lessonDate > :today OR (l.lessonDate = :today AND l.endTime > :nowTime))
            """)
    boolean existsUpcomingLessonForVehicleAndInstructorUser(
            @Param("vehicleId") Long vehicleId,
            @Param("instructorUserId") Long instructorUserId,
            @Param("today") LocalDate today,
            @Param("nowTime") LocalTime nowTime,
            @Param("occupyingStatuses") Collection<LessonStatus> occupyingStatuses
    );

    @Query("""
            SELECT COUNT(l) > 0 FROM Lesson l
            WHERE l.instructor.id = :instructorId
              AND l.lessonDate = :lessonDate
              AND l.status IN :activeStatuses
              AND (:excludeLessonId IS NULL OR l.id <> :excludeLessonId)
              AND l.startTime < :newEnd
              AND l.endTime > :newStart
            """)
    boolean existsInstructorTimeOverlap(
            @Param("instructorId") Long instructorId,
            @Param("lessonDate") LocalDate lessonDate,
            @Param("newStart") LocalTime newStart,
            @Param("newEnd") LocalTime newEnd,
            @Param("activeStatuses") Collection<LessonStatus> activeStatuses,
            @Param("excludeLessonId") Long excludeLessonId
    );

    @Query("""
            SELECT COUNT(l) > 0 FROM Lesson l
            WHERE l.vehicle.id = :vehicleId
              AND l.lessonDate = :lessonDate
              AND l.status IN :activeStatuses
              AND (:excludeLessonId IS NULL OR l.id <> :excludeLessonId)
              AND l.startTime < :newEnd
              AND l.endTime > :newStart
            """)
    boolean existsVehicleTimeOverlap(
            @Param("vehicleId") Long vehicleId,
            @Param("lessonDate") LocalDate lessonDate,
            @Param("newStart") LocalTime newStart,
            @Param("newEnd") LocalTime newEnd,
            @Param("activeStatuses") Collection<LessonStatus> activeStatuses,
            @Param("excludeLessonId") Long excludeLessonId
    );

    @Query("""
            SELECT COUNT(l) > 0 FROM Lesson l
            WHERE l.learner.id = :learnerId
              AND l.lessonDate = :lessonDate
              AND l.status IN :activeStatuses
              AND (:excludeLessonId IS NULL OR l.id <> :excludeLessonId)
              AND l.startTime < :newEnd
              AND l.endTime > :newStart
            """)
    boolean existsLearnerTimeOverlap(
            @Param("learnerId") Long learnerId,
            @Param("lessonDate") LocalDate lessonDate,
            @Param("newStart") LocalTime newStart,
            @Param("newEnd") LocalTime newEnd,
            @Param("activeStatuses") Collection<LessonStatus> activeStatuses,
            @Param("excludeLessonId") Long excludeLessonId
    );
}
