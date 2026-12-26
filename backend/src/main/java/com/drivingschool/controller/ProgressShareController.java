package com.drivingschool.controller;

import com.drivingschool.dto.CreateShareLinkRequest;
import com.drivingschool.dto.ShareLinkResponse;
import com.drivingschool.dto.SharedProgressResponse;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.ProgressShareService;
import jakarta.validation.Valid;
import java.util.Map;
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
 * REST endpoints for managing progress share links and serving public progress views.
 */
@RestController
@RequestMapping("/api")
public class ProgressShareController {

    private final ProgressShareService shareService;

    public ProgressShareController(ProgressShareService shareService) {
        this.shareService = shareService;
    }

    @PostMapping("/learners/{learnerId}/progress-share")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<ShareLinkResponse> createShareLink(
            @PathVariable Long learnerId,
            @Valid @RequestBody(required = false) CreateShareLinkRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(shareService.createShareLink(learnerId, request, actor));
    }

    @GetMapping("/learners/{learnerId}/progress-share")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<ShareLinkResponse> getShareLink(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(shareService.getCurrentLink(learnerId, actor));
    }

    @PostMapping("/learners/{learnerId}/progress-share/regenerate")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<ShareLinkResponse> regenerateShareLink(
            @PathVariable Long learnerId,
            @Valid @RequestBody(required = false) CreateShareLinkRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(shareService.regenerateShareLink(learnerId, request, actor));
    }

    @PatchMapping("/progress-share/{id}/revoke")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<Map<String, String>> revokeShareLink(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(shareService.revokeShareLink(id, actor));
    }

    @GetMapping("/shared/progress/{token}")
    public ResponseEntity<SharedProgressResponse> getPublicProgress(@PathVariable String token) {
        return ResponseEntity.ok(shareService.getPublicProgress(token));
    }
}
