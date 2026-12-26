package com.drivingschool.service;

import com.drivingschool.dto.LearnerSkillProgressResponse;
import com.drivingschool.dto.SkillResponse;
import com.drivingschool.dto.UpdateSkillProgressRequest;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.EnrollmentStatus;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.LearnerSkillProgress;
import com.drivingschool.entity.Skill;
import com.drivingschool.entity.SkillVehicleType;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.ProgressMapper;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.LearnerSkillProgressRepository;
import com.drivingschool.repository.SkillRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.security.LearnerAccessPolicy;
import com.drivingschool.util.SkillStatusMapper;
import com.drivingschool.util.TextNormalizer;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing catalog skills, manual instructor skill updates, and automatic topic-to-skill updates.
 */
@Service
public class SkillProgressService {

    private final SkillRepository skillRepository;
    private final LearnerSkillProgressRepository skillProgressRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LearnerService learnerService;
    private final LearnerAccessPolicy learnerAccessPolicy;
    private final ProgressMapper progressMapper;

    public SkillProgressService(
            SkillRepository skillRepository,
            LearnerSkillProgressRepository skillProgressRepository,
            EnrollmentRepository enrollmentRepository,
            LearnerService learnerService,
            LearnerAccessPolicy learnerAccessPolicy,
            ProgressMapper progressMapper
    ) {
        this.skillRepository = skillRepository;
        this.skillProgressRepository = skillProgressRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.learnerService = learnerService;
        this.learnerAccessPolicy = learnerAccessPolicy;
        this.progressMapper = progressMapper;
    }

