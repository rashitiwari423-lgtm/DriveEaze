package com.drivingschool.controller;

import com.drivingschool.dto.AuthResponse;
import com.drivingschool.dto.LoginRequest;
import com.drivingschool.dto.LogoutResponse;
import com.drivingschool.dto.RegisterUserRequest;
import com.drivingschool.dto.SignupRequest;
import com.drivingschool.dto.UserSummaryResponse;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authentication and user profile endpoints for DriveEaze Phase 1.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/signup")
    public ResponseEntity<UserSummaryResponse> signup(@Valid @RequestBody SignupRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(authService.signupLearner(request));
    }

    @PostMapping("/register")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<UserSummaryResponse> register(
            @Valid @RequestBody RegisterUserRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(authService.registerUser(request, currentUser));
    }

    @GetMapping("/me")
    public ResponseEntity<UserSummaryResponse> me(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(authService.getCurrentProfile(currentUser));
    }

    @PostMapping("/logout")
    public ResponseEntity<LogoutResponse> logout() {
        // Stateless JWT: server holds no session; client discards the Bearer token.
        return ResponseEntity.ok(
                new LogoutResponse("Logged out successfully. Client token cleared.")
        );
    }
}
