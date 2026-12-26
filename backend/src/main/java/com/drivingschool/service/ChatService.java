package com.drivingschool.service;

import com.drivingschool.dto.ChatResponse;
import com.drivingschool.dto.OwnerDashboardResponse;
import com.drivingschool.dto.ReportDtos.CourseReportItem;
import com.drivingschool.dto.ReportDtos.EnquiryReport;
import com.drivingschool.dto.ReportDtos.FraudReport;
import com.drivingschool.dto.ReportDtos.LearnerReport;
import com.drivingschool.dto.ReportDtos.LicenceReport;
import com.drivingschool.dto.ReportDtos.PaymentReport;
import com.drivingschool.dto.ReportDtos.RtoPassRateReport;
import com.drivingschool.dto.ReportDtos.TodayLessonItem;
import com.drivingschool.dto.ReportDtos.VehicleReportItem;
import com.drivingschool.entity.Role;
import com.drivingschool.exception.ForbiddenOperationException;
import com.drivingschool.security.CustomUserDetails;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Simple keyword-based data assistant reusing Phase 10 DashboardService and ReportService.
 */
@Service
public class ChatService {

    private static final String UNSUPPORTED_MESSAGE =
            "I can currently help with revenue, expenses, learners, enquiries, payments, courses, licences, RTO tests, vehicles and fraud alerts.";

    private final DashboardService dashboardService;
    private final ReportService reportService;

    public ChatService(DashboardService dashboardService, ReportService reportService) {
        this.dashboardService = dashboardService;
        this.reportService = reportService;
    }

    @Transactional(readOnly = true)
    public ChatResponse answerQuestion(String rawMessage, CustomUserDetails actor) {
        String q = rawMessage.trim().toLowerCase(Locale.ROOT);

        if (actor.getRole() == Role.INSTRUCTOR) {
            if (containsAny(q, "lesson", "schedule", "today")) {
                List<TodayLessonItem> today = dashboardService.getTodayLessons(actor);
                return new ChatResponse("You have " + today.size() + " lesson(s) scheduled for today.");
            }
            throw new ForbiddenOperationException("Instructors can only ask about their own scheduled lessons.");
        }

        if (containsAny(q, "fraud", "suspicious", "alert")) {
            return new ChatResponse(formatFraudAnswer());
        }

        if (containsAny(q, "course")) {
            requireOwnerForRevenueQuestion(q, actor);
            return new ChatResponse(formatCourseAnswer(q));
        }

        if (containsAny(q, "expense", "spend", "spent", "cost")) {
            return new ChatResponse(formatExpenseAnswer());
        }

        if (containsAny(q, "pending", "owe", "owes", "balance", "payment")) {
            requireOwner(actor, "Payment balance summaries are restricted to the Owner role.");
            return new ChatResponse(formatPaymentAnswer());
        }

        if (containsAny(q, "earn", "revenue", "income", "money")) {
            requireOwner(actor, "Revenue summaries are restricted to the Owner role.");
            return new ChatResponse(formatRevenueAnswer(q));
        }

        if (containsAny(q, "licence", "license", "expir")) {
            return new ChatResponse(formatLicenceAnswer());
        }

        if (containsAny(q, "rto", "first attempt", "pass rate", "passing", "upcoming")) {
            return new ChatResponse(formatRtoAnswer(q));
        }

        if (containsAny(q, "vehicle", "breakdown", "broke down")) {
            return new ChatResponse(formatVehicleAnswer());
        }

        if (containsAny(q, "enquir", "became learner", "conversion")) {
            return new ChatResponse(formatEnquiryAnswer());
        }

        if (containsAny(q, "lesson", "schedule")) {
            List<TodayLessonItem> today = dashboardService.getTodayLessons(actor);
            return new ChatResponse("There are " + today.size() + " lesson(s) scheduled for today.");
        }

        if (containsAny(q, "learner", "student")) {
            return new ChatResponse(formatLearnerAnswer());
        }

        return new ChatResponse(UNSUPPORTED_MESSAGE);
    }

    private String formatRevenueAnswer(String q) {
        if (!containsAny(q, "month", "total", "today", "week")) {
            return "Please specify a period such as this month, this week, or today.";
        }
        OwnerDashboardResponse dashboard = dashboardService.getOwnerDashboard();
        return "This month's revenue is ₹" + formatInr(dashboard.monthlyRevenue()) + ".";
    }

    private String formatExpenseAnswer() {
        OwnerDashboardResponse dashboard = dashboardService.getOwnerDashboard();
        if (dashboard.monthlyExpenses().compareTo(BigDecimal.ZERO) == 0) {
            return "No expenses have been recorded this month.";
        }
        return "This month's expenses total ₹" + formatInr(dashboard.monthlyExpenses()) + ".";
    }

