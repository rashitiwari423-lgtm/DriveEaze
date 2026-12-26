package com.drivingschool.dto;

import java.time.LocalDate;

/**
 * Chronological training timeline entry rendered in the learner digital logbook.
 */
public record LogbookTimelineItem(
        LocalDate date,
        String eventType,
        String title,
        String details
) {
}
