package com.arnoldgym.repository;

import com.arnoldgym.entity.InstallmentStatus;
import com.arnoldgym.entity.MembershipInstallment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface MembershipInstallmentRepository extends JpaRepository<MembershipInstallment, Long> {
    boolean existsByMemberIdAndPeriodStart(Long memberId, LocalDate periodStart);

    List<MembershipInstallment> findByMemberIdOrderByDueDateAsc(Long memberId);

    List<MembershipInstallment> findByMemberIdAndStatusOrderByDueDateAsc(Long memberId, InstallmentStatus status);

    List<MembershipInstallment> findByStatusOrderByDueDateAsc(InstallmentStatus status);

    List<MembershipInstallment> findByDueDateBetweenOrderByDueDateAsc(LocalDate start, LocalDate end);

    List<MembershipInstallment> findAllByOrderByDueDateAsc();

    long countByStatusAndDueDateBetween(InstallmentStatus status, LocalDate start, LocalDate end);

    @Query("SELECT COALESCE(SUM(i.amount), 0) FROM MembershipInstallment i WHERE i.status = 'UNPAID'")
    BigDecimal sumUnpaidAmount();

    @Query("SELECT i.memberCodeSnapshot FROM MembershipInstallment i")
    List<String> findAllMemberCodeSnapshots();
}

