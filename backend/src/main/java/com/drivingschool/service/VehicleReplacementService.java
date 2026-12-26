package com.drivingschool.service;

import com.drivingschool.dto.LessonResponse;
import com.drivingschool.dto.LessonVehicleChangeResponse;
import com.drivingschool.dto.MarkReplacementUnavailableRequest;
import com.drivingschool.dto.ReplaceVehicleRequest;
import com.drivingschool.dto.ReplaceVehicleResponse;
import com.drivingschool.dto.ReplacementVehicleResponse;
import com.drivingschool.entity.AuditAction;
import com.drivingschool.entity.BreakdownAffectedLesson;
import com.drivingschool.entity.BreakdownRecoveryStatus;
import com.drivingschool.entity.BreakdownStatus;
import com.drivingschool.entity.Instructor;
import com.drivingschool.entity.InstructorStatus;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonHistoryEventType;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.LessonStatusHistory;
import com.drivingschool.entity.LessonVehicleChange;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.entity.VehicleStatus;
import com.drivingschool.entity.VehicleType;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.ForbiddenOperationException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.exception.SchedulingConflictException;
import com.drivingschool.mapper.BreakdownMapper;
import com.drivingschool.mapper.LessonMapper;
import com.drivingschool.repository.BreakdownAffectedLessonRepository;
import com.drivingschool.repository.InstructorRepository;
import com.drivingschool.repository.LearnerRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.LessonStatusHistoryRepository;
import com.drivingschool.repository.LessonVehicleChangeRepository;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.repository.VehicleBreakdownRepository;
import com.drivingschool.repository.VehicleMaintenanceRepository;
import com.drivingschool.repository.VehicleRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.util.SchedulingRules;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service handling compatible replacement vehicle discovery, transactional vehicle replacement,
 * fallback handling, and immutable vehicle change history.
 */
@Service
public class VehicleReplacementService {

    private final LessonRepository lessonRepository;
    private final LessonStatusHistoryRepository lessonStatusHistoryRepository;
    private final LearnerRepository learnerRepository;
    private final InstructorRepository instructorRepository;
    private final VehicleRepository vehicleRepository;
    private final VehicleMaintenanceRepository maintenanceRepository;
    private final VehicleBreakdownRepository breakdownRepository;
    private final BreakdownAffectedLessonRepository affectedLessonRepository;
    private final LessonVehicleChangeRepository vehicleChangeRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final LearnerService learnerService;
    private final InstructorService instructorService;
    private final BreakdownMapper breakdownMapper;
    private final LessonMapper lessonMapper;

    public VehicleReplacementService(
            LessonRepository lessonRepository,
            LessonStatusHistoryRepository lessonStatusHistoryRepository,
            LearnerRepository learnerRepository,
            InstructorRepository instructorRepository,
            VehicleRepository vehicleRepository,
            VehicleMaintenanceRepository maintenanceRepository,
            VehicleBreakdownRepository breakdownRepository,
            BreakdownAffectedLessonRepository affectedLessonRepository,
            LessonVehicleChangeRepository vehicleChangeRepository,
            UserRepository userRepository,
            NotificationService notificationService,
            AuditLogService auditLogService,
            LearnerService learnerService,
            InstructorService instructorService,
            BreakdownMapper breakdownMapper,
            LessonMapper lessonMapper
    ) {
        this.lessonRepository = lessonRepository;
        this.lessonStatusHistoryRepository = lessonStatusHistoryRepository;
        this.learnerRepository = learnerRepository;
        this.instructorRepository = instructorRepository;
        this.vehicleRepository = vehicleRepository;
        this.maintenanceRepository = maintenanceRepository;
        this.breakdownRepository = breakdownRepository;
        this.affectedLessonRepository = affectedLessonRepository;
        this.vehicleChangeRepository = vehicleChangeRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.auditLogService = auditLogService;
        this.learnerService = learnerService;
        this.instructorService = instructorService;
        this.breakdownMapper = breakdownMapper;
        this.lessonMapper = lessonMapper;
    }

