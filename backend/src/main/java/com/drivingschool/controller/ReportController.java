package com.drivingschool.controller;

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
import com.drivingschool.service.ReportService;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only owner and operational reporting endpoints derived from existing Phase 1-10 tables.
 */
@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/learners")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<LearnerReport> getLearnerReport() {
        return ResponseEntity.ok(reportService.getLearnerReport());
    }

    @GetMapping("/enquiries")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<EnquiryReport> getEnquiryReport() {
        return ResponseEntity.ok(reportService.getEnquiryReport());
    }

    @GetMapping("/lessons")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<LessonReport> getLessonReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate
    ) {
        return ResponseEntity.ok(reportService.getLessonReport(date, startDate, endDate));
    }

    @GetMapping("/payments")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<PaymentReport> getPaymentReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate
    ) {
        return ResponseEntity.ok(reportService.getPaymentReport(startDate, endDate));
    }

    @GetMapping("/revenue/monthly")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<List<MonthlyRevenueItem>> getMonthlyRevenue() {
        return ResponseEntity.ok(reportService.getMonthlyRevenue());
    }

    @GetMapping("/expenses/monthly")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<List<MonthlyExpenseItem>> getMonthlyExpenses() {
        return ResponseEntity.ok(reportService.getMonthlyExpenses());
    }

    @GetMapping("/courses")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<List<CourseReportItem>> getCourseReport() {
        return ResponseEntity.ok(reportService.getCourseReport());
    }

    @GetMapping("/vehicles")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<VehicleReportItem>> getVehicleReport() {
        return ResponseEntity.ok(reportService.getVehicleReport());
    }

    @GetMapping("/licences")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<LicenceReport> getLicenceReport() {
        return ResponseEntity.ok(reportService.getLicenceReport());
    }

    @GetMapping("/fraud")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<FraudReport> getFraudReport() {
        return ResponseEntity.ok(reportService.getFraudReport());
    }

    @GetMapping("/rto/pass-rate")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<RtoPassRateReport> getRtoPassRate() {
        return ResponseEntity.ok(reportService.getFirstAttemptPassRate());
    }
}
