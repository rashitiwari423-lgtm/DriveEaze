package com.drivingschool.controller;

import com.drivingschool.dto.AffectedLessonResponse;
import com.drivingschool.dto.BreakdownReportResponse;
import com.drivingschool.dto.BreakdownResponse;
import com.drivingschool.dto.CreateVehicleMaintenanceRequest;
import com.drivingschool.dto.CreateVehicleRequest;
import com.drivingschool.dto.LessonResponse;
import com.drivingschool.dto.ReportBreakdownRequest;
import com.drivingschool.dto.UpdateVehicleRequest;
import com.drivingschool.dto.UpdateVehicleStatusRequest;
import com.drivingschool.dto.VehicleAvailabilityResponse;
import com.drivingschool.dto.VehicleMaintenanceResponse;
import com.drivingschool.dto.VehicleResponse;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.LessonService;
import com.drivingschool.service.VehicleBreakdownService;
import com.drivingschool.service.VehicleService;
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
 * REST endpoints for managing vehicles, maintenance blocks, schedules, and breakdown workflows.
 */
@RestController
@RequestMapping("/api/vehicles")
public class VehicleController {

    private final VehicleService vehicleService;
    private final VehicleBreakdownService breakdownService;
    private final LessonService lessonService;

    public VehicleController(
            VehicleService vehicleService,
            VehicleBreakdownService breakdownService,
            LessonService lessonService
    ) {
        this.vehicleService = vehicleService;
        this.breakdownService = breakdownService;
        this.lessonService = lessonService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<VehicleResponse> createVehicle(
            @Valid @RequestBody CreateVehicleRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(vehicleService.createVehicle(request));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<VehicleResponse>> getAllVehicles() {
        return ResponseEntity.ok(vehicleService.getAllVehicles());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<VehicleResponse> getVehicleById(@PathVariable Long id) {
        return ResponseEntity.ok(vehicleService.getVehicleById(id));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<VehicleResponse> updateVehicle(
            @PathVariable Long id,
            @Valid @RequestBody UpdateVehicleRequest request
    ) {
        return ResponseEntity.ok(vehicleService.updateVehicle(id, request));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<VehicleResponse> updateVehicleStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateVehicleStatusRequest request
    ) {
        return ResponseEntity.ok(vehicleService.updateVehicleStatus(id, request.status()));
    }

    @GetMapping("/{id}/availability")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<VehicleAvailabilityResponse> getVehicleAvailability(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(vehicleService.getVehicleAvailability(id, date));
    }

    @PostMapping("/{id}/maintenance")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<VehicleMaintenanceResponse> addMaintenance(
            @PathVariable Long id,
            @Valid @RequestBody CreateVehicleMaintenanceRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(vehicleService.addMaintenance(id, request));
    }

    @GetMapping("/{id}/maintenance")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<VehicleMaintenanceResponse>> getMaintenance(@PathVariable Long id) {
        return ResponseEntity.ok(vehicleService.getMaintenanceRecords(id));
    }

    @GetMapping("/{vehicleId}/lessons")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<LessonResponse>> getVehicleLessons(@PathVariable Long vehicleId) {
        return ResponseEntity.ok(lessonService.getLessonsByVehicle(vehicleId));
    }

    @PostMapping("/{vehicleId}/breakdown")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<BreakdownReportResponse> reportBreakdown(
            @PathVariable Long vehicleId,
            @Valid @RequestBody ReportBreakdownRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(breakdownService.reportBreakdown(vehicleId, request, currentUser));
    }

    @GetMapping("/{vehicleId}/breakdowns")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<BreakdownResponse>> getBreakdownsForVehicle(
            @PathVariable Long vehicleId
    ) {
        return ResponseEntity.ok(breakdownService.getBreakdownsForVehicle(vehicleId));
    }

    @GetMapping("/{vehicleId}/affected-lessons")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<AffectedLessonResponse>> getAffectedLessons(
            @PathVariable Long vehicleId
    ) {
        return ResponseEntity.ok(breakdownService.getAffectedLessons(vehicleId));
    }

    @PatchMapping("/{vehicleId}/breakdown/{breakdownId}/resolve")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<BreakdownResponse> resolveBreakdown(
            @PathVariable Long vehicleId,
            @PathVariable Long breakdownId,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(breakdownService.resolveBreakdown(vehicleId, breakdownId, currentUser));
    }
}