    @Transactional(readOnly = true)
    public List<ReplacementVehicleResponse> findReplacementVehicles(Long lessonId) {
        Lesson lesson = requireLesson(lessonId);
        ensureLessonReplaceableStatus(lesson);

        VehicleType requiredType = SchedulingRules.mapCourseVehicleType(
                lesson.getEnrollment().getCourse().getVehicleType()
        );
        LocalDateTime lessonStartDt = LocalDateTime.of(lesson.getLessonDate(), lesson.getStartTime());
        LocalDateTime lessonEndDt = LocalDateTime.of(lesson.getLessonDate(), lesson.getEndTime());

        List<Vehicle> candidates = vehicleRepository
                .findByActiveTrueAndStatusAndVehicleTypeAndIdNotOrderByIdAsc(
                        VehicleStatus.AVAILABLE,
                        requiredType,
                        lesson.getVehicle().getId()
                );

        return candidates.stream()
                .filter(candidate -> !candidate.hasExpiredDocumentOn(lesson.getLessonDate()))
                .filter(candidate -> !breakdownRepository.existsByVehicleIdAndStatus(
                        candidate.getId(), BreakdownStatus.OPEN))
                .filter(candidate -> !lessonRepository.existsVehicleTimeOverlap(
                        candidate.getId(),
                        lesson.getLessonDate(),
                        lesson.getStartTime(),
                        lesson.getEndTime(),
                        SchedulingRules.OCCUPYING_LESSON_STATUSES,
                        lesson.getId()
                ))
                .filter(candidate -> !maintenanceRepository.existsOverlappingMaintenance(
                        candidate.getId(),
                        lessonStartDt,
                        lessonEndDt,
                        SchedulingRules.BLOCKING_MAINTENANCE_STATUSES
                ))
                .map(breakdownMapper::toReplacementVehicleResponse)
                .toList();
    }

