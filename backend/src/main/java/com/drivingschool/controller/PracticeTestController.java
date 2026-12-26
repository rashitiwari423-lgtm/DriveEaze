package com.drivingschool.controller;

import com.drivingschool.dto.CreatePracticeTestRequest;
import com.drivingschool.dto.PracticeTestResponse;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.PracticeTestService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for recording and viewing learner practice test results.
 */
@RestController
@RequestMapping("/api")
public class PracticeTestController {

    private final PracticeTestService practiceTestService;

    public PracticeTestController(PracticeTestService practiceTestService) {
        this.practiceTestService = practiceTestService;
    }

    @PostMapping("/learners/{learnerId}/practice-tests")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<PracticeTestResponse> recordPracticeTest(
            @PathVariable Long learnerId,
            @Valid @RequestBody CreatePracticeTestRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(practiceTestService.recordPracticeTest(learnerId, request, actor));
    }

    @GetMapping("/learners/{learnerId}/practice-tests")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<List<PracticeTestResponse>> getLearnerPracticeTests(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(practiceTestService.getPracticeTestsForLearner(learnerId, actor));
    }

    @GetMapping("/practice-tests/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<PracticeTestResponse> getPracticeTestById(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(practiceTestService.getPracticeTestById(id, actor));
    }
}
