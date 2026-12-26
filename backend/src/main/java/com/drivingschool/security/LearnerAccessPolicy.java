package com.drivingschool.security;

import com.drivingschool.entity.Learner;
import com.drivingschool.entity.Role;
import com.drivingschool.exception.ForbiddenOperationException;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.service.LearnerService;
import org.springframework.stereotype.Component;

/**
 * Shared Phase 5 authorization policy checking OWNER/STAFF, owning LEARNER, and assigned INSTRUCTOR access.
 */
@Component
public class LearnerAccessPolicy {

    private final LearnerService learnerService;
    private final LessonRepository lessonRepository;

    public LearnerAccessPolicy(
            LearnerService learnerService,
            LessonRepository lessonRepository
    ) {
        this.learnerService = learnerService;
        this.lessonRepository = lessonRepository;
    }

    public void enforceReadAccess(Learner learner, CustomUserDetails actor) {
        if (actor.getRole() == Role.OWNER || actor.getRole() == Role.STAFF) {
            return;
        }
        if (actor.getRole() == Role.LEARNER) {
            learnerService.enforceLearnerReadAccess(learner, actor);
            return;
        }
        if (actor.getRole() == Role.INSTRUCTOR
                && lessonRepository.existsByLearnerIdAndInstructorUserId(learner.getId(), actor.getId())) {
            return;
        }
        throw new ForbiddenOperationException("You do not have permission to view this learner's training records.");
    }

    public void enforceInstructorOrAdminWriteAccess(Learner learner, CustomUserDetails actor) {
        if (actor.getRole() == Role.OWNER || actor.getRole() == Role.STAFF) {
            return;
        }
        if (actor.getRole() == Role.INSTRUCTOR
                && lessonRepository.existsByLearnerIdAndInstructorUserId(learner.getId(), actor.getId())) {
            return;
        }
        throw new ForbiddenOperationException("Only assigned instructors or administrators may update official training progress.");
    }
}
