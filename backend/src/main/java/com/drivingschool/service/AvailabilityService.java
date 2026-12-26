package com.drivingschool.service;

import com.drivingschool.dto.AvailableSlotResponse;
import com.drivingschool.entity.Course;
import com.drivingschool.entity.Instructor;
import com.drivingschool.entity.InstructorAvailability;
import com.drivingschool.entity.InstructorSkill;
import com.drivingschool.entity.InstructorStatus;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.entity.VehicleMaintenance;
import com.drivingschool.entity.VehicleStatus;
import com.drivingschool.entity.VehicleType;
import com.drivingschool.repository.InstructorAvailabilityRepository;
import com.drivingschool.repository.InstructorLeaveRepository;
import com.drivingschool.repository.InstructorRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.VehicleMaintenanceRepository;
import com.drivingschool.repository.VehicleRepository;
import com.drivingschool.util.SchedulingRules;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Computes conflict-free available instructor and vehicle slot combinations for a date and course.
 */
@Service
public class AvailabilityService {

    private final CourseService courseService;
    private final InstructorRepository instructorRepository;
    private final InstructorAvailabilityRepository availabilityRepository;
    private final InstructorLeaveRepository leaveRepository;
    private final VehicleRepository vehicleRepository;
    private final VehicleMaintenanceRepository maintenanceRepository;
    private final LessonRepository lessonRepository;

    public AvailabilityService(
            CourseService courseService,
            InstructorRepository instructorRepository,
            InstructorAvailabilityRepository availabilityRepository,
            InstructorLeaveRepository leaveRepository,
            VehicleRepository vehicleRepository,
            VehicleMaintenanceRepository maintenanceRepository,
            LessonRepository lessonRepository
    ) {
        this.courseService = courseService;
        this.instructorRepository = instructorRepository;
        this.availabilityRepository = availabilityRepository;
        this.leaveRepository = leaveRepository;
        this.vehicleRepository = vehicleRepository;
        this.maintenanceRepository = maintenanceRepository;
        this.lessonRepository = lessonRepository;
    }

    @Transactional(readOnly = true)
    public List<AvailableSlotResponse> getAvailableSlots(LocalDate date, Long courseId) {
        Course course = courseService.requireActiveCourse(courseId);
        VehicleType requiredVehicleType = SchedulingRules.mapCourseVehicleType(course.getVehicleType());
        InstructorSkill requiredSkill = SchedulingRules.requiredSkillFor(requiredVehicleType);
        int durationMinutes = course.getLessonDurationMinutes();
        DayOfWeek dayOfWeek = date.getDayOfWeek();

        List<Instructor> eligibleInstructors = instructorRepository
                .findActiveQualifiedInstructors(InstructorStatus.ACTIVE, requiredSkill)
                .stream()
                .filter(inst -> !leaveRepository.existsByInstructorIdAndDateAndActiveTrue(inst.getId(), date))
                .toList();

        List<Vehicle> eligibleVehicles = vehicleRepository.findByActiveTrueAndStatusAndVehicleTypeOrderByIdAsc(
                VehicleStatus.AVAILABLE,
                requiredVehicleType
        );

        if (eligibleInstructors.isEmpty() || eligibleVehicles.isEmpty()) {
            return List.of();
        }

        Map<Long, List<InstructorAvailability>> instructorWindows = eligibleInstructors.stream()
                .collect(Collectors.toMap(
                        Instructor::getId,
                        i -> availabilityRepository.findByInstructorIdAndDayOfWeekAndActiveTrueOrderByStartTimeAsc(
                                i.getId(),
                                dayOfWeek
                        )
                ));

        Map<Long, List<Lesson>> instructorLessons = eligibleInstructors.stream()
                .collect(Collectors.toMap(
                        Instructor::getId,
                        i -> lessonRepository.findActiveLessonsForInstructorOnDate(
                                i.getId(),
                                date,
                                SchedulingRules.OCCUPYING_LESSON_STATUSES
                        )
                ));

        Map<Long, List<Lesson>> vehicleLessons = eligibleVehicles.stream()
                .collect(Collectors.toMap(
                        Vehicle::getId,
                        v -> lessonRepository.findActiveLessonsForVehicleOnDate(
                                v.getId(),
                                date,
                                SchedulingRules.OCCUPYING_LESSON_STATUSES
                        )
                ));

        LocalDateTime dayStart = date.atTime(SchedulingRules.SCHOOL_OPEN_TIME);
        LocalDateTime dayEnd = date.atTime(SchedulingRules.SCHOOL_CLOSE_TIME);
        Map<Long, List<VehicleMaintenance>> vehicleMaintenances = eligibleVehicles.stream()
                .collect(Collectors.toMap(
                        Vehicle::getId,
                        v -> maintenanceRepository.findOverlappingMaintenances(
                                v.getId(),
                                dayStart,
                                dayEnd,
                                SchedulingRules.BLOCKING_MAINTENANCE_STATUSES
                        )
                ));

        List<AvailableSlotResponse> availableSlots = new ArrayList<>();
        LocalTime cursor = SchedulingRules.SCHOOL_OPEN_TIME;

        while (!cursor.plusMinutes(durationMinutes).isAfter(SchedulingRules.SCHOOL_CLOSE_TIME)) {
            LocalTime slotStart = cursor;
            LocalTime slotEnd = cursor.plusMinutes(durationMinutes);

            List<Instructor> freeInstructors = eligibleInstructors.stream()
                    .filter(i -> isWithinWindows(instructorWindows.get(i.getId()), slotStart, slotEnd))
                    .filter(i -> !overlapsLessons(instructorLessons.get(i.getId()), slotStart, slotEnd))
                    .toList();

            List<Vehicle> freeVehicles = eligibleVehicles.stream()
                    .filter(v -> !overlapsLessons(vehicleLessons.get(v.getId()), slotStart, slotEnd))
                    .filter(v -> !overlapsMaintenance(
                            vehicleMaintenances.get(v.getId()),
                            date.atTime(slotStart),
                            date.atTime(slotEnd)
                    ))
                    .toList();

            for (Instructor instructor : freeInstructors) {
                for (Vehicle vehicle : freeVehicles) {
                    availableSlots.add(new AvailableSlotResponse(
                            slotStart,
                            slotEnd,
                            instructor.getId(),
                            instructor.getFullName(),
                            vehicle.getId(),
                            vehicle.getVehicleNumber()
                    ));
                }
            }

            cursor = cursor.plusMinutes(SchedulingRules.SLOT_STEP_MINUTES);
        }

        return availableSlots;
    }

    private boolean isWithinWindows(
            List<InstructorAvailability> windows,
            LocalTime slotStart,
            LocalTime slotEnd
    ) {
        return windows.stream()
                .anyMatch(w -> !w.getStartTime().isAfter(slotStart) && !w.getEndTime().isBefore(slotEnd));
    }

    private boolean overlapsLessons(List<Lesson> lessons, LocalTime newStart, LocalTime newEnd) {
        return lessons.stream()
                .anyMatch(l -> l.getStartTime().isBefore(newEnd) && l.getEndTime().isAfter(newStart));
    }

    private boolean overlapsMaintenance(
            List<VehicleMaintenance> maintenances,
            LocalDateTime slotStart,
            LocalDateTime slotEnd
    ) {
        return maintenances.stream()
                .anyMatch(m -> m.getStartDateTime().isBefore(slotEnd) && m.getEndDateTime().isAfter(slotStart));
    }
}
