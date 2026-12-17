package com.arnoldgym.service;

import com.arnoldgym.dto.DashboardResponse;
import com.arnoldgym.dto.InstallmentResponse;
import com.arnoldgym.entity.*;
import com.arnoldgym.repository.GymMemberRepository;
import com.arnoldgym.repository.MembershipInstallmentRepository;
import com.arnoldgym.repository.PaymentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

@Service
public class DashboardService {

    private final GymMemberRepository memberRepository;
    private final MembershipInstallmentRepository installmentRepository;
    private final PaymentRepository paymentRepository;
    private final MemberService memberService;

    public DashboardService(
            GymMemberRepository memberRepository,
            MembershipInstallmentRepository installmentRepository,
            PaymentRepository paymentRepository,
            MemberService memberService) {
        this.memberRepository = memberRepository;
        this.installmentRepository = installmentRepository;
        this.paymentRepository = paymentRepository;
        this.memberService = memberService;
    }

    @Transactional(readOnly = true)
    public DashboardResponse getDashboard(int month, int year, String search, InstallmentStatus statusFilter) {
        YearMonth ym = YearMonth.of(year, month);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        long totalActiveMembers = memberRepository.countByStatus(MemberStatus.ACTIVE);
        long paidInstallments = installmentRepository.countByStatusAndDueDateBetween(InstallmentStatus.PAID, start, end);
        long unpaidInstallments = installmentRepository.countByStatusAndDueDateBetween(InstallmentStatus.UNPAID, start, end);

        BigDecimal monthCollection = paymentRepository
                .findByStatusAndPaymentDateBetweenOrderByPaymentDateDescCreatedAtDesc(PaymentStatus.SUCCESS, start, end)
                .stream()
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalPendingAmount = installmentRepository.sumUnpaidAmount();
        if (totalPendingAmount == null) {
            totalPendingAmount = BigDecimal.ZERO;
        }

        // Determine oldest unpaid installment per member across all unpaid installments
        Map<String, Long> oldestUnpaidByMember = new HashMap<>();
        for (MembershipInstallment inst : installmentRepository.findByStatusOrderByDueDateAsc(InstallmentStatus.UNPAID)) {
            oldestUnpaidByMember.putIfAbsent(inst.getMemberCodeSnapshot(), inst.getId());
        }

        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        List<InstallmentResponse> monthRows = installmentRepository.findByDueDateBetweenOrderByDueDateAsc(start, end)
                .stream()
                .filter(i -> statusFilter == null || i.getStatus() == statusFilter)
                .filter(i -> {
                    if (query.isEmpty()) return true;
                    String mobile = i.getMember() != null ? i.getMember().getMobileNumber().toLowerCase(Locale.ROOT) : "";
                    return i.getMemberNameSnapshot().toLowerCase(Locale.ROOT).contains(query)
                            || i.getMemberCodeSnapshot().toLowerCase(Locale.ROOT).contains(query)
                            || mobile.contains(query);
                })
                .map(i -> memberService.toInstallmentResponse(
                        i,
                        i.getStatus() == InstallmentStatus.UNPAID
                                && Objects.equals(oldestUnpaidByMember.get(i.getMemberCodeSnapshot()), i.getId())))
                .toList();

        return new DashboardResponse(
                month,
                year,
                totalActiveMembers,
                paidInstallments,
                unpaidInstallments,
                monthCollection,
                totalPendingAmount,
                monthRows
        );
    }
}

