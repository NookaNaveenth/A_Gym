package com.arnoldgym.service;

import com.arnoldgym.dto.InstallmentResponse;
import com.arnoldgym.dto.PaymentRequest;
import com.arnoldgym.dto.PaymentResponse;
import com.arnoldgym.dto.ReversePaymentRequest;
import com.arnoldgym.entity.*;
import com.arnoldgym.exception.BusinessRuleException;
import com.arnoldgym.exception.ResourceNotFoundException;
import com.arnoldgym.repository.MembershipInstallmentRepository;
import com.arnoldgym.repository.PaymentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

@Service
public class PaymentService {

    private final MembershipInstallmentRepository installmentRepository;
    private final PaymentRepository paymentRepository;
    private final MemberService memberService;
    private final AuditLogService auditLogService;

    public PaymentService(
            MembershipInstallmentRepository installmentRepository,
            PaymentRepository paymentRepository,
            MemberService memberService,
            AuditLogService auditLogService) {
        this.installmentRepository = installmentRepository;
        this.paymentRepository = paymentRepository;
        this.memberService = memberService;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public List<InstallmentResponse> listInstallments(
            String search,
            InstallmentStatus status,
            Integer month,
            Integer year) {

        List<MembershipInstallment> all;
        if (month != null && year != null) {
            YearMonth ym = YearMonth.of(year, month);
            all = installmentRepository.findByDueDateBetweenOrderByDueDateAsc(ym.atDay(1), ym.atEndOfMonth());
        } else {
            all = installmentRepository.findAllByOrderByDueDateAsc();
        }

        // Determine oldest unpaid installment id per member across ALL unpaid installments
        Map<String, Long> oldestUnpaidByMemberCode = new HashMap<>();
        for (MembershipInstallment inst : installmentRepository.findByStatusOrderByDueDateAsc(InstallmentStatus.UNPAID)) {
            oldestUnpaidByMemberCode.putIfAbsent(inst.getMemberCodeSnapshot(), inst.getId());
        }

        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return all.stream()
                .filter(i -> status == null || i.getStatus() == status)
                .filter(i -> matchesInstallmentSearch(i, query))
                .map(i -> memberService.toInstallmentResponse(
                        i,
                        i.getStatus() == InstallmentStatus.UNPAID
                                && Objects.equals(oldestUnpaidByMemberCode.get(i.getMemberCodeSnapshot()), i.getId())))
                .toList();
    }

    @Transactional
    public PaymentResponse recordPayment(PaymentRequest request) {
        MembershipInstallment installment = installmentRepository.findById(request.installmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Installment not found with id: " + request.installmentId()));

        if (installment.getStatus() == InstallmentStatus.PAID
                || paymentRepository.existsByInstallmentIdAndStatus(installment.getId(), PaymentStatus.SUCCESS)) {
            throw new BusinessRuleException("This installment is already paid");
        }

        if (request.amount() != null && request.amount().compareTo(installment.getAmount()) != 0) {
            throw new BusinessRuleException("Partial or mismatched payments are not allowed. Exact amount required: " + installment.getAmount());
        }

        Payment payment = new Payment();
        payment.setInstallment(installment);
        payment.setMember(installment.getMember());
        payment.setMemberCodeSnapshot(installment.getMemberCodeSnapshot());
        payment.setMemberNameSnapshot(installment.getMemberNameSnapshot());
        payment.setAmount(installment.getAmount());
        payment.setPaymentDate(request.paymentDate());
        payment.setPaymentMethod(request.paymentMethod());
        if (request.paymentMethod() == PaymentMethod.UPI && request.upiReference() != null && !request.upiReference().isBlank()) {
            payment.setUpiReference(request.upiReference().trim());
        }
        payment.setStatus(PaymentStatus.SUCCESS);

        payment = paymentRepository.save(payment);

        installment.setStatus(InstallmentStatus.PAID);
        installmentRepository.save(installment);

        auditLogService.log("PAYMENT", payment.getId(), "PAYMENT_RECORDED", null, null, snapshotPayment(payment));
        return memberService.toPaymentResponse(payment);
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> getPaymentHistory(
            String search,
            PaymentMethod method,
            LocalDate fromDate,
            LocalDate toDate,
            Integer billingMonth,
            Integer billingYear) {

        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        YearMonth billingYm = (billingMonth != null && billingYear != null)
                ? YearMonth.of(billingYear, billingMonth)
                : null;

        return paymentRepository.findAllByOrderByPaymentDateDescCreatedAtDesc().stream()
                .filter(p -> method == null || p.getPaymentMethod() == method)
                .filter(p -> fromDate == null || !p.getPaymentDate().isBefore(fromDate))
                .filter(p -> toDate == null || !p.getPaymentDate().isAfter(toDate))
                .filter(p -> {
                    if (billingYm == null) return true;
                    LocalDate dueDate = p.getInstallment().getDueDate();
                    return !dueDate.isBefore(billingYm.atDay(1)) && !dueDate.isAfter(billingYm.atEndOfMonth());
                })
                .filter(p -> matchesPaymentSearch(p, query))
                .map(memberService::toPaymentResponse)
                .toList();
    }

    @Transactional
    public PaymentResponse reversePayment(Long paymentId, ReversePaymentRequest request) {
        if (request.reason() == null || request.reason().trim().isEmpty()) {
            throw new BusinessRuleException("Reversal reason is mandatory");
        }

        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Payment not found with id: " + paymentId));

        if (payment.getStatus() == PaymentStatus.REVERSED) {
            throw new BusinessRuleException("Payment is already reversed");
        }

        Map<String, Object> oldSnapshot = snapshotPayment(payment);

        payment.setStatus(PaymentStatus.REVERSED);
        payment.setReversalReason(request.reason().trim());
        payment.setReversedAt(Instant.now());
        payment = paymentRepository.save(payment);

        MembershipInstallment installment = payment.getInstallment();
        installment.setStatus(InstallmentStatus.UNPAID);
        installmentRepository.save(installment);

        auditLogService.log("PAYMENT", payment.getId(), "PAYMENT_REVERSED", request.reason().trim(), oldSnapshot, snapshotPayment(payment));
        return memberService.toPaymentResponse(payment);
    }

    private boolean matchesInstallmentSearch(MembershipInstallment inst, String query) {
        if (query.isEmpty()) return true;
        String mobile = inst.getMember() != null ? inst.getMember().getMobileNumber().toLowerCase(Locale.ROOT) : "";
        return inst.getMemberNameSnapshot().toLowerCase(Locale.ROOT).contains(query)
                || inst.getMemberCodeSnapshot().toLowerCase(Locale.ROOT).contains(query)
                || mobile.contains(query);
    }

    private boolean matchesPaymentSearch(Payment p, String query) {
        if (query.isEmpty()) return true;
        String mobile = p.getMember() != null ? p.getMember().getMobileNumber().toLowerCase(Locale.ROOT) : "";
        String upi = p.getUpiReference() != null ? p.getUpiReference().toLowerCase(Locale.ROOT) : "";
        return p.getMemberNameSnapshot().toLowerCase(Locale.ROOT).contains(query)
                || p.getMemberCodeSnapshot().toLowerCase(Locale.ROOT).contains(query)
                || mobile.contains(query)
                || upi.contains(query);
    }

    private Map<String, Object> snapshotPayment(Payment p) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", p.getId());
        map.put("installmentId", p.getInstallment().getId());
        map.put("memberCode", p.getMemberCodeSnapshot());
        map.put("memberName", p.getMemberNameSnapshot());
        map.put("amount", p.getAmount());
        map.put("paymentDate", p.getPaymentDate().toString());
        map.put("paymentMethod", p.getPaymentMethod().name());
        map.put("upiReference", p.getUpiReference());
        map.put("status", p.getStatus().name());
        map.put("reversalReason", p.getReversalReason());
        return map;
    }
}

