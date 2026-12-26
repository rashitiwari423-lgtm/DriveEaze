package com.drivingschool.service;

import com.drivingschool.dto.PaymentReceiptResponse;
import com.drivingschool.dto.PaymentRequest;
import com.drivingschool.dto.PaymentResponse;
import com.drivingschool.dto.PaymentSummaryResponse;
import com.drivingschool.entity.Enrollment;
import com.drivingschool.entity.Learner;
import com.drivingschool.entity.Payment;
import com.drivingschool.entity.Role;
import com.drivingschool.exception.BusinessRuleException;
import com.drivingschool.exception.DuplicateRecordException;
import com.drivingschool.exception.ResourceNotFoundException;
import com.drivingschool.repository.EnrollmentRepository;
import com.drivingschool.repository.PaymentRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.util.TextNormalizer;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service handling course payments, balance calculation, duplicate safety, and basic receipts.
 */
@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LearnerService learnerService;

    public PaymentService(
            PaymentRepository paymentRepository,
            EnrollmentRepository enrollmentRepository,
            LearnerService learnerService
    ) {
        this.paymentRepository = paymentRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.learnerService = learnerService;
    }

    @Transactional
    public PaymentResponse addPayment(PaymentRequest request) {
        Learner learner = learnerService.requireLearner(request.learnerId());
        Enrollment enrollment = requireEnrollment(request.enrollmentId());

        if (!enrollment.getLearner().getId().equals(learner.getId())) {
            throw new BusinessRuleException("Enrollment does not belong to the specified learner.");
        }

        if (request.amount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessRuleException("Payment amount must be greater than 0.");
        }

        String txRef = TextNormalizer.trimToNull(request.transactionReference());
        if (txRef != null && paymentRepository.findByTransactionReferenceIgnoreCase(txRef).isPresent()) {
            throw new DuplicateRecordException("Payment transaction already exists.");
        }

        BigDecimal totalFee = enrollment.getAgreedFee();
        BigDecimal paidSoFar = calculatePaidAmount(enrollment.getId());
        BigDecimal remaining = totalFee.subtract(paidSoFar);

        if (request.amount().compareTo(remaining) > 0) {
            throw new BusinessRuleException(
                    "Payment amount exceeds remaining payable balance of " + remaining + "."
            );
        }

        Payment payment = new Payment();
        payment.setLearner(learner);
        payment.setEnrollment(enrollment);
        payment.setAmount(request.amount().setScale(2, RoundingMode.HALF_UP));
        payment.setPaymentMethod(request.paymentMethod());
        payment.setPaymentType(request.paymentType());
        payment.setTransactionReference(txRef);
        payment.setPaymentDate(request.paymentDate() != null ? request.paymentDate() : LocalDate.now());
        payment.setNotes(TextNormalizer.trimToNull(request.notes()));

        return toResponse(paymentRepository.save(payment));
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getAllPayments() {
        return paymentRepository.findAllByOrderByPaymentDateDescIdDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PaymentResponse getPayment(Long id, CustomUserDetails actor) {
        Payment payment = requirePayment(id);
        enforceLearnerScopeIfNeeded(payment.getLearner(), actor);
        return toResponse(payment);
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getLearnerPayments(Long learnerId, CustomUserDetails actor) {
        Learner learner = learnerService.requireLearner(learnerId);
        enforceLearnerScopeIfNeeded(learner, actor);
        return paymentRepository.findByLearnerIdOrderByPaymentDateDescIdDesc(learnerId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getEnrollmentPayments(Long enrollmentId, CustomUserDetails actor) {
        Enrollment enrollment = requireEnrollment(enrollmentId);
        enforceLearnerScopeIfNeeded(enrollment.getLearner(), actor);
        return paymentRepository.findByEnrollmentIdOrderByPaymentDateDescIdDesc(enrollmentId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PaymentSummaryResponse getEnrollmentPaymentSummary(Long enrollmentId, CustomUserDetails actor) {
        Enrollment enrollment = requireEnrollment(enrollmentId);
        enforceLearnerScopeIfNeeded(enrollment.getLearner(), actor);

        BigDecimal totalFee = enrollment.getAgreedFee();
        BigDecimal paidAmount = calculatePaidAmount(enrollmentId);
        BigDecimal remainingAmount = totalFee.subtract(paidAmount).max(BigDecimal.ZERO);
        return new PaymentSummaryResponse(enrollmentId, totalFee, paidAmount, remainingAmount);
    }

    @Transactional(readOnly = true)
    public PaymentReceiptResponse getPaymentReceipt(Long id, CustomUserDetails actor) {
        Payment payment = requirePayment(id);
        enforceLearnerScopeIfNeeded(payment.getLearner(), actor);

        Enrollment enrollment = payment.getEnrollment();
        BigDecimal totalPaid = calculatePaidAmount(enrollment.getId());
        BigDecimal remainingAmount = enrollment.getAgreedFee().subtract(totalPaid).max(BigDecimal.ZERO);

        return new PaymentReceiptResponse(
                payment.getId(),
                payment.getLearner().getFullName(),
                enrollment.getCourse().getName(),
                payment.getAmount(),
                payment.getPaymentMethod(),
                payment.getPaymentType(),
                payment.getPaymentDate(),
                payment.getTransactionReference(),
                totalPaid,
                remainingAmount
        );
    }

    private BigDecimal calculatePaidAmount(Long enrollmentId) {
        return paymentRepository.findByEnrollmentIdOrderByPaymentDateDescIdDesc(enrollmentId)
                .stream()
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }

    private void enforceLearnerScopeIfNeeded(Learner learner, CustomUserDetails actor) {
        if (actor.getRole() == Role.LEARNER) {
            learnerService.enforceLearnerReadAccess(learner, actor);
        }
    }

    private Enrollment requireEnrollment(Long id) {
        return enrollmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Enrollment not found with id: " + id));
    }

    private Payment requirePayment(Long id) {
        return paymentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Payment not found with id: " + id));
    }

    private PaymentResponse toResponse(Payment p) {
        return new PaymentResponse(
                p.getId(),
                p.getLearner().getId(),
                p.getLearner().getFullName(),
                p.getEnrollment().getId(),
                p.getEnrollment().getCourse().getName(),
                p.getAmount(),
                p.getPaymentMethod(),
                p.getPaymentType(),
                p.getTransactionReference(),
                p.getPaymentDate(),
                p.getNotes(),
                p.getCreatedAt()
        );
    }
}
