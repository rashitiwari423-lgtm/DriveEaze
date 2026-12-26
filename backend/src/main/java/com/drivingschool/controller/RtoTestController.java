package com.drivingschool.controller;

import com.drivingschool.dto.CreateRtoTestRequest;
import com.drivingschool.dto.RtoTestResponse;
import com.drivingschool.dto.UpdateRtoResultRequest;
import com.drivingschool.dto.UpdateRtoTestRequest;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.RtoTestService;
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
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for RTO test bookings, multiple attempt tracking, cancellations, and results.
 */
@RestController
@RequestMapping("/api")
public class RtoTestController {

    private final RtoTestService rtoTestService;

    public RtoTestController(RtoTestService rtoTestService) {
        this.rtoTestService = rtoTestService;
    }

    @PostMapping("/rto-tests")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<RtoTestResponse> createTest(@Valid @RequestBody CreateRtoTestRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(rtoTestService.createTest(request));
    }

    @GetMapping("/rto-tests")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<RtoTestResponse>> getTests() {
        return ResponseEntity.ok(rtoTestService.getAllTests());
    }

    @GetMapping("/rto-tests/upcoming")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<RtoTestResponse>> getUpcomingTests() {
        return ResponseEntity.ok(rtoTestService.getUpcomingTests());
    }

    @GetMapping("/rto-tests/failed")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<RtoTestResponse>> getFailedTests() {
        return ResponseEntity.ok(rtoTestService.getFailedTests());
    }

    @GetMapping("/rto-tests/passed")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<RtoTestResponse>> getPassedTests() {
        return ResponseEntity.ok(rtoTestService.getPassedTests());
    }

    @GetMapping("/rto-tests/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<RtoTestResponse> getTest(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(rtoTestService.getTestById(id, actor));
    }

    @GetMapping("/learners/{learnerId}/rto-tests")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<List<RtoTestResponse>> getLearnerTests(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(rtoTestService.getTestsForLearner(learnerId, actor));
    }

    @PutMapping("/rto-tests/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<RtoTestResponse> updateTest(
            @PathVariable Long id,
            @Valid @RequestBody UpdateRtoTestRequest request
    ) {
        return ResponseEntity.ok(rtoTestService.updateTest(id, request));
    }

    @PatchMapping("/rto-tests/{id}/cancel")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<RtoTestResponse> cancelTest(@PathVariable Long id) {
        return ResponseEntity.ok(rtoTestService.cancelTest(id));
    }

    @PatchMapping("/rto-tests/{id}/result")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<RtoTestResponse> recordResult(
            @PathVariable Long id,
            @Valid @RequestBody UpdateRtoResultRequest request
    ) {
        return ResponseEntity.ok(rtoTestService.recordResult(id, request));
    }
}
