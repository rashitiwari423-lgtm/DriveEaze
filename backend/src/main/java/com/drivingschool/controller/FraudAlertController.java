package com.drivingschool.controller;

import com.drivingschool.dto.FraudAlertResponse;
import com.drivingschool.dto.FraudScanResponse;
import com.drivingschool.entity.AlertSeverity;
import com.drivingschool.entity.AlertStatus;
import com.drivingschool.entity.FraudAlertType;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.FraudAlertService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for scanning, viewing, reviewing, resolving, and dismissing fraud alerts.
 */
@RestController
@RequestMapping("/api/fraud-alerts")
public class FraudAlertController {

    private final FraudAlertService fraudAlertService;

    public FraudAlertController(FraudAlertService fraudAlertService) {
        this.fraudAlertService = fraudAlertService;
    }

    @PostMapping("/scan")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<FraudScanResponse> runScan() {
        return ResponseEntity.ok(fraudAlertService.runRecentScan());
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<FraudAlertResponse>> getAlerts(
            @RequestParam(required = false) AlertStatus status,
            @RequestParam(required = false) AlertSeverity severity,
            @RequestParam(required = false) FraudAlertType type,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(fraudAlertService.getAlerts(status, severity, type, actor));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<FraudAlertResponse> getAlert(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(fraudAlertService.getAlertById(id, actor));
    }

    @PatchMapping("/{id}/review")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<FraudAlertResponse> reviewAlert(@PathVariable Long id) {
        return ResponseEntity.ok(fraudAlertService.reviewAlert(id));
    }

    @PatchMapping("/{id}/resolve")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<FraudAlertResponse> resolveAlert(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(fraudAlertService.resolveAlert(id, actor));
    }

    @PatchMapping("/{id}/dismiss")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<FraudAlertResponse> dismissAlert(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(fraudAlertService.dismissAlert(id, actor));
    }
}
