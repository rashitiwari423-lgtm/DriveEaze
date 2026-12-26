package com.drivingschool.controller;

import com.drivingschool.dto.CreateInstructorRequest;
import com.drivingschool.dto.InstructorAvailabilityRequest;
import com.drivingschool.dto.InstructorAvailabilityResponse;
import com.drivingschool.dto.InstructorLeaveRequest;
import com.drivingschool.dto.InstructorLeaveResponse;
import com.drivingschool.dto.InstructorResponse;
import com.drivingschool.dto.LessonResponse;
import com.drivingschool.dto.UpdateInstructorRequest;
import com.drivingschool.dto.UpdateInstructorStatusRequest;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.InstructorAvailabilityService;
import com.drivingschool.service.InstructorService;
import com.drivingschool.service.LessonService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for managing instructors, capabilities, weekly availability, leaves, and assigned lessons.
 */
@RestController
@RequestMapping("/api/instructors")
public class InstructorController {

    private final InstructorService instructorService;
    private final InstructorAvailabilityService availabilityService;
    private final LessonService lessonService;

    public InstructorController(
            InstructorService instructorService,
            InstructorAvailabilityService availabilityService,
            LessonService lessonService
    ) {
        this.instructorService = instructorService;
        this.availabilityService = availabilityService;
        this.lessonService = lessonService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<InstructorResponse> createInstructor(
            @Valid @RequestBody CreateInstructorRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(instructorService.createInstructor(request));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<InstructorResponse>> getAllInstructors() {
        return ResponseEntity.ok(instructorService.getAllInstructors());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<InstructorResponse> getInstructorById(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(instructorService.getInstructorById(id, currentUser));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<InstructorResponse> updateInstructor(
            @PathVariable Long id,
            @Valid @RequestBody UpdateInstructorRequest request
    ) {
        return ResponseEntity.ok(instructorService.updateInstructor(id, request));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<InstructorResponse> updateInstructorStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateInstructorStatusRequest request
    ) {
        return ResponseEntity.ok(instructorService.updateInstructorStatus(id, request.status()));
    }

    @GetMapping("/{id}/availability")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<InstructorAvailabilityResponse>> getAvailability(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(availabilityService.getAvailability(id, currentUser));
    }

    @PostMapping("/{id}/availability")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<InstructorAvailabilityResponse> addAvailability(
            @PathVariable Long id,
            @Valid @RequestBody InstructorAvailabilityRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(availabilityService.addAvailability(id, request));
    }

    @PutMapping("/{id}/availability/{availabilityId}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<InstructorAvailabilityResponse> updateAvailability(
            @PathVariable Long id,
            @PathVariable Long availabilityId,
            @Valid @RequestBody InstructorAvailabilityRequest request
    ) {
        return ResponseEntity.ok(availabilityService.updateAvailability(id, availabilityId, request));
    }

    @DeleteMapping("/{id}/availability/{availabilityId}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<Void> deleteAvailability(
            @PathVariable Long id,
            @PathVariable Long availabilityId
    ) {
        availabilityService.deleteAvailability(id, availabilityId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/leave")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<InstructorLeaveResponse>> getLeaves(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(availabilityService.getLeaves(id, currentUser));
    }

    @PostMapping("/{id}/leave")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<InstructorLeaveResponse> addLeave(
            @PathVariable Long id,
            @Valid @RequestBody InstructorLeaveRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(availabilityService.addLeave(id, request));
    }

    @DeleteMapping("/{id}/leave/{leaveId}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<Void> deleteLeave(
            @PathVariable Long id,
            @PathVariable Long leaveId
    ) {
        availabilityService.deleteLeave(id, leaveId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{instructorId}/lessons")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<LessonResponse>> getInstructorLessons(
            @PathVariable Long instructorId,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(lessonService.getLessonsByInstructor(instructorId, currentUser));
    }
}
