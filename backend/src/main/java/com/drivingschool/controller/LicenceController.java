package com.drivingschool.controller;

import com.drivingschool.dto.CreateLicenceRequest;
import com.drivingschool.dto.ExpiringLicenceResponse;
import com.drivingschool.dto.LicenceResponse;
import com.drivingschool.dto.LicenceStatusResponse;
import com.drivingschool.dto.UpdateLicenceRequest;
import com.drivingschool.dto.UpdateLicenceStatusRequest;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.LicenceService;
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
 * REST endpoints for learner's licence tracking, expiry queries, and eligibility status.
 */
@RestController
@RequestMapping("/api")
public class LicenceController {

    private final LicenceService licenceService;

    public LicenceController(LicenceService licenceService) {
        this.licenceService = licenceService;
    }

    @PostMapping("/licences")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<LicenceResponse> createLicence(@Valid @RequestBody CreateLicenceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(licenceService.createLicence(request));
    }

    @GetMapping("/licences")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<LicenceResponse>> getLicences() {
        return ResponseEntity.ok(licenceService.getAllLicences());
    }

    @GetMapping("/licences/expiring")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<ExpiringLicenceResponse>> getExpiringLicences(
            @RequestParam(defaultValue = "30") int days
    ) {
        return ResponseEntity.ok(licenceService.getExpiringLicences(days));
    }

    @GetMapping("/licences/expired")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<ExpiringLicenceResponse>> getExpiredLicences() {
        return ResponseEntity.ok(licenceService.getExpiredLicences());
    }

    @GetMapping("/licences/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<LicenceResponse> getLicence(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(licenceService.getLicenceById(id, actor));
    }

    @GetMapping("/learners/{learnerId}/licence")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<LicenceResponse> getLearnerLicence(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(licenceService.getLicenceForLearner(learnerId, actor));
    }

    @GetMapping("/learners/{learnerId}/licence-status")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<LicenceStatusResponse> getLearnerLicenceStatus(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(licenceService.getLicenceStatusForLearner(learnerId, actor));
    }

    @PutMapping("/licences/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<LicenceResponse> updateLicence(
            @PathVariable Long id,
            @Valid @RequestBody UpdateLicenceRequest request
    ) {
        return ResponseEntity.ok(licenceService.updateLicence(id, request));
    }

    @PatchMapping("/licences/{id}/status")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<LicenceResponse> updateLicenceStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateLicenceStatusRequest request
    ) {
        return ResponseEntity.ok(licenceService.updateLicenceStatus(id, request));
    }
}
