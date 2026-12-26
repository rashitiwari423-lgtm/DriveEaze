package com.drivingschool.controller;

import com.drivingschool.dto.AuditLogResponse;
import com.drivingschool.dto.CreateLessonRequest;
import com.drivingschool.dto.LessonResponse;
import com.drivingschool.dto.LessonVehicleChangeResponse;
import com.drivingschool.dto.MarkReplacementUnavailableRequest;
import com.drivingschool.dto.ReplaceVehicleRequest;
import com.drivingschool.dto.ReplaceVehicleResponse;
import com.drivingschool.dto.ReplacementVehicleResponse;
import com.drivingschool.dto.RescheduleLessonRequest;
import com.drivingschool.dto.UpdateLessonRequest;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.AuditLogService;
import com.drivingschool.service.LessonService;
import com.drivingschool.service.VehicleReplacementService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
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
 * REST endpoints for lesson scheduling, rescheduling, cancellation, and breakdown vehicle replacement.
 */
@RestController
@RequestMapping("/api/lessons")
public class LessonController {

    private final LessonService lessonService;
    private final VehicleReplacementService replacementService;
    private final AuditLogService auditLogService;

    public LessonController(
            LessonService lessonService,
            VehicleReplacementService replacementService,
            AuditLogService auditLogService
    ) {
        this.lessonService = lessonService;
        this.replacementService = replacementService;
        this.auditLogService = auditLogService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<LessonResponse> createLesson(
            @Valid @RequestBody CreateLessonRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(lessonService.createLesson(request, currentUser));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<LessonResponse>> getAllLessons(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) LessonStatus status
    ) {
        return ResponseEntity.ok(lessonService.getAllLessons(date, status));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<LessonResponse> getLessonById(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(lessonService.getLessonById(id, currentUser));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<LessonResponse> updateLesson(
            @PathVariable Long id,
            @Valid @RequestBody UpdateLessonRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(lessonService.updateLessonDetails(id, request, currentUser));
    }

    @PatchMapping("/{id}/reschedule")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<LessonResponse> rescheduleLesson(
            @PathVariable Long id,
            @Valid @RequestBody RescheduleLessonRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(lessonService.rescheduleLesson(id, request, currentUser));
    }

    @PatchMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<LessonResponse> cancelLesson(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(lessonService.cancelLesson(id, currentUser));
    }

    @GetMapping("/{lessonId}/replacement-vehicles")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<ReplacementVehicleResponse>> getReplacementVehicles(
            @PathVariable Long lessonId
    ) {
        return ResponseEntity.ok(replacementService.findReplacementVehicles(lessonId));
    }

    @PostMapping("/{lessonId}/replace-vehicle")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<ReplaceVehicleResponse> replaceVehicle(
            @PathVariable Long lessonId,
            @Valid @RequestBody ReplaceVehicleRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(replacementService.replaceVehicle(lessonId, request, currentUser));
    }

    @PostMapping("/{lessonId}/mark-replacement-unavailable")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<LessonResponse> markReplacementUnavailable(
            @PathVariable Long lessonId,
            @Valid @RequestBody MarkReplacementUnavailableRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(
                replacementService.markReplacementUnavailable(lessonId, request, currentUser)
        );
    }

    @GetMapping("/{lessonId}/vehicle-history")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<List<LessonVehicleChangeResponse>> getVehicleChangeHistory(
            @PathVariable Long lessonId,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(replacementService.getVehicleChangeHistory(lessonId, currentUser));
    }

    @GetMapping("/{lessonId}/audit-logs")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<AuditLogResponse>> getLessonAuditLogs(@PathVariable Long lessonId) {
        return ResponseEntity.ok(auditLogService.getLessonAuditLogs(lessonId));
    }
}
