package com.drivingschool.controller;

import com.drivingschool.dto.FreezeRequest;
import com.drivingschool.dto.FreezeResponse;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.CourseFreezeService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for course freeze requests, approval/rejection, and resuming courses.
 */
@RestController
@RequestMapping("/api")
public class CourseFreezeController {

    private final CourseFreezeService freezeService;

    public CourseFreezeController(CourseFreezeService freezeService) {
        this.freezeService = freezeService;
    }

    @PostMapping("/enrollments/{enrollmentId}/freeze")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<FreezeResponse> requestFreeze(
            @PathVariable Long enrollmentId,
            @Valid @RequestBody FreezeRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(freezeService.requestFreeze(enrollmentId, request, actor));
    }

    @GetMapping("/enrollments/{enrollmentId}/freeze")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<FreezeResponse> getFreeze(
            @PathVariable Long enrollmentId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(freezeService.getFreezeForEnrollment(enrollmentId, actor));
    }

    @PatchMapping("/freezes/{freezeId}/approve")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<FreezeResponse> approveFreeze(@PathVariable Long freezeId) {
        return ResponseEntity.ok(freezeService.approveFreeze(freezeId));
    }

    @PatchMapping("/freezes/{freezeId}/reject")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<FreezeResponse> rejectFreeze(@PathVariable Long freezeId) {
        return ResponseEntity.ok(freezeService.rejectFreeze(freezeId));
    }

    @PatchMapping("/freezes/{freezeId}/resume")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<FreezeResponse> resumeCourse(@PathVariable Long freezeId) {
        return ResponseEntity.ok(freezeService.resumeCourse(freezeId));
    }
}
