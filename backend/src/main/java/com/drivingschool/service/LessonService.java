package com.drivingschool.service;

import com.drivingschool.dto.CreateLessonRequest;
import com.drivingschool.dto.LessonResponse;
import com.drivingschool.dto.RescheduleLessonRequest;
import com.drivingschool.dto.UpdateLessonRequest;
import com.drivingschool.entity.AuditAction;
import com.drivingschool.entity.BreakdownStatus;
import com.drivingschool.entity.Course;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.EnrollmentStatus;
import com.drivingschool.entity.Instructor;
import com.drivingschool.entity.InstructorSkill;
import com.drivingschool.entity.InstructorStatus;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonHistoryEventType;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.LessonStatusHistory;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.entity.VehicleStatus;
import com.drivingschool.entity.VehicleType;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.ForbiddenOperationException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.exception.SchedulingConflictException;
import com.drivingschool.mapper.LessonMapper;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.InstructorAvailabilityRepository;
import com.drivingschool.repository.InstructorLeaveRepository;
import com.drivingschool.repository.InstructorRepository;
import com.drivingschool.repository.LearnerRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.LessonStatusHistoryRepository;
import com.drivingschool.repository.VehicleBreakdownRepository;
import com.drivingschool.repository.VehicleMaintenanceRepository;
import com.drivingschool.repository.VehicleRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.util.SchedulingRules;
import com.drivingschool.util.TextNormalizer;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Core Phase 3 scheduling service enforcing resource eligibility, compatibility, and overlap prevention.
 */
@Service
public class LessonService {

    private final LessonRepository lessonRepository;
    private final LessonStatusHistoryRepository lessonStatusHistoryRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LearnerRepository learnerRepository;
    private final InstructorRepository instructorRepository;
    private final InstructorAvailabilityRepository availabilityRepository;
    private final InstructorLeaveRepository leaveRepository;
    private final VehicleRepository vehicleRepository;
    private final VehicleBreakdownRepository vehicleBreakdownRepository;
    private final VehicleMaintenanceRepository maintenanceRepository;
    private final LearnerService learnerService;
    private final InstructorService instructorService;
    private final VehicleService vehicleService;
    private final NumberSequenceService numberSequenceService;
    private final LessonMapper lessonMapper;
    private final AuditLogService auditLogService;
    private final FraudAlertService fraudAlertService;

    public LessonService(
            LessonRepository lessonRepository,
            LessonStatusHistoryRepository lessonStatusHistoryRepository,
            EnrollmentRepository enrollmentRepository,
            LearnerRepository learnerRepository,
            InstructorRepository instructorRepository,
            InstructorAvailabilityRepository availabilityRepository,
            InstructorLeaveRepository leaveRepository,
            VehicleRepository vehicleRepository,
            VehicleBreakdownRepository vehicleBreakdownRepository,
            VehicleMaintenanceRepository maintenanceRepository,
            LearnerService learnerService,
            InstructorService instructorService,
            VehicleService vehicleService,
            NumberSequenceService numberSequenceService,
            LessonMapper lessonMapper,
            AuditLogService auditLogService,
            FraudAlertService fraudAlertService
    ) {
        this.lessonRepository = lessonRepository;
        this.lessonStatusHistoryRepository = lessonStatusHistoryRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.learnerRepository = learnerRepository;
        this.instructorRepository = instructorRepository;
        this.availabilityRepository = availabilityRepository;
        this.leaveRepository = leaveRepository;
        this.vehicleRepository = vehicleRepository;
        this.vehicleBreakdownRepository = vehicleBreakdownRepository;
        this.maintenanceRepository = maintenanceRepository;
        this.learnerService = learnerService;
        this.instructorService = instructorService;
        this.vehicleService = vehicleService;
        this.numberSequenceService = numberSequenceService;
        this.lessonMapper = lessonMapper;
        this.auditLogService = auditLogService;
        this.fraudAlertService = fraudAlertService;
    }

    @Transactional
    public LessonResponse createLesson(CreateLessonRequest request, CustomUserDetails actor) {
        Enrollment enrollment = enrollmentRepository.findById(request.enrollmentId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Enrollment not found with id: " + request.enrollmentId()
                ));

        Learner learner = enrollment.getLearner();
        if (actor.getRole() == Role.LEARNER) {
            learnerService.enforceLearnerReadAccess(learner, actor);
        }

        validateEnrollmentForScheduling(enrollment, learner);
        Course course = enrollment.getCourse();

        TimeWindow window = resolveAndValidateWindow(request.startTime(), request.endTime(), course);
        SchedulingRules.validateNotInPast(request.lessonDate(), window.startTime());

