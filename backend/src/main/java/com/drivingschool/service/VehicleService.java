package com.drivingschool.service;

import com.drivingschool.dto.CreateVehicleMaintenanceRequest;
import com.drivingschool.dto.CreateVehicleRequest;
import com.drivingschool.dto.UpdateVehicleRequest;
import com.drivingschool.dto.VehicleAvailabilityResponse;
import com.drivingschool.dto.VehicleMaintenanceResponse;
import com.drivingschool.dto.VehicleResponse;
import com.drivingschool.entity.BreakdownStatus;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.MaintenanceStatus;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.entity.VehicleMaintenance;
import com.drivingschool.entity.VehicleStatus;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.mapper.VehicleMapper;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.VehicleBreakdownRepository;
import com.drivingschool.repository.VehicleMaintenanceRepository;
import com.drivingschool.repository.VehicleRepository;
import com.drivingschool.util.SchedulingRules;
import com.drivingschool.util.TextNormalizer;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service managing training vehicles, status updates, and maintenance availability blocks.
 */
@Service
public class VehicleService {

    private final VehicleRepository vehicleRepository;
    private final VehicleMaintenanceRepository maintenanceRepository;
    private final VehicleBreakdownRepository breakdownRepository;
    private final LessonRepository lessonRepository;
    private final VehicleMapper vehicleMapper;

    public VehicleService(
            VehicleRepository vehicleRepository,
            VehicleMaintenanceRepository maintenanceRepository,
            VehicleBreakdownRepository breakdownRepository,
            LessonRepository lessonRepository,
            VehicleMapper vehicleMapper
    ) {
        this.vehicleRepository = vehicleRepository;
        this.maintenanceRepository = maintenanceRepository;
        this.breakdownRepository = breakdownRepository;
        this.lessonRepository = lessonRepository;
        this.vehicleMapper = vehicleMapper;
    }

    @Transactional
    public VehicleResponse createVehicle(CreateVehicleRequest request) {
        String vehicleNumber = TextNormalizer.normalizeVehicleNumber(request.vehicleNumber());
        if (vehicleRepository.existsByVehicleNumberIgnoreCase(vehicleNumber)) {
            throw new DuplicateRecordException("A vehicle with this registration number already exists.");
        }

        Vehicle vehicle = new Vehicle();
        vehicle.setVehicleNumber(vehicleNumber);
        vehicle.setModel(request.model().trim());
        vehicle.setVehicleType(request.vehicleType());
        vehicle.setFuelType(request.fuelType().trim().toUpperCase());
        vehicle.setStatus(VehicleStatus.AVAILABLE);
        vehicle.setActive(true);

        return vehicleMapper.toResponse(vehicleRepository.save(vehicle));
    }