    @Transactional(readOnly = true)
    public List<SkillResponse> getCatalogSkills(SkillVehicleType vehicleType) {
        List<Skill> skills = vehicleType != null
                ? skillRepository.findByVehicleTypeAndActiveTrueOrderByIdAsc(vehicleType)
                : skillRepository.findByActiveTrueOrderByIdAsc();
        return skills.stream().map(progressMapper::toSkillResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<LearnerSkillProgressResponse> getLearnerSkills(
            Long learnerId,
            CustomUserDetails actor
    ) {
        Learner learner = learnerService.requireLearner(learnerId);
        learnerAccessPolicy.enforceReadAccess(learner, actor);
        return buildMergedSkillsForLearner(learner);
    }

    @Transactional(readOnly = true)
    public LearnerSkillProgressResponse getLearnerSkillById(
            Long learnerId,
            Long skillId,
            CustomUserDetails actor
    ) {
        Learner learner = learnerService.requireLearner(learnerId);
        learnerAccessPolicy.enforceReadAccess(learner, actor);
        Skill skill = requireSkill(skillId);

        return skillProgressRepository.findByLearnerIdAndSkillId(learnerId, skillId)
                .map(progressMapper::toLearnerSkillResponse)
                .orElseGet(() -> progressMapper.unstartedSkillResponse(skill));
    }

    @Transactional
    public LearnerSkillProgressResponse updateLearnerSkill(
            Long learnerId,
            Long skillId,
            UpdateSkillProgressRequest request,
            CustomUserDetails actor
    ) {
        Learner learner = learnerService.requireLearner(learnerId);
        learnerAccessPolicy.enforceInstructorOrAdminWriteAccess(learner, actor);
        Skill skill = requireSkill(skillId);

        LearnerSkillProgress entry = skillProgressRepository.findByLearnerIdAndSkillId(learnerId, skillId)
                .orElseGet(() -> {
                    LearnerSkillProgress created = new LearnerSkillProgress();
                    created.setLearner(learner);
                    created.setSkill(skill);
                    return created;
                });

        int score = request.score();
        entry.setScore(score);
        entry.setStatus(SkillStatusMapper.fromScore(score));
        if (request.instructorComment() != null) {
            entry.setInstructorComment(TextNormalizer.trimToNull(request.instructorComment()));
        }
        entry.setLastUpdatedAt(Instant.now());

        return progressMapper.toLearnerSkillResponse(skillProgressRepository.save(entry));
    }

    @Transactional
    public void applyLessonTopicsUpdate(
            Learner learner,
            SkillVehicleType vehicleType,
            int performanceRating,
            List<String> practicedTopics,
            List<String> improvementAreas,
            String instructorComment
    ) {
        if ((practicedTopics == null || practicedTopics.isEmpty())
                && (improvementAreas == null || improvementAreas.isEmpty())) {
            return;
        }

        List<Skill> catalog = skillRepository.findByVehicleTypeAndActiveTrueOrderByIdAsc(vehicleType);
        Map<String, Skill> skillByName = catalog.stream()
                .collect(Collectors.toMap(
                        s -> s.getName().trim().toLowerCase(),
                        s -> s,
                        (a, b) -> a
                ));

        Set<String> improvementSet = improvementAreas == null
                ? Set.of()
                : improvementAreas.stream()
                        .filter(s -> s != null && !s.isBlank())
                        .map(s -> s.trim().toLowerCase())
                        .collect(Collectors.toSet());

        int baseTarget = SkillStatusMapper.ratingToSkillScore(performanceRating);

        if (practicedTopics != null) {
            for (String rawTopic : practicedTopics) {
                if (rawTopic == null || rawTopic.isBlank()) {
                    continue;
                }
                Skill matched = skillByName.get(rawTopic.trim().toLowerCase());
                if (matched == null) {
                    continue;
                }
                boolean needsWork = improvementSet.contains(rawTopic.trim().toLowerCase());
                int targetScore = needsWork ? Math.min(baseTarget, 55) : baseTarget;
                upsertAutomaticSkillScore(learner, matched, targetScore, instructorComment);
            }
        }

        // If an improvement area wasn't in practicedTopics, initialize/nudge only if listed explicitly
        for (String areaLower : improvementSet) {
            boolean alreadyPracticed = practicedTopics != null && practicedTopics.stream()
                    .anyMatch(t -> t != null && t.trim().equalsIgnoreCase(areaLower));
            if (alreadyPracticed) {
                continue;
            }
            Skill matched = skillByName.get(areaLower);
            if (matched != null) {
                int cautiousScore = Math.min(baseTarget, 45);
                upsertAutomaticSkillScore(learner, matched, cautiousScore, instructorComment);
            }
        }
    }

    @Transactional(readOnly = true)
    public List<LearnerSkillProgressResponse> buildMergedSkillsForLearner(Learner learner) {
        SkillVehicleType preferredType = resolvePreferredSkillVehicleType(learner);
        List<Skill> catalog = skillRepository.findByVehicleTypeAndActiveTrueOrderByIdAsc(preferredType);

        Map<Long, LearnerSkillProgress> existingBySkillId = new LinkedHashMap<>();
        for (LearnerSkillProgress p : skillProgressRepository.findByLearnerIdOrderBySkillIdAsc(learner.getId())) {
            existingBySkillId.put(p.getSkill().getId(), p);
        }

        List<LearnerSkillProgressResponse> merged = new java.util.ArrayList<>();
        for (Skill skill : catalog) {
            LearnerSkillProgress recorded = existingBySkillId.remove(skill.getId());
            merged.add(recorded != null
                    ? progressMapper.toLearnerSkillResponse(recorded)
                    : progressMapper.unstartedSkillResponse(skill));
        }

        // Include any additional recorded skills (e.g. if learner switched vehicle category earlier)
        for (LearnerSkillProgress extra : existingBySkillId.values()) {
            merged.add(progressMapper.toLearnerSkillResponse(extra));
        }
        return merged;
    }

    private void upsertAutomaticSkillScore(
            Learner learner,
            Skill skill,
            int targetScore,
            String comment
    ) {
        Optional<LearnerSkillProgress> existingOpt =
                skillProgressRepository.findByLearnerIdAndSkillId(learner.getId(), skill.getId());

        LearnerSkillProgress entry = existingOpt.orElseGet(() -> {
            LearnerSkillProgress created = new LearnerSkillProgress();
            created.setLearner(learner);
            created.setSkill(skill);
            created.setScore(0);
            return created;
        });

        int updatedScore = existingOpt.isPresent()
                ? Math.round((entry.getScore() + targetScore) / 2.0f)
                : targetScore;
        updatedScore = Math.max(0, Math.min(100, updatedScore));

        entry.setScore(updatedScore);
        entry.setStatus(SkillStatusMapper.fromScore(updatedScore));
        if (comment != null && !comment.isBlank()) {
            entry.setInstructorComment(comment.trim());
        }
        entry.setLastUpdatedAt(Instant.now());
        skillProgressRepository.save(entry);
    }

    private SkillVehicleType resolvePreferredSkillVehicleType(Learner learner) {
        List<Enrollment> enrollments = enrollmentRepository.findByLearnerIdOrderByCreatedAtDesc(learner.getId());
        Optional<Enrollment> active = enrollments.stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                .findFirst();
        if (active.isPresent()) {
            return SkillStatusMapper.mapCourseVehicleType(active.get().getCourse().getVehicleType());
        }
        if (!enrollments.isEmpty()) {
            return SkillStatusMapper.mapCourseVehicleType(enrollments.get(0).getCourse().getVehicleType());
        }
        return SkillStatusMapper.mapCourseVehicleType(learner.getVehiclePreference());
    }

    private Skill requireSkill(Long skillId) {
        return skillRepository.findById(skillId)
                .orElseThrow(() -> new ResourceNotFoundException("Skill not found with id: " + skillId));
    }
}
