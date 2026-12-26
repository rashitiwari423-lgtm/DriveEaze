package com.drivingschool.repository;

import com.drivingschool.entity.Instructor;
import com.drivingschool.entity.InstructorSkill;
import com.drivingschool.entity.InstructorStatus;
import jakarta.persistence.LockModeType;
import jakarta.persistence.QueryHint;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;
import org.springframework.data.repository.query.Param;

/**
 * Data access repository for driving instructors.
 */
public interface InstructorRepository extends JpaRepository<Instructor, Long> {

    List<Instructor> findAllByOrderByIdAsc();

    Optional<Instructor> findByUserId(Long userId);

    boolean existsByEmployeeCodeIgnoreCase(String employeeCode);

    boolean existsByUserId(Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "3000"))
    @Query("SELECT i FROM Instructor i WHERE i.id = :id")
    Optional<Instructor> findByIdForUpdate(@Param("id") Long id);

    @Query("""
            SELECT DISTINCT i FROM Instructor i
            JOIN i.skills s
            WHERE i.active = true
              AND i.status = :status
              AND s = :skill
            ORDER BY i.id ASC
            """)
    List<Instructor> findActiveQualifiedInstructors(
            @Param("status") InstructorStatus status,
            @Param("skill") InstructorSkill skill
    );
}
