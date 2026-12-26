package com.drivingschool.mapper;

import com.drivingschool.dto.VehicleMaintenanceResponse;
import com.drivingschool.dto.VehicleResponse;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.entity.VehicleMaintenance;
import org.springframework.stereotype.Component;

/**
 * Maps Vehicle and VehicleMaintenance entities to API DTOs.
 */
@Component
public class VehicleMapper {

    public VehicleResponse toResponse(Vehicle vehicle) {
        return new VehicleResponse(
                vehicle.getId(),
                vehicle.getVehicleNumber(),
                vehicle.getModel(),
                vehicle.getVehicleType(),
                vehicle.getFuelType(),
                vehicle.getStatus(),
                vehicle.isActive(),
                vehicle.getCreatedAt(),
                vehicle.getUpdatedAt()
        );
    }

    public VehicleMaintenanceResponse toMaintenanceResponse(VehicleMaintenance maintenance) {
        return new VehicleMaintenanceResponse(
                maintenance.getId(),
                maintenance.getVehicle().getId(),
                maintenance.getStartDateTime(),
                maintenance.getEndDateTime(),
                maintenance.getReason(),
                maintenance.getStatus()
        );
    }
}