    @Transactional
    public ReplaceVehicleResponse replaceVehicle(
            Long lessonId,
            ReplaceVehicleRequest request,
            CustomUserDetails actor
    ) {
        Lesson lesson = requireLesson(lessonId);
        ensureLessonReplaceableStatus(lesson);

        Long oldVehicleId = lesson.getVehicle().getId();
        Long replacementVehicleId = request.replacementVehicleId();
        if (oldVehicleId.equals(replacementVehicleId)) {
            throw new BusinessRuleException("Replacement vehicle must differ from the currently assigned vehicle.");
        }

        // Fixed lock order matching Phase 3 prevents deadlocks:
        // Learner -> Instructor -> Vehicles (ascending ID order)
        Learner lockedLearner = learnerRepository.findByIdForUpdate(lesson.getLearner().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Learner not found."));
        Instructor lockedInstructor = instructorRepository.findByIdForUpdate(lesson.getInstructor().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Instructor not found."));
        Vehicle oldVehicle;
        Vehicle replacementVehicle;
        if (oldVehicleId < replacementVehicleId) {
            oldVehicle = vehicleRepository.findByIdForUpdate(oldVehicleId)
                    .orElseThrow(() -> new ResourceNotFoundException("Original vehicle not found with id: " + oldVehicleId));
            replacementVehicle = vehicleRepository.findByIdForUpdate(replacementVehicleId)
                    .orElseThrow(() -> new ResourceNotFoundException("Replacement vehicle not found with id: " + replacementVehicleId));
        } else {
            replacementVehicle = vehicleRepository.findByIdForUpdate(replacementVehicleId)
                    .orElseThrow(() -> new ResourceNotFoundException("Replacement vehicle not found with id: " + replacementVehicleId));
            oldVehicle = vehicleRepository.findByIdForUpdate(oldVehicleId)
                    .orElseThrow(() -> new ResourceNotFoundException("Original vehicle not found with id: " + oldVehicleId));
        }

        if (!lockedLearner.isActive()) {
            throw new BusinessRuleException("Assigned learner is inactive.");
        }

        boolean originalUnavailable = !oldVehicle.isActive()
                || oldVehicle.getStatus() == VehicleStatus.BREAKDOWN
                || oldVehicle.getStatus() == VehicleStatus.MAINTENANCE
                || oldVehicle.getStatus() == VehicleStatus.INACTIVE
                || breakdownRepository.existsByVehicleIdAndStatus(oldVehicle.getId(), BreakdownStatus.OPEN);

        if (!originalUnavailable) {
            throw new BusinessRuleException(
                    "Original vehicle " + oldVehicle.getVehicleNumber() + " is still available; replacement is not needed."
            );
        }

        if (!lockedInstructor.isActive() || lockedInstructor.getStatus() != InstructorStatus.ACTIVE) {
            throw new BusinessRuleException("Assigned instructor is inactive.");
        }

        if (!replacementVehicle.isActive() || replacementVehicle.getStatus() != VehicleStatus.AVAILABLE) {
            throw new BusinessRuleException(
                    "Replacement vehicle " + replacementVehicle.getVehicleNumber() + " is not available."
            );
        }

        if (breakdownRepository.existsByVehicleIdAndStatus(replacementVehicle.getId(), BreakdownStatus.OPEN)) {
            throw new BusinessRuleException(
                    "Replacement vehicle " + replacementVehicle.getVehicleNumber() + " has an open breakdown."
            );
        }

        if (replacementVehicle.hasExpiredDocumentOn(lesson.getLessonDate())) {
            throw new BusinessRuleException(
                    "Replacement vehicle " + replacementVehicle.getVehicleNumber()
                            + " has an expired compliance document on " + lesson.getLessonDate()
            );
        }

        VehicleType requiredType = SchedulingRules.mapCourseVehicleType(
                lesson.getEnrollment().getCourse().getVehicleType()
        );
        if (replacementVehicle.getVehicleType() != requiredType) {
            throw new BusinessRuleException(
                    "Replacement vehicle type " + replacementVehicle.getVehicleType()
                            + " does not match required type " + requiredType
            );
        }

        LocalDateTime lessonStartDt = LocalDateTime.of(lesson.getLessonDate(), lesson.getStartTime());
        LocalDateTime lessonEndDt = LocalDateTime.of(lesson.getLessonDate(), lesson.getEndTime());
        if (maintenanceRepository.existsOverlappingMaintenance(
                replacementVehicle.getId(),
                lessonStartDt,
                lessonEndDt,
                SchedulingRules.BLOCKING_MAINTENANCE_STATUSES
        )) {
            throw new BusinessRuleException(
                    "Replacement vehicle is scheduled for maintenance during this lesson slot."
            );
        }

        if (lessonRepository.existsVehicleTimeOverlap(
                replacementVehicle.getId(),
                lesson.getLessonDate(),
                lesson.getStartTime(),
                lesson.getEndTime(),
                SchedulingRules.OCCUPYING_LESSON_STATUSES,
                lesson.getId()
        )) {
            throw new SchedulingConflictException(
                    "Replacement vehicle is already booked for this time slot."
            );
        }

        User changedBy = userRepository.findById(actor.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Acting user not found."));

        // Preserve original vehicle in immutable history before switching lesson.vehicle
        LessonVehicleChange history = new LessonVehicleChange();
        history.setLesson(lesson);
        history.setOldVehicle(oldVehicle);
        history.setNewVehicle(replacementVehicle);
        history.setReason(request.reason().trim());
        history.setChangedBy(changedBy);
        LessonVehicleChange savedHistory = vehicleChangeRepository.save(history);

        lesson.setVehicle(replacementVehicle);
        Lesson savedLesson = lessonRepository.save(lesson);

        recordLessonHistory(
                savedLesson,
                LessonHistoryEventType.UPDATED,
                oldVehicle.getId(),
                replacementVehicle.getId(),
                savedHistory.getReason(),
                actor.getId()
        );
        resolvePendingRecoveryItems(
                savedLesson.getId(),
                BreakdownRecoveryStatus.REPLACED,
                actor.getId(),
                savedHistory.getReason()
        );

        notificationService.recordVehicleReplaced(savedLesson, oldVehicle, replacementVehicle);
        auditLogService.recordAction(
                actor,
                AuditAction.VEHICLE_REPLACED,
                "LESSON",
                savedLesson.getId(),
                savedLesson,
                oldVehicle,
                replacementVehicle,
                savedHistory.getReason(),
                "Replaced " + oldVehicle.getVehicleNumber() + " -> " + replacementVehicle.getVehicleNumber()
        );

        return new ReplaceVehicleResponse(
                lessonMapper.toResponse(savedLesson),
                breakdownMapper.toVehicleChangeResponse(savedHistory)
        );
    }

    @Transactional
    public LessonResponse markReplacementUnavailable(
            Long lessonId,
            MarkReplacementUnavailableRequest request,
            CustomUserDetails actor
    ) {
        Lesson lesson = requireLesson(lessonId);
        ensureLessonReplaceableStatus(lesson);

        String reason = request.reason().trim();
        lesson.setStatus(LessonStatus.RESCHEDULED);
        String existingNotes = lesson.getNotes();
        String appended = "Replacement unavailable: " + reason;
        lesson.setNotes(existingNotes == null || existingNotes.isBlank()
                ? appended
                : existingNotes + " | " + appended);

        Lesson savedLesson = lessonRepository.save(lesson);

        recordLessonHistory(
                savedLesson,
                LessonHistoryEventType.RESCHEDULED,
                savedLesson.getVehicle().getId(),
                savedLesson.getVehicle().getId(),
                "Replacement unavailable: " + reason,
                actor.getId()
        );
        resolvePendingRecoveryItems(
                savedLesson.getId(),
                BreakdownRecoveryStatus.RESCHEDULED,
                actor.getId(),
                "Replacement unavailable: " + reason
        );

        notificationService.recordReplacementUnavailable(savedLesson, reason);
        auditLogService.recordAction(
                actor,
                AuditAction.REPLACEMENT_UNAVAILABLE,
                "LESSON",
                savedLesson.getId(),
                savedLesson,
                savedLesson.getVehicle(),
                null,
                reason,
                "Lesson marked RESCHEDULED pending new slot/vehicle"
        );

        return lessonMapper.toResponse(savedLesson);
    }

    @Transactional(readOnly = true)
    public List<LessonVehicleChangeResponse> getVehicleChangeHistory(
            Long lessonId,
            CustomUserDetails actor
    ) {
        Lesson lesson = requireLesson(lessonId);
        if (actor.getRole() == Role.LEARNER) {
            learnerService.enforceLearnerReadAccess(lesson.getLearner(), actor);
        } else if (actor.getRole() == Role.INSTRUCTOR) {
            instructorService.enforceInstructorReadAccess(lesson.getInstructor(), actor);
        } else if (actor.getRole() != Role.OWNER && actor.getRole() != Role.STAFF) {
            throw new ForbiddenOperationException("Unauthorized role.");
        }

        return vehicleChangeRepository.findByLessonIdOrderByChangedAtDesc(lessonId)
                .stream()
                .map(breakdownMapper::toVehicleChangeResponse)
                .toList();
    }

    private Lesson requireLesson(Long lessonId) {
        return lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException("Lesson not found with id: " + lessonId));
    }

    private void ensureLessonReplaceableStatus(Lesson lesson) {
        if (lesson.getStatus() == LessonStatus.CANCELLED || lesson.getStatus() == LessonStatus.COMPLETED) {
            throw new BusinessRuleException(
                    "Completed or cancelled lessons cannot undergo vehicle replacement."
            );
        }
    }

    private void recordLessonHistory(
            Lesson lesson,
            LessonHistoryEventType eventType,
            Long oldVehicleId,
            Long newVehicleId,
            String reason,
            Long changedByUserId
    ) {
        LessonStatusHistory entry = new LessonStatusHistory();
        entry.setLesson(lesson);
        entry.setEventType(eventType);
        entry.setOldLessonDate(lesson.getLessonDate());
        entry.setOldStartTime(lesson.getStartTime());
        entry.setOldEndTime(lesson.getEndTime());
        entry.setOldInstructorId(lesson.getInstructor().getId());
        entry.setOldVehicleId(oldVehicleId);
        entry.setNewLessonDate(lesson.getLessonDate());
        entry.setNewStartTime(lesson.getStartTime());
        entry.setNewEndTime(lesson.getEndTime());
        entry.setNewInstructorId(lesson.getInstructor().getId());
        entry.setNewVehicleId(newVehicleId);
        entry.setReason(reason);
        entry.setChangedByUserId(changedByUserId);
        lessonStatusHistoryRepository.save(entry);
    }

    private void resolvePendingRecoveryItems(
            Long lessonId,
            BreakdownRecoveryStatus targetStatus,
            Long actorUserId,
            String notes
    ) {
        List<BreakdownAffectedLesson> pendingItems = affectedLessonRepository
                .findByLessonIdAndRecoveryStatus(lessonId, BreakdownRecoveryStatus.PENDING);
        Instant now = Instant.now();
        for (BreakdownAffectedLesson item : pendingItems) {
            item.setRecoveryStatus(targetStatus);
            item.setResolvedByUserId(actorUserId);
            item.setResolvedAt(now);
            item.setNotes(notes);
            affectedLessonRepository.save(item);
        }
    }
}
