package com.drivingschool.dto;

import java.time.LocalTime;

/**
 * Valid instructor + vehicle slot combination returned by the Available Slots endpoint.
 */
public record AvailableSlotResponse(
        LocalTime startTime,
        LocalTime endTime,
        Long instructorId,
        String instructorName,
        Long vehicleId,
        String vehicleNumber
) {
}
