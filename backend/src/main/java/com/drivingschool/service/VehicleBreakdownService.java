package com.drivingschool.service;

import com.drivingschool.dto.AffectedLessonResponse;
import com.drivingschool.dto.BreakdownReportResponse;
import com.drivingschool.dto.BreakdownResponse;
import com.drivingschool.dto.ReportBreakdownRequest;
import com.drivingschool.entity.AuditAction;
import com.drivingschool.entity.BreakdownAffectedLesson;
import com.drivingschool.entity.BreakdownRecoveryStatus;
import com.drivingschool.entity.BreakdownStatus;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.entity.VehicleBreakdown;
import com.drivingschool.entity.VehicleStatus;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ForbiddenOperationException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.BreakdownMapper;
import com.drivingschool.repository.BreakdownAffectedLessonRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.repository.VehicleBreakdownRepository;
import com.drivingschool.repository.VehicleMaintenanceRepository;
import com.drivingschool.repository.VehicleRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.util.SchedulingRules;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing vehicle breakdown reporting, affected lesson discovery, and breakdown resolution.
 */
@Service
public class VehicleBreakdownService {

    private final VehicleRepository vehicleRepository;
    private final VehicleBreakdownRepository breakdownRepository;
    private final BreakdownAffectedLessonRepository affectedLessonRepository;
    private final VehicleMaintenanceRepository maintenanceRepository;
    private final LessonRepository lessonRepository;
    private final UserRepository userRepository;
    private final NumberSequenceService numberSequenceService;
    private final AuditLogService auditLogService;
    private final BreakdownMapper breakdownMapper;
    private final Clock schoolClock;

    public VehicleBreakdownService(
            VehicleRepository vehicleRepository,
            VehicleBreakdownRepository breakdownRepository,
            BreakdownAffectedLessonRepository affectedLessonRepository,
            VehicleMaintenanceRepository maintenanceRepository,
            LessonRepository lessonRepository,
            UserRepository userRepository,
            NumberSequenceService numberSequenceService,
            AuditLogService auditLogService,
            BreakdownMapper breakdownMapper,
            Clock schoolClock
    ) {
        this.vehicleRepository = vehicleRepository;
        this.breakdownRepository = breakdownRepository;
        this.affectedLessonRepository = affectedLessonRepository;
        this.maintenanceRepository = maintenanceRepository;
        this.lessonRepository = lessonRepository;
        this.userRepository = userRepository;
        this.numberSequenceService = numberSequenceService;
        this.auditLogService = auditLogService;
        this.breakdownMapper = breakdownMapper;
        this.schoolClock = schoolClock;
    }

