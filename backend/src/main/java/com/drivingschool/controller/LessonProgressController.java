package com.drivingschool.controller;

import com.drivingschool.dto.CreateLessonProgressRequest;
import com.drivingschool.dto.LessonProgressResponse;
import com.drivingschool.dto.UpdateLessonProgressRequest;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.LessonProgressService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for recording, updating, and viewing per-lesson instructor progress.
 */
@RestController
@RequestMapping("/api/lessons/{lessonId}/progress")
public class LessonProgressController {

    private final LessonProgressService lessonProgressService;

    public LessonProgressController(LessonProgressService lessonProgressService) {
        this.lessonProgressService = lessonProgressService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<LessonProgressResponse> createProgress(
            @PathVariable Long lessonId,
            @Valid @RequestBody CreateLessonProgressRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(lessonProgressService.createProgress(lessonId, request, actor));
    }

    @PutMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<LessonProgressResponse> updateProgress(
            @PathVariable Long lessonId,
            @Valid @RequestBody UpdateLessonProgressRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(lessonProgressService.updateProgress(lessonId, request, actor));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<LessonProgressResponse> getProgress(
            @PathVariable Long lessonId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(lessonProgressService.getProgressForLesson(lessonId, actor));
    }
}
