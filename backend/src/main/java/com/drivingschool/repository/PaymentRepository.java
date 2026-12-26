package com.drivingschool.repository;

import com.drivingschool.entity.Payment;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    List<Payment> findAllByOrderByPaymentDateDescIdDesc();

    List<Payment> findByLearnerIdOrderByPaymentDateDescIdDesc(Long learnerId);

    List<Payment> findByEnrollmentIdOrderByPaymentDateDescIdDesc(Long enrollmentId);

    Optional<Payment> findByTransactionReferenceIgnoreCase(String transactionReference);
}
