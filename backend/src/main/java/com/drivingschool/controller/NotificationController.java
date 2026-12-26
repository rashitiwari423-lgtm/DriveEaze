package com.drivingschool.controller;

import com.drivingschool.dto.NotificationResponse;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.NotificationService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Lightweight Phase 4 endpoints to inspect persisted breakdown/replacement notification events.
 */
@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<NotificationResponse>> getMyNotifications(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(notificationService.getMyNotifications(currentUser));
    }

    @GetMapping("/lesson/{lessonId}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<List<NotificationResponse>> getNotificationsForLesson(
            @PathVariable Long lessonId,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(notificationService.getNotificationsForLesson(lessonId, currentUser));
    }
}
