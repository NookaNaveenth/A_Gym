package com.arnoldgym.repository;

import com.arnoldgym.entity.Payment;
import com.arnoldgym.entity.PaymentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    boolean existsByInstallmentIdAndStatus(Long installmentId, PaymentStatus status);

    boolean existsByInstallmentId(Long installmentId);

    List<Payment> findByMemberIdOrderByPaymentDateDescCreatedAtDesc(Long memberId);

    List<Payment> findAllByOrderByPaymentDateDescCreatedAtDesc();

    List<Payment> findByStatusAndPaymentDateBetweenOrderByPaymentDateDescCreatedAtDesc(
            PaymentStatus status, LocalDate start, LocalDate end);

    @Query("SELECT p.memberCodeSnapshot FROM Payment p")
    List<String> findAllMemberCodeSnapshots();
}

