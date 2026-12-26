package com.drivingschool.controller;

import com.drivingschool.dto.HealthResponse;
import com.drivingschool.service.HealthService;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes health and readiness endpoints for the DriveEaze backend.
 */
@RestController
@RequestMapping("/api")
public class HealthController {

    private final HealthService healthService;
    private final String applicationName;

    public HealthController(
            HealthService healthService,
            @Value("${spring.application.name:DriveEaze}") String applicationName) {
        this.healthService = healthService;
        this.applicationName = applicationName;
    }

    /**
     * Returns overall application status and MySQL database connectivity status.
     */
    @GetMapping("/health")
    public ResponseEntity<HealthResponse> getHealth() {
        boolean databaseUp = healthService.isDatabaseReachable();
        String state = databaseUp ? "UP" : "DOWN";
        HttpStatus httpStatus = databaseUp ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;

        HealthResponse response = new HealthResponse(
                state,
                applicationName,
                state,
                Instant.now());

        return ResponseEntity.status(httpStatus).body(response);
    }
}