    @Transactional(readOnly = true)
    public List<VehicleResponse> getAllVehicles() {
        return vehicleRepository.findAllByOrderByIdAsc()
                .stream()
                .map(vehicleMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public VehicleResponse getVehicleById(Long id) {
        return vehicleMapper.toResponse(requireVehicle(id));
    }

    @Transactional
    public VehicleResponse updateVehicle(Long id, UpdateVehicleRequest request) {
        Vehicle vehicle = requireVehicle(id);
        String vehicleNumber = TextNormalizer.normalizeVehicleNumber(request.vehicleNumber());

        if (!vehicle.getVehicleNumber().equalsIgnoreCase(vehicleNumber)
                && vehicleRepository.existsByVehicleNumberIgnoreCase(vehicleNumber)) {
            throw new DuplicateRecordException("A vehicle with this registration number already exists.");
        }

        vehicle.setVehicleNumber(vehicleNumber);
        vehicle.setModel(request.model().trim());
        vehicle.setVehicleType(request.vehicleType());
        vehicle.setFuelType(request.fuelType().trim().toUpperCase());

        return vehicleMapper.toResponse(vehicleRepository.save(vehicle));
    }

    @Transactional
    public VehicleResponse updateVehicleStatus(Long id, VehicleStatus status) {
        Vehicle vehicle = requireVehicle(id);
        VehicleStatus currentStatus = vehicle.getStatus();
        if (currentStatus == status) {
            return vehicleMapper.toResponse(vehicle);
        }

        if (status == VehicleStatus.BOOKED && currentStatus != VehicleStatus.AVAILABLE) {
            throw new BusinessRuleException(
                    "Vehicle must be made AVAILABLE before setting status to BOOKED."
            );
        }

        if (status == VehicleStatus.AVAILABLE
                && currentStatus == VehicleStatus.BREAKDOWN
                && breakdownRepository.existsByVehicleIdAndStatus(id, BreakdownStatus.OPEN)) {
            throw new BusinessRuleException(
                    "Resolve the open breakdown incident before marking this vehicle AVAILABLE."
            );
        }

        vehicle.setStatus(status);
        vehicle.setActive(status != VehicleStatus.INACTIVE);
        return vehicleMapper.toResponse(vehicleRepository.save(vehicle));
    }

    @Transactional
    public VehicleMaintenanceResponse addMaintenance(
            Long vehicleId,
            CreateVehicleMaintenanceRequest request
    ) {
        if (!request.startDateTime().isBefore(request.endDateTime())) {
            throw new BusinessRuleException("Maintenance start time must be before end time.");
        }

        Vehicle vehicle = requireVehicle(vehicleId);
        VehicleMaintenance maintenance = new VehicleMaintenance();
        maintenance.setVehicle(vehicle);
        maintenance.setStartDateTime(request.startDateTime());
        maintenance.setEndDateTime(request.endDateTime());
        maintenance.setReason(TextNormalizer.trimToNull(request.reason()));
        maintenance.setStatus(MaintenanceStatus.SCHEDULED);

        return vehicleMapper.toMaintenanceResponse(maintenanceRepository.save(maintenance));
    }

    @Transactional(readOnly = true)
    public List<VehicleMaintenanceResponse> getMaintenanceRecords(Long vehicleId) {
        requireVehicle(vehicleId);
        return maintenanceRepository.findByVehicleIdOrderByStartDateTimeAsc(vehicleId)
                .stream()
                .map(vehicleMapper::toMaintenanceResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public VehicleAvailabilityResponse getVehicleAvailability(Long vehicleId, LocalDate date) {
        Vehicle vehicle = requireVehicle(vehicleId);
        LocalDate targetDate = date != null ? date : LocalDate.now();
        LocalDateTime dayStart = targetDate.atTime(SchedulingRules.SCHOOL_OPEN_TIME);
        LocalDateTime dayEnd = targetDate.atTime(SchedulingRules.SCHOOL_CLOSE_TIME);

        List<VehicleMaintenanceResponse> maintenances = maintenanceRepository
                .findOverlappingMaintenances(
                        vehicleId,
                        dayStart,
                        dayEnd,
                        SchedulingRules.BLOCKING_MAINTENANCE_STATUSES
                )
                .stream()
                .map(vehicleMapper::toMaintenanceResponse)
                .toList();

        List<Lesson> lessons = lessonRepository.findActiveLessonsForVehicleOnDate(
                vehicleId,
                targetDate,
                SchedulingRules.OCCUPYING_LESSON_STATUSES
        );
        List<VehicleAvailabilityResponse.BookedTimeWindow> bookedWindows = lessons.stream()
                .map(l -> new VehicleAvailabilityResponse.BookedTimeWindow(
                        l.getId(),
                        l.getStartTime(),
                        l.getEndTime()
                ))
                .toList();

        boolean bookable = vehicle.isActive() && vehicle.getStatus() == VehicleStatus.AVAILABLE;

        return new VehicleAvailabilityResponse(
                vehicle.getId(),
                vehicle.getVehicleNumber(),
                vehicle.getVehicleType(),
                vehicle.getStatus(),
                vehicle.isActive(),
                bookable,
                targetDate,
                maintenances,
                bookedWindows
        );
    }

    @Transactional(readOnly = true)
    public Vehicle requireVehicle(Long id) {
        return vehicleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle not found with id: " + id));
    }
}
