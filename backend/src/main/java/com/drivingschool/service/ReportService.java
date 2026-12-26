package com.drivingschool.service;

import com.drivingschool.dto.ExpenseRequest;
import com.drivingschool.dto.ExpenseResponse;
import com.drivingschool.dto.ReportDtos.CourseReportItem;
import com.drivingschool.dto.ReportDtos.EnquiryReport;
import com.drivingschool.dto.ReportDtos.FraudReport;
import com.drivingschool.dto.ReportDtos.LearnerReport;
import com.drivingschool.dto.ReportDtos.LessonReport;
import com.drivingschool.dto.ReportDtos.LicenceReport;
import com.drivingschool.dto.ReportDtos.MonthlyExpenseItem;
import com.drivingschool.dto.ReportDtos.MonthlyRevenueItem;
import com.drivingschool.dto.ReportDtos.PaymentReport;
import com.drivingschool.dto.ReportDtos.RtoPassRateReport;
import com.drivingschool.dto.ReportDtos.VehicleReportItem;
import com.drivingschool.entity.AlertSeverity;
import com.drivingschool.entity.AlertStatus;
import com.drivingschool.entity.Course;
import com.drivingschool.entity.Enquiry;
import com.drivingschool.entity.EnquiryStatus;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.EnrollmentStatus;
import com.drivingschool.entity.Expense;
import com.drivingschool.entity.FraudAlert;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.LearnerLicence;
import com.drivingschool.entity.Lesson;
import com.drivingschool.entity.LessonStatus;
import com.drivingschool.entity.LicenceStatus;
import com.drivingschool.entity.Payment;
import com.drivingschool.entity.RtoTest;
import com.drivingschool.entity.RtoTestResult;
import com.drivingschool.entity.RtoTestStatus;
import com.drivingschool.entity.Vehicle;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.EnquiryRepository;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.ExpenseRepository;
import com.drivingschool.repository.FraudAlertRepository;
import com.drivingschool.repository.LearnerLicenceRepository;
import com.drivingschool.repository.LearnerRepository;
import com.drivingschool.repository.LessonRepository;
import com.drivingschool.repository.PaymentRepository;
import com.drivingschool.repository.RtoTestRepository;
import com.drivingschool.repository.VehicleBreakdownRepository;
import com.drivingschool.repository.VehicleMaintenanceRepository;
import com.drivingschool.repository.VehicleRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Aggregated operational/financial reports and simple expense management.
 */
@Service
public class ReportService {

    private final LearnerRepository learnerRepository;
    private final EnquiryRepository enquiryRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final CourseRepository courseRepository;
    private final LessonRepository lessonRepository;
    private final PaymentRepository paymentRepository;
    private final ExpenseRepository expenseRepository;
    private final VehicleRepository vehicleRepository;
    private final VehicleBreakdownRepository breakdownRepository;
    private final VehicleMaintenanceRepository maintenanceRepository;
    private final LearnerLicenceRepository licenceRepository;
    private final LicenceStatusService licenceStatusService;
    private final RtoTestRepository rtoTestRepository;
    private final RtoTestService rtoTestService;
    private final FraudAlertRepository fraudAlertRepository;

    public ReportService(
            LearnerRepository learnerRepository,
            EnquiryRepository enquiryRepository,
            EnrollmentRepository enrollmentRepository,
            CourseRepository courseRepository,
            LessonRepository lessonRepository,
            PaymentRepository paymentRepository,
            ExpenseRepository expenseRepository,
            VehicleRepository vehicleRepository,
            VehicleBreakdownRepository breakdownRepository,
            VehicleMaintenanceRepository maintenanceRepository,
            LearnerLicenceRepository licenceRepository,
            LicenceStatusService licenceStatusService,
            RtoTestRepository rtoTestRepository,
            RtoTestService rtoTestService,
            FraudAlertRepository fraudAlertRepository
    ) {
        this.learnerRepository = learnerRepository;
        this.enquiryRepository = enquiryRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.courseRepository = courseRepository;
        this.lessonRepository = lessonRepository;
        this.paymentRepository = paymentRepository;
        this.expenseRepository = expenseRepository;
        this.vehicleRepository = vehicleRepository;
        this.breakdownRepository = breakdownRepository;
        this.maintenanceRepository = maintenanceRepository;
        this.licenceRepository = licenceRepository;
        this.licenceStatusService = licenceStatusService;
        this.rtoTestRepository = rtoTestRepository;
        this.rtoTestService = rtoTestService;
        this.fraudAlertRepository = fraudAlertRepository;
    }

    @Transactional(readOnly = true)
    public LearnerReport getLearnerReport() {
        List<Learner> learners = learnerRepository.findAll();
        Set<Long> completedLearnerIds = enrollmentRepository.findAll().stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.COMPLETED)
                .map(e -> e.getLearner().getId())
                .collect(Collectors.toSet());

