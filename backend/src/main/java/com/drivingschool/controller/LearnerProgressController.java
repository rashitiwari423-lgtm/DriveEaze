package com.drivingschool.controller;

import com.drivingschool.dto.LearnerLogbookResponse;
import com.drivingschool.dto.LearnerProgressSummaryResponse;
import com.drivingschool.dto.LogbookFeedbackItem;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.LearnerLogbookService;
import com.drivingschool.service.LearnerProgressService;
import com.drivingschool.service.LessonProgressService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for learner overall training progress, digital logbook, and feedback timeline.
 */
@RestController
@RequestMapping("/api/learners/{learnerId}")
public class LearnerProgressController {

    private final LearnerProgressService learnerProgressService;
    private final LearnerLogbookService learnerLogbookService;
    private final LessonProgressService lessonProgressService;

    public LearnerProgressController(
            LearnerProgressService learnerProgressService,
            LearnerLogbookService learnerLogbookService,
            LessonProgressService lessonProgressService
    ) {
        this.learnerProgressService = learnerProgressService;
        this.learnerLogbookService = learnerLogbookService;
        this.lessonProgressService = lessonProgressService;
    }

    @GetMapping("/progress")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<LearnerProgressSummaryResponse> getLearnerProgress(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(learnerProgressService.getProgressSummary(learnerId, actor));
    }

    @GetMapping("/logbook")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<LearnerLogbookResponse> getDigitalLogbook(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(learnerLogbookService.getDigitalLogbook(learnerId, actor));
    }

    @GetMapping("/feedback")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<List<LogbookFeedbackItem>> getLearnerFeedback(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(lessonProgressService.getLearnerFeedback(learnerId, actor));
    }
}
