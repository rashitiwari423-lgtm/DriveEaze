package com.drivingschool.controller;

import com.drivingschool.dto.CreateLearnerRequest;
import com.drivingschool.dto.EnrollmentResponse;
import com.drivingschool.dto.LearnerResponse;
import com.drivingschool.dto.LessonResponse;
import com.drivingschool.dto.UpdateActiveStatusRequest;
import com.drivingschool.dto.UpdateLearnerRequest;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.EnrollmentService;
import com.drivingschool.service.LearnerService;
import com.drivingschool.service.LessonService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for learner profiles and learner-scoped enrollment listings.
 */
@RestController
@RequestMapping("/api/learners")
public class LearnerController {

    private final LearnerService learnerService;
    private final EnrollmentService enrollmentService;
    private final LessonService lessonService;

    public LearnerController(
            LearnerService learnerService,
            EnrollmentService enrollmentService,
            LessonService lessonService
    ) {
        this.learnerService = learnerService;
        this.enrollmentService = enrollmentService;
        this.lessonService = lessonService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<LearnerResponse> createLearner(
            @Valid @RequestBody CreateLearnerRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(learnerService.createLearner(request));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<LearnerResponse>> getLearners(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Boolean active
    ) {
        return ResponseEntity.ok(learnerService.getLearners(search, active));
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('LEARNER')")
    public ResponseEntity<LearnerResponse> getOwnProfile(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(learnerService.getOwnLearnerProfile(currentUser));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<LearnerResponse> getLearnerById(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(learnerService.getLearnerById(id, currentUser));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<LearnerResponse> updateLearner(
            @PathVariable Long id,
            @Valid @RequestBody UpdateLearnerRequest request
    ) {
        return ResponseEntity.ok(learnerService.updateLearner(id, request));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<LearnerResponse> updateLearnerStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateActiveStatusRequest request
    ) {
        return ResponseEntity.ok(learnerService.updateLearnerStatus(id, request.active()));
    }

    @GetMapping("/{learnerId}/enrollments")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<List<EnrollmentResponse>> getLearnerEnrollments(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(enrollmentService.getEnrollmentsByLearner(learnerId, currentUser));
    }

    @GetMapping("/{learnerId}/lessons")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<List<LessonResponse>> getLearnerLessons(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(lessonService.getLessonsByLearner(learnerId, currentUser));
    }
}
