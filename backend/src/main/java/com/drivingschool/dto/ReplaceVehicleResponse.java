package com.drivingschool.dto;

/**
 * Response returned after successfully replacing the vehicle on a lesson.
 */
public record ReplaceVehicleResponse(
        LessonResponse lesson,
        LessonVehicleChangeResponse history
) {
}
