package com.drivingschool.repository;

import com.drivingschool.entity.MaintenanceStatus;
import com.drivingschool.entity.VehicleMaintenance;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Data access repository for vehicle maintenance unavailability periods.
 */
public interface VehicleMaintenanceRepository extends JpaRepository<VehicleMaintenance, Long> {

    List<VehicleMaintenance> findByVehicleIdOrderByStartDateTimeAsc(Long vehicleId);

    @Query("""
            SELECT COUNT(m) > 0 FROM VehicleMaintenance m
            WHERE m.vehicle.id = :vehicleId
              AND m.status IN :blockingStatuses
              AND m.startDateTime < :windowEnd
              AND m.endDateTime > :windowStart
            """)
    boolean existsOverlappingMaintenance(
            @Param("vehicleId") Long vehicleId,
            @Param("windowStart") LocalDateTime windowStart,
            @Param("windowEnd") LocalDateTime windowEnd,
            @Param("blockingStatuses") Collection<MaintenanceStatus> blockingStatuses
    );

    @Query("""
            SELECT m FROM VehicleMaintenance m
            WHERE m.vehicle.id = :vehicleId
              AND m.status IN :blockingStatuses
              AND m.startDateTime < :windowEnd
              AND m.endDateTime > :windowStart
            ORDER BY m.startDateTime ASC
            """)
    List<VehicleMaintenance> findOverlappingMaintenances(
            @Param("vehicleId") Long vehicleId,
            @Param("windowStart") LocalDateTime windowStart,
            @Param("windowEnd") LocalDateTime windowEnd,
            @Param("blockingStatuses") Collection<MaintenanceStatus> blockingStatuses
    );
}
