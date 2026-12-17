package com.arnoldgym.service;

import com.arnoldgym.dto.*;
import com.arnoldgym.entity.*;
import com.arnoldgym.repository.MembershipInstallmentRepository;
import com.arnoldgym.repository.PaymentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

@Service
public class ReportService {

    private final PaymentRepository paymentRepository;
    private final MembershipInstallmentRepository installmentRepository;
    private final MemberService memberService;

    public ReportService(
            PaymentRepository paymentRepository,
            MembershipInstallmentRepository installmentRepository,
            MemberService memberService) {
        this.paymentRepository = paymentRepository;
        this.installmentRepository = installmentRepository;
        this.memberService = memberService;
    }

    @Transactional(readOnly = true)
    public ReportCollectionResponse getMonthlyCollectionReport(int month, int year) {
        YearMonth ym = YearMonth.of(year, month);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        List<Payment> payments = paymentRepository
                .findByStatusAndPaymentDateBetweenOrderByPaymentDateDescCreatedAtDesc(PaymentStatus.SUCCESS, start, end);

        BigDecimal totalAmount = BigDecimal.ZERO;
        BigDecimal cashAmount = BigDecimal.ZERO;
        long cashCount = 0;
        BigDecimal upiAmount = BigDecimal.ZERO;
        long upiCount = 0;

        for (Payment p : payments) {
            totalAmount = totalAmount.add(p.getAmount());
            if (p.getPaymentMethod() == PaymentMethod.CASH) {
                cashAmount = cashAmount.add(p.getAmount());
                cashCount++;
            } else if (p.getPaymentMethod() == PaymentMethod.UPI) {
                upiAmount = upiAmount.add(p.getAmount());
                upiCount++;
            }
        }

        List<PaymentResponse> txns = payments.stream().map(memberService::toPaymentResponse).toList();
        return new ReportCollectionResponse(
                month, year, totalAmount, payments.size(), cashAmount, cashCount, upiAmount, upiCount, txns
        );
    }

    @Transactional(readOnly = true)
    public ReportPaidUnpaidResponse getPaidUnpaidReport(int month, int year) {
        YearMonth ym = YearMonth.of(year, month);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        List<MembershipInstallment> list = installmentRepository.findByDueDateBetweenOrderByDueDateAsc(start, end);

        long paidCount = 0;
        long unpaidCount = 0;
        BigDecimal paidAmount = BigDecimal.ZERO;
        BigDecimal unpaidAmount = BigDecimal.ZERO;

        for (MembershipInstallment inst : list) {
            if (inst.getStatus() == InstallmentStatus.PAID) {
                paidCount++;
                paidAmount = paidAmount.add(inst.getAmount());
            } else {
                unpaidCount++;
                unpaidAmount = unpaidAmount.add(inst.getAmount());
            }
        }

        List<InstallmentResponse> items = list.stream()
                .map(i -> memberService.toInstallmentResponse(i, false))
                .toList();

        return new ReportPaidUnpaidResponse(
                month, year, list.size(), paidCount, unpaidCount, paidAmount, unpaidAmount, items
        );
    }

    @Transactional(readOnly = true)
    public ReportPendingResponse getPendingPaymentsReport() {
        List<MembershipInstallment> unpaid = installmentRepository.findByStatusOrderByDueDateAsc(InstallmentStatus.UNPAID);

        Map<String, Long> oldestByMember = new HashMap<>();
        Set<String> memberCodes = new HashSet<>();
        BigDecimal totalPending = BigDecimal.ZERO;

        for (MembershipInstallment inst : unpaid) {
            oldestByMember.putIfAbsent(inst.getMemberCodeSnapshot(), inst.getId());
            memberCodes.add(inst.getMemberCodeSnapshot());
            totalPending = totalPending.add(inst.getAmount());
        }

        List<InstallmentResponse> items = unpaid.stream()
                .map(i -> memberService.toInstallmentResponse(
                        i,
                        Objects.equals(oldestByMember.get(i.getMemberCodeSnapshot()), i.getId())))
                .toList();

        return new ReportPendingResponse(unpaid.size(), memberCodes.size(), totalPending, items);
    }
}

