package com.drivingschool.repository;

import com.drivingschool.entity.NumberSequence;
import jakarta.persistence.LockModeType;
import jakarta.persistence.QueryHint;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;
import org.springframework.data.repository.query.Param;

/**
 * Repository providing pessimistic row locking for gap-safe business number generation.
 */
public interface NumberSequenceRepository extends JpaRepository<NumberSequence, Long> {

    @Modifying
    @Query(
            value = "INSERT IGNORE INTO number_sequences (sequence_key, sequence_year, current_value) "
                    + "VALUES (:key, :year, 0)",
            nativeQuery = true
    )
    void ensureSequenceExists(@Param("key") String sequenceKey, @Param("year") int sequenceYear);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "3000"))
    @Query("SELECT s FROM NumberSequence s WHERE s.sequenceKey = :key AND s.sequenceYear = :year")
    Optional<NumberSequence> findForUpdate(@Param("key") String sequenceKey, @Param("year") int sequenceYear);
}
