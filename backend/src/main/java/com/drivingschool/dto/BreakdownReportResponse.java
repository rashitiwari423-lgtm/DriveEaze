package com.drivingschool.dto;

import com.drivingschool.entity.VehicleStatus;
import java.util.List;

/**
 * Summary returned after reporting a vehicle breakdown, including impacted future lessons.
 */
public record BreakdownReportResponse(
        BreakdownResponse breakdown,
        VehicleStatus vehicleStatus,
        int affectedLessonsCount,
        List<AffectedLessonResponse> affectedLessons
) {
}
