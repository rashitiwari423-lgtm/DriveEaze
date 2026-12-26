package com.drivingschool.repository;

import com.drivingschool.entity.Vehicle;
import com.drivingschool.entity.VehicleStatus;
import com.drivingschool.entity.VehicleType;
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
 * Data access repository for school training vehicles.
 */
public interface VehicleRepository extends JpaRepository<Vehicle, Long> {

    List<Vehicle> findAllByOrderByIdAsc();

    boolean existsByVehicleNumberIgnoreCase(String vehicleNumber);

    List<Vehicle> findByActiveTrueAndStatusAndVehicleTypeOrderByIdAsc(
            VehicleStatus status,
            VehicleType vehicleType
    );

    List<Vehicle> findByActiveTrueAndStatusAndVehicleTypeAndIdNotOrderByIdAsc(
            VehicleStatus status,
            VehicleType vehicleType,
            Long excludeId
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "3000"))
    @Query("SELECT v FROM Vehicle v WHERE v.id = :id")
    Optional<Vehicle> findByIdForUpdate(@Param("id") Long id);
}
