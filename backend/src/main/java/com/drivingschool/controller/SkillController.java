package com.drivingschool.controller;

import com.drivingschool.dto.LearnerSkillProgressResponse;
import com.drivingschool.dto.SkillResponse;
import com.drivingschool.dto.UpdateSkillProgressRequest;
import com.drivingschool.entity.SkillVehicleType;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.SkillProgressService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for the reusable skill catalog and per-learner skill mastery tracking.
 */
@RestController
@RequestMapping("/api")
public class SkillController {

    private final SkillProgressService skillProgressService;

    public SkillController(SkillProgressService skillProgressService) {
        this.skillProgressService = skillProgressService;
    }

    @GetMapping("/skills")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<SkillResponse>> listSkills(
            @RequestParam(required = false) SkillVehicleType vehicleType
    ) {
        return ResponseEntity.ok(skillProgressService.getCatalogSkills(vehicleType));
    }

    @GetMapping("/learners/{learnerId}/skills")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<List<LearnerSkillProgressResponse>> getLearnerSkills(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(skillProgressService.getLearnerSkills(learnerId, actor));
    }

    @GetMapping("/learners/{learnerId}/skills/{skillId}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER')")
    public ResponseEntity<LearnerSkillProgressResponse> getLearnerSkill(
            @PathVariable Long learnerId,
            @PathVariable Long skillId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(skillProgressService.getLearnerSkillById(learnerId, skillId, actor));
    }

    @PatchMapping("/learners/{learnerId}/skills/{skillId}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'INSTRUCTOR')")
    public ResponseEntity<LearnerSkillProgressResponse> updateLearnerSkill(
            @PathVariable Long learnerId,
            @PathVariable Long skillId,
            @Valid @RequestBody UpdateSkillProgressRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(skillProgressService.updateLearnerSkill(learnerId, skillId, request, actor));
    }
}