        // Fixed lock order prevents cross-resource deadlocks: Learner -> Instructor -> Vehicle
        Learner lockedLearner = lockLearner(learner.getId());
        Instructor instructor = lockInstructor(request.instructorId());
        Vehicle vehicle = lockVehicle(request.vehicleId());

        long scheduledCount = lessonRepository.countByEnrollmentIdAndStatusIn(
                enrollment.getId(),
                SchedulingRules.COUNTED_LESSON_STATUSES
        );
        if (scheduledCount >= enrollment.getTotalLessons()) {
            throw new BusinessRuleException(
                    "Enrollment lesson limit reached (" + enrollment.getTotalLessons() + " lessons)."
            );
        }

        validateScheduleEligibilityAndConflicts(
                lockedLearner,
                course,
                instructor,
                vehicle,
                request.lessonDate(),
                window.startTime(),
                window.endTime(),
                null
        );

        Lesson lesson = new Lesson();
        lesson.setLessonNumber(numberSequenceService.nextNumber(NumberSequenceService.PREFIX_LESSON));
        lesson.setLearner(lockedLearner);
        lesson.setEnrollment(enrollment);
        lesson.setInstructor(instructor);
        lesson.setVehicle(vehicle);
        lesson.setLessonDate(request.lessonDate());
        lesson.setStartTime(window.startTime());
        lesson.setEndTime(window.endTime());
        lesson.setDurationMinutes(window.durationMinutes());
        lesson.setStatus(LessonStatus.SCHEDULED);
        lesson.setPickupRequired(Boolean.TRUE.equals(request.pickupRequired()));
        lesson.setPickupLocation(TextNormalizer.trimToNull(request.pickupLocation()));
        lesson.setNotes(TextNormalizer.trimToNull(request.notes()));

