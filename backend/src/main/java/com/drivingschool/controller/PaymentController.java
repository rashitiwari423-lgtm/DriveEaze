package com.drivingschool.controller;

import com.drivingschool.dto.PaymentReceiptResponse;
import com.drivingschool.dto.PaymentRequest;
import com.drivingschool.dto.PaymentResponse;
import com.drivingschool.dto.PaymentSummaryResponse;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.service.PaymentService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for recording payments, viewing payment history/summaries, and receipts.
 */
@RestController
@RequestMapping("/api")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/payments")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<PaymentResponse> addPayment(@Valid @RequestBody PaymentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(paymentService.addPayment(request));
    }

    @GetMapping("/payments")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    public ResponseEntity<List<PaymentResponse>> getPayments() {
        return ResponseEntity.ok(paymentService.getAllPayments());
    }

    @GetMapping("/payments/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<PaymentResponse> getPayment(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(paymentService.getPayment(id, actor));
    }

    @GetMapping("/payments/{id}/receipt")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<PaymentReceiptResponse> getReceipt(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(paymentService.getPaymentReceipt(id, actor));
    }

    @GetMapping("/learners/{learnerId}/payments")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<List<PaymentResponse>> getLearnerPayments(
            @PathVariable Long learnerId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(paymentService.getLearnerPayments(learnerId, actor));
    }

    @GetMapping("/enrollments/{enrollmentId}/payments")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<List<PaymentResponse>> getEnrollmentPayments(
            @PathVariable Long enrollmentId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(paymentService.getEnrollmentPayments(enrollmentId, actor));
    }

    @GetMapping("/enrollments/{enrollmentId}/payment-summary")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LEARNER')")
    public ResponseEntity<PaymentSummaryResponse> getPaymentSummary(
            @PathVariable Long enrollmentId,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {
        return ResponseEntity.ok(paymentService.getEnrollmentPaymentSummary(enrollmentId, actor));
    }
}
