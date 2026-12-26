package com.drivingschool.controller;

import com.drivingschool.security.CustomUserDetails;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Minimal Phase 1 endpoints used strictly to verify backend role-based authorization rules.
 */
@RestController
@RequestMapping("/api")
public class RoleCheckController {

    @GetMapping("/admin/status")
    public ResponseEntity<Map<String, Object>> ownerArea(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return buildStatus("OWNER_AREA", currentUser);
    }

    @GetMapping("/staff/status")
    public ResponseEntity<Map<String, Object>> staffArea(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return buildStatus("STAFF_AREA", currentUser);
    }

    @GetMapping("/instructor/status")
    public ResponseEntity<Map<String, Object>> instructorArea(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return buildStatus("INSTRUCTOR_AREA", currentUser);
    }

    @GetMapping("/learner/status")
    public ResponseEntity<Map<String, Object>> learnerArea(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return buildStatus("LEARNER_AREA", currentUser);
    }

    private ResponseEntity<Map<String, Object>> buildStatus(
            String area,
            CustomUserDetails user
    ) {
        return ResponseEntity.ok(Map.of(
                "area", area,
                "access", "GRANTED",
                "role", user.getRole().name()
        ));
    }
}