        Lesson saved = lessonRepository.save(lesson);
        recordHistory(
                saved,
                LessonHistoryEventType.SCHEDULED,
                null, null, null, null, null,
                saved.getLessonDate(), saved.getStartTime(), saved.getEndTime(),
                saved.getInstructor().getId(), saved.getVehicle().getId(),
                "Lesson scheduled",
                actor.getId()
        );
        return lessonMapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<LessonResponse> getAllLessons(LocalDate date, LessonStatus status) {
        List<Lesson> lessons = date != null
                ? lessonRepository.findByLessonDateOrderByStartTimeAsc(date)
                : lessonRepository.findAllByOrderByLessonDateAscStartTimeAsc();
        return lessons.stream()
                .filter(l -> status == null || l.getStatus() == status)
                .map(lessonMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public LessonResponse getLessonById(Long id, CustomUserDetails actor) {
        Lesson lesson = requireLesson(id);
        enforceLessonReadAccess(lesson, actor);
        return lessonMapper.toResponse(lesson);
    }

    @Transactional(readOnly = true)
    public List<LessonResponse> getLessonsByLearner(Long learnerId, CustomUserDetails actor) {
        Learner learner = learnerService.requireLearner(learnerId);
        learnerService.enforceLearnerReadAccess(learner, actor);
        return lessonRepository.findByLearnerIdOrderByLessonDateDescStartTimeDesc(learnerId)
                .stream()
                .map(lessonMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<LessonResponse> getLessonsByInstructor(Long instructorId, CustomUserDetails actor) {
        Instructor instructor = instructorService.requireInstructor(instructorId);
        instructorService.enforceInstructorReadAccess(instructor, actor);
        return lessonRepository.findByInstructorIdOrderByLessonDateAscStartTimeAsc(instructorId)
                .stream()
                .map(lessonMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<LessonResponse> getLessonsByVehicle(Long vehicleId) {
        vehicleService.requireVehicle(vehicleId);
        return lessonRepository.findByVehicleIdOrderByLessonDateAscStartTimeAsc(vehicleId)
                .stream()
                .map(lessonMapper::toResponse)
                .toList();
    }

    @Transactional
    public LessonResponse updateLessonDetails(
            Long id,
            UpdateLessonRequest request,
            CustomUserDetails actor
    ) {
        Lesson lesson = requireLesson(id);
        enforceLessonManageAccess(lesson, actor);

        if (lesson.getStatus() == LessonStatus.CANCELLED || lesson.getStatus() == LessonStatus.COMPLETED) {
            throw new BusinessRuleException("Completed or cancelled lessons cannot be modified.");
        }

        if (request.pickupRequired() != null) {
            lesson.setPickupRequired(request.pickupRequired());
        }
        lesson.setPickupLocation(TextNormalizer.trimToNull(request.pickupLocation()));
        lesson.setNotes(TextNormalizer.trimToNull(request.notes()));

        Lesson saved = lessonRepository.save(lesson);
        auditLogService.recordAction(
                actor, AuditAction.LESSON_MODIFIED, "LESSON", saved.getId(), saved,
                null, null, null, "Lesson details updated"
        );
        fraudAlertService.checkLessonActivity(saved);
        return lessonMapper.toResponse(saved);
    }

    @Transactional
    public LessonResponse rescheduleLesson(
            Long id,
            RescheduleLessonRequest request,
            CustomUserDetails actor
    ) {
        Lesson lesson = requireLesson(id);
        enforceLessonManageAccess(lesson, actor);

        if (lesson.getStatus() == LessonStatus.CANCELLED || lesson.getStatus() == LessonStatus.COMPLETED) {
            throw new BusinessRuleException("Completed or cancelled lessons cannot be rescheduled.");
        }

        Enrollment enrollment = lesson.getEnrollment();
        Learner learner = lesson.getLearner();
        validateEnrollmentForScheduling(enrollment, learner);
        Course course = enrollment.getCourse();

        TimeWindow window = resolveAndValidateWindow(request.startTime(), request.endTime(), course);
        SchedulingRules.validateNotInPast(request.lessonDate(), window.startTime());

        Long targetInstructorId = request.instructorId() != null
                ? request.instructorId()
                : lesson.getInstructor().getId();
        Long targetVehicleId = request.vehicleId() != null
                ? request.vehicleId()
                : lesson.getVehicle().getId();

        // Fixed lock order prevents cross-resource deadlocks: Learner -> Instructor -> Vehicle
        Learner lockedLearner = lockLearner(learner.getId());
        Instructor instructor = lockInstructor(targetInstructorId);
        Vehicle vehicle = lockVehicle(targetVehicleId);

        validateScheduleEligibilityAndConflicts(
                lockedLearner,
                course,
                instructor,
                vehicle,
                request.lessonDate(),
                window.startTime(),
                window.endTime(),
                lesson.getId()
        );

        LocalDate oldDate = lesson.getLessonDate();
        LocalTime oldStart = lesson.getStartTime();
        LocalTime oldEnd = lesson.getEndTime();
        Long oldInstructorId = lesson.getInstructor().getId();
        Long oldVehicleId = lesson.getVehicle().getId();

        lesson.setInstructor(instructor);
        lesson.setVehicle(vehicle);
        lesson.setLessonDate(request.lessonDate());
        lesson.setStartTime(window.startTime());
        lesson.setEndTime(window.endTime());
        lesson.setDurationMinutes(window.durationMinutes());
        lesson.setStatus(LessonStatus.RESCHEDULED);
        if (request.pickupRequired() != null) {
            lesson.setPickupRequired(request.pickupRequired());
        }
        if (request.pickupLocation() != null) {
            lesson.setPickupLocation(TextNormalizer.trimToNull(request.pickupLocation()));
        }
        if (request.notes() != null) {
            lesson.setNotes(TextNormalizer.trimToNull(request.notes()));
        }

        Lesson saved = lessonRepository.save(lesson);
        auditLogService.recordAction(
                actor, AuditAction.LESSON_MODIFIED, "LESSON", saved.getId(), saved,
                null, null, null, "Lesson rescheduled"
        );
        fraudAlertService.checkLessonActivity(saved);
        recordHistory(
                saved,
                LessonHistoryEventType.RESCHEDULED,
                oldDate, oldStart, oldEnd, oldInstructorId, oldVehicleId,
                saved.getLessonDate(), saved.getStartTime(), saved.getEndTime(),
                saved.getInstructor().getId(), saved.getVehicle().getId(),
                "Lesson rescheduled",
                actor.getId()
        );
        return lessonMapper.toResponse(saved);
    }

    @Transactional
    public LessonResponse cancelLesson(Long id, CustomUserDetails actor) {
        return cancelLesson(id, null, actor);
    }

    @Transactional
    public LessonResponse cancelLesson(Long id, String reason, CustomUserDetails actor) {
        Lesson lesson = requireLesson(id);
        enforceLessonManageAccess(lesson, actor);

        if (lesson.getStatus() == LessonStatus.CANCELLED) {
            throw new BusinessRuleException("Lesson is already cancelled.");
        }
        if (lesson.getStatus() == LessonStatus.COMPLETED) {
            throw new BusinessRuleException("Completed lessons cannot be cancelled.");
        }

        String normalizedReason = TextNormalizer.trimToNull(reason);
        lesson.setStatus(LessonStatus.CANCELLED);
        lesson.setCancellationReason(normalizedReason);
        lesson.setCancelledAt(Instant.now());
        lesson.setCancelledByUserId(actor.getId());

        Lesson saved = lessonRepository.save(lesson);
        recordHistory(
                saved,
                LessonHistoryEventType.CANCELLED,
                saved.getLessonDate(), saved.getStartTime(), saved.getEndTime(),
                saved.getInstructor().getId(), saved.getVehicle().getId(),
                null, null, null, null, null,
                normalizedReason != null ? normalizedReason : "Lesson cancelled",
                actor.getId()
        );
        return lessonMapper.toResponse(saved);
    }

    private void recordHistory(
            Lesson lesson,
            LessonHistoryEventType eventType,
            LocalDate oldDate,
            LocalTime oldStart,
            LocalTime oldEnd,
            Long oldInstructorId,
            Long oldVehicleId,
            LocalDate newDate,
            LocalTime newStart,
            LocalTime newEnd,
            Long newInstructorId,
            Long newVehicleId,
            String reason,
            Long changedByUserId
    ) {
        LessonStatusHistory history = new LessonStatusHistory();
        history.setLesson(lesson);
        history.setEventType(eventType);
        history.setOldLessonDate(oldDate);
        history.setOldStartTime(oldStart);
        history.setOldEndTime(oldEnd);
        history.setOldInstructorId(oldInstructorId);
        history.setOldVehicleId(oldVehicleId);
        history.setNewLessonDate(newDate);
        history.setNewStartTime(newStart);
        history.setNewEndTime(newEnd);
        history.setNewInstructorId(newInstructorId);
        history.setNewVehicleId(newVehicleId);
        history.setReason(reason);
        history.setChangedByUserId(changedByUserId);
        lessonStatusHistoryRepository.save(history);
    }

    private void validateEnrollmentForScheduling(Enrollment enrollment, Learner learner) {
        if (enrollment.getStatus() == EnrollmentStatus.FROZEN) {
            throw new BusinessRuleException("Course is currently frozen.");
        }
        if (enrollment.getStatus() != EnrollmentStatus.ACTIVE) {
            throw new BusinessRuleException("Lessons can only be scheduled for an ACTIVE enrollment.");
        }
        if (!learner.isActive()) {
            throw new BusinessRuleException("Cannot schedule lessons for an inactive learner.");
        }
        if (!enrollment.getCourse().isActive()) {
            throw new BusinessRuleException("Cannot schedule lessons for an inactive course.");
        }
    }

    private void validateScheduleEligibilityAndConflicts(
            Learner learner,
            Course course,
            Instructor instructor,
            Vehicle vehicle,
            LocalDate lessonDate,
            LocalTime startTime,
            LocalTime endTime,
            Long excludeLessonId
    ) {
        VehicleType requiredVehicleType = SchedulingRules.mapCourseVehicleType(course.getVehicleType());
        InstructorSkill requiredSkill = SchedulingRules.requiredSkillFor(requiredVehicleType);

        if (!instructor.isActive() || instructor.getStatus() != InstructorStatus.ACTIVE) {
            throw new BusinessRuleException("Instructor is inactive and cannot be assigned: " + instructor.getFullName());
        }

        if (!instructor.getSkills().contains(requiredSkill)) {
            throw new BusinessRuleException(
                    "Instructor " + instructor.getFullName() + " does not have required skill: " + requiredSkill
            );
        }

        if (leaveRepository.existsByInstructorIdAndDateAndActiveTrue(instructor.getId(), lessonDate)) {
            throw new BusinessRuleException("Instructor is on leave on " + lessonDate);
        }

        if (!availabilityRepository.coversSlot(
                instructor.getId(),
                lessonDate.getDayOfWeek(),
                startTime,
                endTime
        )) {
            throw new BusinessRuleException(
                    "Requested time slot falls outside instructor's working availability."
            );
        }

        if (!vehicle.isActive() || vehicle.getStatus() != VehicleStatus.AVAILABLE) {
            throw new BusinessRuleException(
                    "Vehicle " + vehicle.getVehicleNumber() + " is not available for booking (status: " + vehicle.getStatus() + ")."
            );
        }

        if (vehicleBreakdownRepository.existsByVehicleIdAndStatus(vehicle.getId(), BreakdownStatus.OPEN)) {
            throw new BusinessRuleException(
                    "Vehicle " + vehicle.getVehicleNumber() + " has an open breakdown and cannot be scheduled."
            );
        }

        if (vehicle.getVehicleType() != requiredVehicleType) {
            throw new BusinessRuleException(
                    "Selected vehicle type " + vehicle.getVehicleType() + " does not match course requirement " + requiredVehicleType
            );
        }

        if (vehicle.hasExpiredDocumentOn(lessonDate)) {
            throw new BusinessRuleException(
                    "Vehicle " + vehicle.getVehicleNumber() + " has an expired compliance document on " + lessonDate
            );
        }

        LocalDateTime lessonStartDt = LocalDateTime.of(lessonDate, startTime);
        LocalDateTime lessonEndDt = LocalDateTime.of(lessonDate, endTime);
        if (maintenanceRepository.existsOverlappingMaintenance(
                vehicle.getId(),
                lessonStartDt,
                lessonEndDt,
                SchedulingRules.BLOCKING_MAINTENANCE_STATUSES
        )) {
            throw new BusinessRuleException(
                    "Vehicle " + vehicle.getVehicleNumber() + " is scheduled for maintenance during this time slot."
            );
        }

        if (lessonRepository.existsInstructorTimeOverlap(
                instructor.getId(),
                lessonDate,
                startTime,
                endTime,
                SchedulingRules.OCCUPYING_LESSON_STATUSES,
                excludeLessonId
        )) {
            throw new SchedulingConflictException("Instructor is already booked for this time slot.");
        }

        if (lessonRepository.existsVehicleTimeOverlap(
                vehicle.getId(),
                lessonDate,
                startTime,
                endTime,
                SchedulingRules.OCCUPYING_LESSON_STATUSES,
                excludeLessonId
        )) {
            throw new SchedulingConflictException("Vehicle is already booked for this time slot.");
        }

        if (lessonRepository.existsLearnerTimeOverlap(
                learner.getId(),
                lessonDate,
                startTime,
                endTime,
                SchedulingRules.OCCUPYING_LESSON_STATUSES,
                excludeLessonId
        )) {
            throw new SchedulingConflictException("Learner already has another lesson booked for this time slot.");
        }
    }

    private TimeWindow resolveAndValidateWindow(LocalTime startTime, LocalTime requestedEndTime, Course course) {
        int courseDuration = course.getLessonDurationMinutes();
        if (courseDuration <= 0) {
            throw new BusinessRuleException("Course lesson duration must be positive.");
        }

        LocalTime endTime = requestedEndTime != null
                ? requestedEndTime
                : startTime.plusMinutes(courseDuration);

        SchedulingRules.validateWithinSchoolHours(startTime, endTime);

        int durationMinutes = (int) Duration.between(startTime, endTime).toMinutes();
        if (durationMinutes != courseDuration) {
            throw new BusinessRuleException(
                    "Lesson duration must match course duration of " + courseDuration + " minutes."
            );
        }
        return new TimeWindow(startTime, endTime, durationMinutes);
    }

    private Learner lockLearner(Long learnerId) {
        return learnerRepository.findByIdForUpdate(learnerId)
                .orElseThrow(() -> new ResourceNotFoundException("Learner not found with id: " + learnerId));
    }

    private Instructor lockInstructor(Long instructorId) {
        return instructorRepository.findByIdForUpdate(instructorId)
                .orElseThrow(() -> new ResourceNotFoundException("Instructor not found with id: " + instructorId));
    }

    private Vehicle lockVehicle(Long vehicleId) {
        return vehicleRepository.findByIdForUpdate(vehicleId)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle not found with id: " + vehicleId));
    }

    private Lesson requireLesson(Long id) {
        return lessonRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Lesson not found with id: " + id));
    }

    private void enforceLessonReadAccess(Lesson lesson, CustomUserDetails actor) {
        if (actor.getRole() == Role.OWNER || actor.getRole() == Role.STAFF) {
            return;
        }
        if (actor.getRole() == Role.INSTRUCTOR) {
            instructorService.enforceInstructorReadAccess(lesson.getInstructor(), actor);
            return;
        }
        if (actor.getRole() == Role.LEARNER) {
            learnerService.enforceLearnerReadAccess(lesson.getLearner(), actor);
            return;
        }
        throw new ForbiddenOperationException("You do not have permission to view this lesson.");
    }

    private void enforceLessonManageAccess(Lesson lesson, CustomUserDetails actor) {
        if (actor.getRole() == Role.OWNER || actor.getRole() == Role.STAFF) {
            return;
        }
        if (actor.getRole() == Role.LEARNER) {
            learnerService.enforceLearnerReadAccess(lesson.getLearner(), actor);
            return;
        }
        throw new ForbiddenOperationException("You do not have permission to modify this lesson.");
    }

    private record TimeWindow(LocalTime startTime, LocalTime endTime, int durationMinutes) {
    }
}
