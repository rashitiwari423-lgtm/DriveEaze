package com.drivingschool.service;

import com.drivingschool.dto.OwnerDashboardResponse;
import com.drivingschool.dto.ReportDtos.TodayLessonItem;
import com.drivingschool.entity.AlertStatus;
import com.drivingschool.entity.EnquiryStatus;
import com.drivingschool.entity.Expense;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.Payment;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.VehicleStatus;
import com.drivingschool.repository.EnquiryRepository;
import com.drivingschool.repository.ExpenseRepository;
import com.drivingschool.repository.FraudAlertRepository;
import com.drivingschool.repository.LearnerRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.PaymentRepository;
import com.drivingschool.repository.VehicleRepository;
import com.drivingschool.security.CustomUserDetails;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Read-only owner dashboard summary and today's operational lesson feed.
 */
@Service
public class DashboardService {

    private final LearnerRepository learnerRepository;
    private final EnquiryRepository enquiryRepository;
    private final LessonRepository lessonRepository;
    private final PaymentRepository paymentRepository;
    private final ExpenseRepository expenseRepository;
    private final VehicleRepository vehicleRepository;
    private final FraudAlertRepository fraudAlertRepository;
    private final LicenceService licenceService;
    private final ReportService reportService;

    public DashboardService(
            LearnerRepository learnerRepository,
            EnquiryRepository enquiryRepository,
            LessonRepository lessonRepository,
            PaymentRepository paymentRepository,
            ExpenseRepository expenseRepository,
            VehicleRepository vehicleRepository,
            FraudAlertRepository fraudAlertRepository,
            LicenceService licenceService,
            ReportService reportService
    ) {
        this.learnerRepository = learnerRepository;
        this.enquiryRepository = enquiryRepository;
        this.lessonRepository = lessonRepository;
        this.paymentRepository = paymentRepository;
        this.expenseRepository = expenseRepository;
        this.vehicleRepository = vehicleRepository;
        this.fraudAlertRepository = fraudAlertRepository;
        this.licenceService = licenceService;
        this.reportService = reportService;
    }

    @Transactional(readOnly = true)
    public OwnerDashboardResponse getOwnerDashboard() {
        LocalDate today = LocalDate.now();
        YearMonth currentMonth = YearMonth.now();
        LocalDate monthStart = currentMonth.atDay(1);
        LocalDate monthEnd = currentMonth.atEndOfMonth();

        long totalLearners = learnerRepository.count();
        long activeLearners = learnerRepository.findAll().stream()
                .filter(l -> l.isActive())
                .count();

        long newEnquiries = enquiryRepository.findAll().stream()
                .filter(e -> e.getStatus() == EnquiryStatus.NEW)
                .count();

        List<Lesson> allLessons = lessonRepository.findAll();
        long todayLessons = allLessons.stream()
                .filter(l -> today.equals(l.getLessonDate()) && l.getStatus() != LessonStatus.CANCELLED)
                .count();
        long completedLessons = allLessons.stream()
                .filter(l -> l.getStatus() == LessonStatus.COMPLETED)
                .count();

        BigDecimal pendingPayments = reportService.calculatePendingPayments();

        BigDecimal monthlyRevenue = paymentRepository.findAll().stream()
                .filter(p -> !p.getPaymentDate().isBefore(monthStart) && !p.getPaymentDate().isAfter(monthEnd))
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal monthlyExpenses = expenseRepository.findByExpenseDateBetweenOrderByExpenseDateDescIdDesc(monthStart, monthEnd)
                .stream()
                .map(Expense::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        long expiringLicences = licenceService.getExpiringLicences(30).size();

        long vehicleAlerts = vehicleRepository.findAll().stream()
                .filter(v -> v.getStatus() == VehicleStatus.BREAKDOWN || v.getStatus() == VehicleStatus.MAINTENANCE)
                .count();

        long fraudAlerts = fraudAlertRepository.findByStatus(AlertStatus.OPEN).size();

        return new OwnerDashboardResponse(
                totalLearners,
                activeLearners,
                newEnquiries,
                todayLessons,
                completedLessons,
                pendingPayments,
                monthlyRevenue,
                monthlyExpenses,
                expiringLicences,
                vehicleAlerts,
                fraudAlerts
        );
    }

    @Transactional(readOnly = true)
    public List<TodayLessonItem> getTodayLessons(CustomUserDetails actor) {
        return lessonRepository.findByLessonDateOrderByStartTimeAsc(LocalDate.now()).stream()
                .filter(l -> actor.getRole() != Role.INSTRUCTOR
                        || (l.getInstructor().getUser() != null
                        && l.getInstructor().getUser().getId().equals(actor.getId())))
                .map(l -> new TodayLessonItem(
                        l.getId(),
                        l.getLearner().getId(),
                        l.getLearner().getFullName(),
                        l.getInstructor().getFullName(),
                        l.getVehicle().getVehicleNumber(),
                        l.getStartTime(),
                        l.getEndTime(),
                        l.getStatus()
                ))
                .toList();
    }
}