        long active = learners.stream().filter(Learner::isActive).count();
        long inactive = learners.size() - active;
        return new LearnerReport(learners.size(), active, completedLearnerIds.size(), inactive);
    }

    @Transactional(readOnly = true)
    public EnquiryReport getEnquiryReport() {
        List<Enquiry> enquiries = enquiryRepository.findAll();
        long total = enquiries.size();
        long newCount = countEnquiry(enquiries, EnquiryStatus.NEW);
        long contacted = countEnquiry(enquiries, EnquiryStatus.CONTACTED);
        long trial = countEnquiry(enquiries, EnquiryStatus.TRIAL_SCHEDULED)
                + countEnquiry(enquiries, EnquiryStatus.TRIAL_COMPLETED);
        long enrolled = countEnquiry(enquiries, EnquiryStatus.ENROLLED);
        long lost = countEnquiry(enquiries, EnquiryStatus.LOST);
        double conversionRate = total == 0 ? 0.0 : roundTwo((enrolled * 100.0) / total);

        return new EnquiryReport(total, newCount, contacted, trial, enrolled, lost, conversionRate);
    }

    @Transactional(readOnly = true)
    public LessonReport getLessonReport(LocalDate date, LocalDate startDate, LocalDate endDate) {
        validateDateRange(startDate, endDate);
        List<Lesson> lessons = lessonRepository.findAll().stream()
                .filter(l -> date == null || date.equals(l.getLessonDate()))
                .filter(l -> startDate == null || !l.getLessonDate().isBefore(startDate))
                .filter(l -> endDate == null || !l.getLessonDate().isAfter(endDate))
                .toList();

        long scheduled = lessons.stream()
                .filter(l -> l.getStatus() == LessonStatus.SCHEDULED || l.getStatus() == LessonStatus.RESCHEDULED)
                .count();
        long completed = lessons.stream()
                .filter(l -> l.getStatus() == LessonStatus.COMPLETED)
                .count();
        long cancelled = lessons.stream()
                .filter(l -> l.getStatus() == LessonStatus.CANCELLED)
                .count();

        return new LessonReport(lessons.size(), scheduled, completed, cancelled, completed);
    }

    @Transactional(readOnly = true)
    public PaymentReport getPaymentReport(LocalDate startDate, LocalDate endDate) {
        validateDateRange(startDate, endDate);
        List<Payment> filtered = paymentRepository.findAll().stream()
                .filter(p -> startDate == null || !p.getPaymentDate().isBefore(startDate))
                .filter(p -> endDate == null || !p.getPaymentDate().isAfter(endDate))
                .toList();

        BigDecimal paid = filtered.stream()
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal pending = calculatePendingPayments();

        return new PaymentReport(paid, paid, pending, filtered.size());
    }

    @Transactional(readOnly = true)
    public List<MonthlyRevenueItem> getMonthlyRevenue() {
        List<Payment> payments = paymentRepository.findAll();
        List<MonthlyRevenueItem> result = new ArrayList<>();
        YearMonth now = YearMonth.now();

        for (int i = 5; i >= 0; i--) {
            YearMonth ym = now.minusMonths(i);
            BigDecimal sum = payments.stream()
                    .filter(p -> YearMonth.from(p.getPaymentDate()).equals(ym))
                    .map(Payment::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(2, RoundingMode.HALF_UP);
            result.add(new MonthlyRevenueItem(ym.getMonth().getDisplayName(TextStyle.FULL, Locale.ENGLISH), sum));
        }
        return result;
    }

    @Transactional
    public ExpenseResponse createExpense(ExpenseRequest request) {
        Expense expense = new Expense();
        expense.setCategory(request.category());
        expense.setAmount(request.amount().setScale(2, RoundingMode.HALF_UP));
        expense.setDescription(request.description().trim());
        expense.setExpenseDate(request.expenseDate() != null ? request.expenseDate() : LocalDate.now());
        return toExpenseResponse(expenseRepository.save(expense));
    }

    @Transactional(readOnly = true)
    public List<ExpenseResponse> getExpenses() {
        return expenseRepository.findAllByOrderByExpenseDateDescIdDesc()
                .stream()
                .map(this::toExpenseResponse)
                .toList();
    }

    @Transactional
    public void deleteExpense(Long id) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Expense not found with id: " + id));
        expenseRepository.delete(expense);
    }

    @Transactional(readOnly = true)
    public List<MonthlyExpenseItem> getMonthlyExpenses() {
        List<Expense> expenses = expenseRepository.findAll();
        List<MonthlyExpenseItem> result = new ArrayList<>();
        YearMonth now = YearMonth.now();

        for (int i = 5; i >= 0; i--) {
            YearMonth ym = now.minusMonths(i);
            BigDecimal sum = expenses.stream()
                    .filter(e -> YearMonth.from(e.getExpenseDate()).equals(ym))
                    .map(Expense::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(2, RoundingMode.HALF_UP);
            result.add(new MonthlyExpenseItem(ym.getMonth().getDisplayName(TextStyle.FULL, Locale.ENGLISH), sum));
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<CourseReportItem> getCourseReport() {
        List<Course> courses = courseRepository.findAll();
        List<Enrollment> enrollments = enrollmentRepository.findAll();
        List<Payment> payments = paymentRepository.findAll();

        return courses.stream().map(course -> {
            List<Enrollment> courseEnrollments = enrollments.stream()
                    .filter(e -> e.getCourse().getId().equals(course.getId()))
                    .toList();
            long active = courseEnrollments.stream().filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE).count();
            long completed = courseEnrollments.stream().filter(e -> e.getStatus() == EnrollmentStatus.COMPLETED).count();
            BigDecimal revenue = payments.stream()
                    .filter(p -> p.getEnrollment().getCourse().getId().equals(course.getId()))
                    .map(Payment::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(2, RoundingMode.HALF_UP);
            return new CourseReportItem(
                    course.getId(), course.getName(), courseEnrollments.size(), active, completed, revenue
            );
        }).toList();
    }

    @Transactional(readOnly = true)
    public List<VehicleReportItem> getVehicleReport() {
        return vehicleRepository.findAll().stream().map((Vehicle v) -> new VehicleReportItem(
                v.getId(),
                v.getVehicleNumber(),
                v.getVehicleType(),
                v.getStatus(),
                lessonRepository.findByVehicleIdOrderByLessonDateAscStartTimeAsc(v.getId()).size(),
                breakdownRepository.findByVehicleIdOrderByReportedAtDesc(v.getId()).size(),
                maintenanceRepository.findByVehicleIdOrderByStartDateTimeAsc(v.getId()).size()
        )).toList();
    }

    @Transactional(readOnly = true)
    public LicenceReport getLicenceReport() {
        LocalDate today = LocalDate.now();
        List<LearnerLicence> licences = licenceRepository.findAll();
        long active = 0;
        long expiring = 0;
        long expired = 0;
        for (LearnerLicence l : licences) {
            LicenceStatus status = licenceStatusService.computeStatus(l, today);
            if (status == LicenceStatus.ACTIVE) {
                active++;
            } else if (status == LicenceStatus.EXPIRING) {
                expiring++;
            } else if (status == LicenceStatus.EXPIRED) {
                expired++;
            }
        }
        return new LicenceReport(
                active,
                expiring,
                expired,
                rtoTestService.getUpcomingTests().size(),
                rtoTestService.getPassedTests().size(),
                rtoTestService.getFailedTests().size()
        );
    }

    @Transactional(readOnly = true)
    public FraudReport getFraudReport() {
        List<FraudAlert> alerts = fraudAlertRepository.findAll();
        return new FraudReport(
                alerts.stream().filter(a -> a.getStatus() == AlertStatus.OPEN).count(),
                alerts.stream().filter(a -> a.getStatus() == AlertStatus.REVIEWED).count(),
                alerts.stream().filter(a -> a.getStatus() == AlertStatus.RESOLVED).count(),
                alerts.stream().filter(a -> a.getStatus() == AlertStatus.DISMISSED).count(),
                alerts.stream().filter(a -> a.getSeverity() == AlertSeverity.HIGH).count()
        );
    }

    @Transactional(readOnly = true)
    public RtoPassRateReport getFirstAttemptPassRate() {
        List<RtoTest> firstAttempts = rtoTestRepository.findAll().stream()
                .filter(t -> t.getAttemptNumber() == 1)
                .filter(t -> t.getStatus() == RtoTestStatus.COMPLETED)
                .filter(t -> t.getResult() == RtoTestResult.PASSED || t.getResult() == RtoTestResult.FAILED)
                .toList();

        long total = firstAttempts.size();
        long passed = firstAttempts.stream().filter(t -> t.getResult() == RtoTestResult.PASSED).count();
        long failed = total - passed;
        double rate = total == 0 ? 0.0 : roundTwo((passed * 100.0) / total);

        return new RtoPassRateReport(total, passed, failed, rate);
    }

    public BigDecimal calculatePendingPayments() {
        Map<Long, BigDecimal> paidByEnrollment = paymentRepository.findAll().stream()
                .collect(Collectors.groupingBy(
                        p -> p.getEnrollment().getId(),
                        Collectors.reducing(BigDecimal.ZERO, Payment::getAmount, BigDecimal::add)
                ));

        return enrollmentRepository.findAll().stream()
                .filter(e -> e.getStatus() != EnrollmentStatus.CANCELLED)
                .map(e -> e.getAgreedFee().subtract(paidByEnrollment.getOrDefault(e.getId(), BigDecimal.ZERO))
                        .max(BigDecimal.ZERO))
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }

    private long countEnquiry(List<Enquiry> enquiries, EnquiryStatus status) {
        return enquiries.stream().filter(e -> e.getStatus() == status).count();
    }

    private void validateDateRange(LocalDate startDate, LocalDate endDate) {
        if (startDate != null && endDate != null && endDate.isBefore(startDate)) {
            throw new BusinessRuleException("endDate cannot be earlier than startDate.");
        }
    }

    private double roundTwo(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }

    private ExpenseResponse toExpenseResponse(Expense e) {
        return new ExpenseResponse(
                e.getId(),
                e.getCategory(),
                e.getAmount(),
                e.getDescription(),
                e.getExpenseDate(),
                e.getCreatedAt()
        );
    }
}
