package com.drivingschool.dto;

import com.drivingschool.entity.VehicleStatus;
import com.drivingschool.entity.VehicleType;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Summary of a vehicle's scheduling eligibility, maintenance blocks, and booked lessons on a given date.
 */
public record VehicleAvailabilityResponse(
        Long vehicleId,
        String vehicleNumber,
        VehicleType vehicleType,
        VehicleStatus status,
        boolean active,
        boolean bookable,
        LocalDate date,
        List<VehicleMaintenanceResponse> maintenanceBlocks,
        List<BookedTimeWindow> bookedLessons
) {
    public record BookedTimeWindow(Long lessonId, LocalTime startTime, LocalTime endTime) {
    }
}
