package com.drivingschool.repository;

import com.drivingschool.entity.BreakdownStatus;
import com.drivingschool.entity.VehicleBreakdown;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for vehicle breakdown incidents.
 */
public interface VehicleBreakdownRepository extends JpaRepository<VehicleBreakdown, Long> {

    boolean existsByVehicleIdAndStatus(Long vehicleId, BreakdownStatus status);

    @EntityGraph(attributePaths = {"vehicle", "reportedBy", "resolvedBy"})
    List<VehicleBreakdown> findByVehicleIdOrderByReportedAtDesc(Long vehicleId);

    @EntityGraph(attributePaths = {"vehicle", "reportedBy", "resolvedBy"})
    Optional<VehicleBreakdown> findByIdAndVehicleId(Long id, Long vehicleId);
}