    @Transactional
    public BreakdownReportResponse reportBreakdown(
            Long vehicleId,
            ReportBreakdownRequest request,
            CustomUserDetails actor
    ) {
        LocalDate today = LocalDate.now(schoolClock);
        LocalTime nowTime = LocalTime.now(schoolClock);

        if (actor.getRole() == Role.INSTRUCTOR) {
            boolean assignedToUpcomingLesson = lessonRepository.existsUpcomingLessonForVehicleAndInstructorUser(
                    vehicleId,
                    actor.getId(),
                    today,
                    nowTime,
                    SchedulingRules.OCCUPYING_LESSON_STATUSES
            );
            if (!assignedToUpcomingLesson) {
                throw new ForbiddenOperationException(
                        "Instructors can only report breakdowns for a vehicle assigned to their upcoming lesson."
                );
            }
        }

        Vehicle vehicle = vehicleRepository.findByIdForUpdate(vehicleId)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle not found with id: " + vehicleId));

        if (!vehicle.isActive() || vehicle.getStatus() == VehicleStatus.INACTIVE) {
            throw new BusinessRuleException("Cannot report breakdown for an inactive vehicle.");
        }

        if (breakdownRepository.existsByVehicleIdAndStatus(vehicleId, BreakdownStatus.OPEN)
                || vehicle.getStatus() == VehicleStatus.BREAKDOWN) {
            throw new DuplicateRecordException("Vehicle already has an unresolved breakdown.");
        }

        User reporter = userRepository.findById(actor.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Reporting user not found."));

        VehicleBreakdown breakdown = new VehicleBreakdown();
        breakdown.setBreakdownNumber(numberSequenceService.nextNumber(NumberSequenceService.PREFIX_BREAKDOWN));
        breakdown.setVehicle(vehicle);
        breakdown.setReportedBy(reporter);
        breakdown.setReportedAt(Instant.now(schoolClock));
        breakdown.setReason(request.reason().trim());
        breakdown.setSeverity(request.severity());
        breakdown.setStatus(BreakdownStatus.OPEN);
        breakdown.setPreviousVehicleStatus(vehicle.getStatus());

        VehicleBreakdown savedBreakdown = breakdownRepository.save(breakdown);

        vehicle.setStatus(VehicleStatus.BREAKDOWN);
        vehicleRepository.save(vehicle);

        List<Lesson> upcomingLessons = lessonRepository.findUpcomingAffectedLessonsForVehicle(
                vehicleId,
                today,
                nowTime,
                SchedulingRules.OCCUPYING_LESSON_STATUSES
        );
        for (Lesson lesson : upcomingLessons) {
            if (!affectedLessonRepository.existsByBreakdownIdAndLessonId(savedBreakdown.getId(), lesson.getId())) {
                BreakdownAffectedLesson snapshot = new BreakdownAffectedLesson();
                snapshot.setBreakdown(savedBreakdown);
                snapshot.setLesson(lesson);
                snapshot.setRecoveryStatus(BreakdownRecoveryStatus.PENDING);
                boolean inProgressByClock = lesson.getLessonDate().equals(today)
                        && !lesson.getStartTime().isAfter(nowTime)
                        && lesson.getEndTime().isAfter(nowTime);
                snapshot.setInterruptedByClock(inProgressByClock);
                affectedLessonRepository.save(snapshot);
            }
        }
        List<AffectedLessonResponse> affectedLessons = upcomingLessons.stream()
                .map(breakdownMapper::toAffectedLessonResponse)
                .toList();

        auditLogService.recordAction(
                actor,
                AuditAction.VEHICLE_BREAKDOWN_REPORTED,
                "VEHICLE_BREAKDOWN",
                savedBreakdown.getId(),
                null,
                vehicle,
                null,
                savedBreakdown.getReason(),
                "Severity=" + savedBreakdown.getSeverity() + ", affectedLessons=" + affectedLessons.size()
        );

        return new BreakdownReportResponse(
                breakdownMapper.toBreakdownResponse(savedBreakdown),
                vehicle.getStatus(),
                affectedLessons.size(),
                affectedLessons
        );
    }

    @Transactional(readOnly = true)
    public List<AffectedLessonResponse> getAffectedLessons(Long vehicleId) {
        if (!vehicleRepository.existsById(vehicleId)) {
            throw new ResourceNotFoundException("Vehicle not found with id: " + vehicleId);
        }
        return findUpcomingAffectedLessons(vehicleId, LocalDate.now(schoolClock), LocalTime.now(schoolClock));
    }

    @Transactional(readOnly = true)
    public List<BreakdownResponse> getBreakdownsForVehicle(Long vehicleId) {
        if (!vehicleRepository.existsById(vehicleId)) {
            throw new ResourceNotFoundException("Vehicle not found with id: " + vehicleId);
        }
        return breakdownRepository.findByVehicleIdOrderByReportedAtDesc(vehicleId)
                .stream()
                .map(breakdownMapper::toBreakdownResponse)
                .toList();
    }

    @Transactional
    public BreakdownResponse resolveBreakdown(
            Long vehicleId,
            Long breakdownId,
            CustomUserDetails actor
    ) {
        Vehicle vehicle = vehicleRepository.findByIdForUpdate(vehicleId)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle not found with id: " + vehicleId));

        VehicleBreakdown breakdown = breakdownRepository.findByIdAndVehicleId(breakdownId, vehicleId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Breakdown record not found for vehicle " + vehicleId + " and id " + breakdownId
                ));

        if (breakdown.getStatus() == BreakdownStatus.RESOLVED) {
            throw new BusinessRuleException("This breakdown incident is already resolved.");
        }

        User resolver = userRepository.findById(actor.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Resolving user not found."));

        breakdown.setStatus(BreakdownStatus.RESOLVED);
        breakdown.setResolvedAt(Instant.now(schoolClock));
        breakdown.setResolvedBy(resolver);
        VehicleBreakdown savedBreakdown = breakdownRepository.save(breakdown);

        // Restore AVAILABLE only if no other active unavailability condition exists
        LocalDate today = LocalDate.now(schoolClock);
        LocalDateTime now = LocalDateTime.now(schoolClock);
        boolean hasMaintenanceNow = maintenanceRepository.existsOverlappingMaintenance(
                vehicleId,
                now,
                now.plusMinutes(1),
                SchedulingRules.BLOCKING_MAINTENANCE_STATUSES
        );

        if (!vehicle.isActive() || vehicle.hasExpiredDocumentOn(today)) {
            vehicle.setStatus(VehicleStatus.INACTIVE);
        } else if (breakdownRepository.existsByVehicleIdAndStatus(vehicleId, BreakdownStatus.OPEN)) {
            vehicle.setStatus(VehicleStatus.BREAKDOWN);
        } else if (hasMaintenanceNow) {
            vehicle.setStatus(VehicleStatus.MAINTENANCE);
        } else {
            vehicle.setStatus(VehicleStatus.AVAILABLE);
        }
        vehicleRepository.save(vehicle);

        auditLogService.recordAction(
                actor,
                AuditAction.VEHICLE_BREAKDOWN_RESOLVED,
                "VEHICLE_BREAKDOWN",
                savedBreakdown.getId(),
                null,
                vehicle,
                null,
                savedBreakdown.getReason(),
                "Vehicle status after resolution=" + vehicle.getStatus()
        );

        return breakdownMapper.toBreakdownResponse(savedBreakdown);
    }

    private List<AffectedLessonResponse> findUpcomingAffectedLessons(
            Long vehicleId,
            LocalDate today,
            LocalTime nowTime
    ) {
        List<Lesson> lessons = lessonRepository.findUpcomingAffectedLessonsForVehicle(
                vehicleId,
                today,
                nowTime,
                SchedulingRules.OCCUPYING_LESSON_STATUSES
        );
        return lessons.stream()
                .map(breakdownMapper::toAffectedLessonResponse)
                .toList();
    }
}
