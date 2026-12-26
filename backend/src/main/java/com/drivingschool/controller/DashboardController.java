package com.drivingschool.controller;

import com.drivingschool.dto.OwnerDashboardResponse;
import com.drivingschool.dto.ReportDtos.TodayLessonItem;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.DashboardService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only dashboard endpoints for OWNER summary and today's scheduled lessons.
 */
@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/owner")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<OwnerDashboardResponse> getOwnerDashboard() {
        return ResponseEntity.ok(dashboardService.getOwnerDashboard());
    }

    @GetMapping("/today-lessons")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<TodayLessonItem>> getTodayLessons(@AuthenticationPrincipal CustomUserDetails actor) {
        return ResponseEntity.ok(dashboardService.getTodayLessons(actor));
    }
}