    private String formatPaymentAnswer() {
        PaymentReport report = reportService.getPaymentReport(null, null);
        return "Pending payments total ₹" + formatInr(report.pendingAmount())
                + " (₹" + formatInr(report.paidAmount())
                + " collected across " + report.numberOfPayments() + " payment(s)).";
    }

    private String formatLearnerAnswer() {
        LearnerReport report = reportService.getLearnerReport();
        return "There are " + report.totalLearners() + " learners in the system, of which "
                + report.activeLearners() + " are active ("
                + report.completedLearners() + " completed).";
    }

    private String formatEnquiryAnswer() {
        EnquiryReport report = reportService.getEnquiryReport();
        if (report.totalEnquiries() == 0) {
            return "There are no enquiries recorded yet.";
        }
        return "There are " + report.totalEnquiries() + " total enquiries ("
                + report.newEnquiries() + " new, "
                + report.enrolledEnquiries() + " enrolled, "
                + report.conversionRate() + "% conversion rate).";
    }

    private String formatCourseAnswer(String q) {
        List<CourseReportItem> courses = reportService.getCourseReport();
        if (courses.isEmpty()) {
            return "No courses are configured in the system.";
        }
        for (CourseReportItem c : courses) {
            if (q.contains(c.courseName().toLowerCase(Locale.ROOT))) {
                return c.courseName() + " has " + c.totalEnrollments()
                        + " total enrollment(s) (" + c.activeEnrollments() + " active) and ₹"
                        + formatInr(c.revenue()) + " in revenue.";
            }
        }
        CourseReportItem top = courses.stream()
                .max(Comparator.comparing(CourseReportItem::revenue))
                .orElse(courses.get(0));
        if (top.revenue().compareTo(BigDecimal.ZERO) == 0) {
            return "No course revenue has been recorded yet.";
        }
        return top.courseName() + " generated the most revenue at ₹" + formatInr(top.revenue())
                + " (" + top.totalEnrollments() + " enrollment(s)).";
    }

    private String formatLicenceAnswer() {
        LicenceReport report = reportService.getLicenceReport();
        if (report.expiringLicences() == 0 && report.expiredLicences() == 0 && report.activeLicences() == 0) {
            return "There are no licence expiry records for this period.";
        }
        return "There are " + report.expiringLicences() + " expiring licence(s), "
                + report.activeLicences() + " active, and "
                + report.expiredLicences() + " expired.";
    }

    private String formatRtoAnswer(String q) {
        if (containsAny(q, "first", "pass")) {
            RtoPassRateReport rate = reportService.getFirstAttemptPassRate();
            if (rate.firstAttemptTotal() == 0) {
                return "There are no completed first-attempt RTO tests recorded yet.";
            }
            return rate.firstAttemptPassed() + " out of " + rate.firstAttemptTotal()
                    + " learners passed on their first attempt (" + rate.passRate() + "% pass rate).";
        }
        LicenceReport report = reportService.getLicenceReport();
        return "There are " + report.upcomingRtoTests() + " upcoming RTO test(s) ("
                + report.passedTests() + " passed, " + report.failedTests() + " failed).";
    }

    private String formatVehicleAnswer() {
        List<VehicleReportItem> vehicles = reportService.getVehicleReport();
        if (vehicles.isEmpty()) {
            return "No vehicles are registered in the system.";
        }
        long totalBreakdowns = vehicles.stream().mapToLong(VehicleReportItem::breakdownCount).sum();
        if (totalBreakdowns == 0) {
            return "There are no vehicle breakdown records.";
        }
        VehicleReportItem top = vehicles.stream()
                .max(Comparator.comparingLong(VehicleReportItem::breakdownCount))
                .orElse(vehicles.get(0));
        return "Vehicle " + top.vehicleNumber() + " has the most breakdowns ("
                + top.breakdownCount() + "), with " + totalBreakdowns + " total breakdown(s) recorded.";
    }

    private String formatFraudAnswer() {
        FraudReport report = reportService.getFraudReport();
        return "There are " + report.openAlerts() + " open suspicious-activity alerts ("
                + report.highSeverityAlerts() + " high severity).";
    }

    private void requireOwner(CustomUserDetails actor, String message) {
        if (actor.getRole() != Role.OWNER) {
            throw new ForbiddenOperationException(message);
        }
    }

    private void requireOwnerForRevenueQuestion(String q, CustomUserDetails actor) {
        if (containsAny(q, "earn", "revenue", "most", "money") && actor.getRole() != Role.OWNER) {
            throw new ForbiddenOperationException("Course revenue details are restricted to the Owner role.");
        }
    }

    private boolean containsAny(String text, String... keywords) {
        for (String kw : keywords) {
            if (text.matches(".*\\b" + java.util.regex.Pattern.quote(kw) + ".*")) {
                return true;
            }
        }
        return false;
    }

    private String formatInr(BigDecimal value) {
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.of("en", "IN"));
        nf.setMaximumFractionDigits(2);
        return nf.format(value != null ? value : BigDecimal.ZERO);
    }
}
