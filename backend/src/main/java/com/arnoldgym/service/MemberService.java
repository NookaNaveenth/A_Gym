package com.arnoldgym.service;

import com.arnoldgym.dto.*;
import com.arnoldgym.entity.*;
import com.arnoldgym.exception.BusinessRuleException;
import com.arnoldgym.exception.ResourceNotFoundException;
import com.arnoldgym.repository.GymMemberRepository;
import com.arnoldgym.repository.MembershipInstallmentRepository;
import com.arnoldgym.repository.PaymentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@Service
public class MemberService {

    private final GymMemberRepository memberRepository;
    private final MembershipInstallmentRepository installmentRepository;
    private final PaymentRepository paymentRepository;
    private final BillingService billingService;
    private final AuditLogService auditLogService;

    public MemberService(
            GymMemberRepository memberRepository,
            MembershipInstallmentRepository installmentRepository,
            PaymentRepository paymentRepository,
            BillingService billingService,
            AuditLogService auditLogService) {
        this.memberRepository = memberRepository;
        this.installmentRepository = installmentRepository;
        this.paymentRepository = paymentRepository;
        this.billingService = billingService;
        this.auditLogService = auditLogService;
    }

    public String previewNextMemberCode() {
        return billingService.previewNextMemberCode();
    }

    @Transactional
    public MemberResponse createMember(MemberRequest request) {
        return createMemberAsOf(request, LocalDate.now());
    }

    @Transactional
    public MemberResponse createMemberAsOf(MemberRequest request, LocalDate asOfDate) {
        GymMember member = new GymMember();
        member.setMemberCode(billingService.generateNextMemberCode());
        member.setFullName(request.fullName().trim());
        member.setMobileNumber(request.mobileNumber().trim());
        member.setAreaAddress(request.areaAddress().trim());
        member.setJoiningDate(request.joiningDate());
        member.setBillingAnchorDate(request.joiningDate());
        member.setBillingCycleIndex(0);
        member.setMonthlyFee(request.monthlyFee());
        member.setStatus(MemberStatus.ACTIVE);

        member = memberRepository.save(member);
        billingService.createInitialInstallmentsForNewMember(member, asOfDate);

        auditLogService.log("MEMBER", member.getId(), "CREATE", null, null, snapshot(member));
        return toMemberResponse(member);
    }

    @Transactional(readOnly = true)
    public List<MemberResponse> listMembers(String search, MemberStatus status) {
        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return memberRepository.findAllByOrderByFullNameAsc().stream()
                .filter(m -> status == null || m.getStatus() == status)
                .filter(m -> query.isEmpty()
                        || m.getFullName().toLowerCase(Locale.ROOT).contains(query)
                        || m.getMobileNumber().toLowerCase(Locale.ROOT).contains(query)
                        || m.getMemberCode().toLowerCase(Locale.ROOT).contains(query))
                .map(this::toMemberResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public MemberDetailsResponse getMemberDetails(Long id) {
        GymMember member = memberRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found with id: " + id));

        List<MembershipInstallment> allEntities = installmentRepository.findByMemberIdOrderByDueDateAsc(id);
        Long oldestUnpaidId = allEntities.stream()
                .filter(i -> i.getStatus() == InstallmentStatus.UNPAID)
                .map(MembershipInstallment::getId)
                .findFirst()
                .orElse(null);

        List<InstallmentResponse> allInstallments = allEntities.stream()
                .map(i -> toInstallmentResponse(i, Objects.equals(i.getId(), oldestUnpaidId)))
                .toList();

        List<InstallmentResponse> unpaidInstallments = allInstallments.stream()
                .filter(i -> i.status() == InstallmentStatus.UNPAID)
                .toList();

        InstallmentResponse currentInstallment = !unpaidInstallments.isEmpty()
                ? unpaidInstallments.get(0)
                : (allInstallments.isEmpty() ? null : allInstallments.get(allInstallments.size() - 1));

        LocalDate nextDueDate = member.getStatus() == MemberStatus.ACTIVE
                ? billingService.computePeriodStart(member.getBillingAnchorDate(),
                        member.getBillingCycleIndex() == null ? 0 : member.getBillingCycleIndex())
                : null;

        BigDecimal totalPending = unpaidInstallments.stream()
                .map(InstallmentResponse::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        String overallStatus = unpaidInstallments.isEmpty() ? "PAID" : "UNPAID";

        List<PaymentResponse> paymentHistory = paymentRepository
                .findByMemberIdOrderByPaymentDateDescCreatedAtDesc(id)
                .stream()
                .map(this::toPaymentResponse)
                .toList();

        return new MemberDetailsResponse(
                member.getId(),
                member.getMemberCode(),
                member.getFullName(),
                member.getMobileNumber(),
                member.getAreaAddress(),
                member.getJoiningDate(),
                member.getBillingAnchorDate(),
                member.getBillingCycleIndex(),
                member.getMonthlyFee(),
                member.getStatus(),
                member.getDeactivatedAt(),
                currentInstallment,
                nextDueDate,
                overallStatus,
                totalPending,
                unpaidInstallments,
                allInstallments,
                paymentHistory
        );
    }

    @Transactional
    public MemberResponse updateMember(Long id, MemberUpdateRequest request) {
        GymMember member = memberRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found with id: " + id));

        Map<String, Object> oldSnapshot = snapshot(member);
        member.setFullName(request.fullName().trim());
        member.setMobileNumber(request.mobileNumber().trim());
        member.setAreaAddress(request.areaAddress().trim());
        member.setMonthlyFee(request.monthlyFee());

        member = memberRepository.save(member);
        auditLogService.log("MEMBER", member.getId(), "UPDATE", null, oldSnapshot, snapshot(member));
        return toMemberResponse(member);
    }

    @Transactional
    public MemberResponse deactivateMember(Long id) {
        return deactivateMember(id, LocalDate.now());
    }

    @Transactional
    public MemberResponse deactivateMember(Long id, LocalDate date) {
        GymMember member = memberRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found with id: " + id));

        if (member.getStatus() == MemberStatus.INACTIVE) {
            throw new BusinessRuleException("Member is already inactive");
        }

        Map<String, Object> oldSnapshot = snapshot(member);
        member.setStatus(MemberStatus.INACTIVE);
        member.setDeactivatedAt(date);
        member = memberRepository.save(member);

        auditLogService.log("MEMBER", member.getId(), "DEACTIVATE", null, oldSnapshot, snapshot(member));
        return toMemberResponse(member);
    }

    @Transactional
    public MemberResponse reactivateMember(Long id) {
        return reactivateMember(id, LocalDate.now());
    }

    @Transactional
    public MemberResponse reactivateMember(Long id, LocalDate reactivationDate) {
        GymMember member = memberRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found with id: " + id));

        if (member.getStatus() == MemberStatus.ACTIVE) {
            throw new BusinessRuleException("Member is already active");
        }

        Map<String, Object> oldSnapshot = snapshot(member);
        member.setStatus(MemberStatus.ACTIVE);
        member.setDeactivatedAt(null);
        member.setBillingAnchorDate(reactivationDate);
        member.setBillingCycleIndex(0);
        member = memberRepository.save(member);

        billingService.catchUpMemberInstallments(member, reactivationDate);

        auditLogService.log("MEMBER", member.getId(), "REACTIVATE", null, oldSnapshot, snapshot(member));
        return toMemberResponse(member);
    }

    @Transactional
    public void deleteMember(Long id) {
        GymMember member = memberRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found with id: " + id));

        Map<String, Object> oldSnapshot = snapshot(member);

        List<MembershipInstallment> installments = installmentRepository.findByMemberIdOrderByDueDateAsc(id);
        for (MembershipInstallment inst : installments) {
            boolean hasAnyPayment = paymentRepository.existsByInstallmentId(inst.getId());
            if (inst.getStatus() == InstallmentStatus.UNPAID && !hasAnyPayment) {
                installmentRepository.delete(inst);
            } else {
                inst.setMember(null);
                installmentRepository.save(inst);
            }
        }

        List<Payment> payments = paymentRepository.findByMemberIdOrderByPaymentDateDescCreatedAtDesc(id);
        for (Payment payment : payments) {
            payment.setMember(null);
            paymentRepository.save(payment);
        }

        auditLogService.log("MEMBER", member.getId(), "DELETE", "Permanent member deletion", oldSnapshot, null);
        memberRepository.delete(member);
    }

    private MemberResponse toMemberResponse(GymMember member) {
        List<MembershipInstallment> unpaid = installmentRepository
                .findByMemberIdAndStatusOrderByDueDateAsc(member.getId(), InstallmentStatus.UNPAID);
        BigDecimal pending = unpaid.stream()
                .map(MembershipInstallment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        LocalDate nextDueDate = member.getStatus() == MemberStatus.ACTIVE
                ? billingService.computePeriodStart(member.getBillingAnchorDate(),
                        member.getBillingCycleIndex() == null ? 0 : member.getBillingCycleIndex())
                : null;

        return new MemberResponse(
                member.getId(),
                member.getMemberCode(),
                member.getFullName(),
                member.getMobileNumber(),
                member.getAreaAddress(),
                member.getJoiningDate(),
                member.getBillingAnchorDate(),
                member.getBillingCycleIndex(),
                member.getMonthlyFee(),
                member.getStatus(),
                member.getDeactivatedAt(),
                nextDueDate,
                unpaid.size(),
                pending
        );
    }

    public InstallmentResponse toInstallmentResponse(MembershipInstallment inst, boolean oldestUnpaid) {
        Long memberId = inst.getMember() != null ? inst.getMember().getId() : null;
        String mobile = inst.getMember() != null ? inst.getMember().getMobileNumber() : null;
        return new InstallmentResponse(
                inst.getId(),
                memberId,
                inst.getMemberCodeSnapshot(),
                inst.getMemberNameSnapshot(),
                mobile,
                inst.getPeriodStart(),
                inst.getPeriodEnd(),
                inst.getDueDate(),
                inst.getAmount(),
                inst.getStatus(),
                oldestUnpaid
        );
    }

    public PaymentResponse toPaymentResponse(Payment p) {
        Long memberId = p.getMember() != null ? p.getMember().getId() : null;
        String mobile = p.getMember() != null ? p.getMember().getMobileNumber() : null;
        return new PaymentResponse(
                p.getId(),
                p.getInstallment().getId(),
                memberId,
                p.getMemberCodeSnapshot(),
                p.getMemberNameSnapshot(),
                mobile,
                p.getInstallment().getPeriodStart(),
                p.getInstallment().getPeriodEnd(),
                p.getAmount(),
                p.getPaymentDate(),
                p.getPaymentMethod(),
                p.getUpiReference(),
                p.getStatus(),
                p.getReversalReason(),
                p.getReversedAt(),
                p.getCreatedAt()
        );
    }

    private Map<String, Object> snapshot(GymMember m) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", m.getId());
        map.put("memberCode", m.getMemberCode());
        map.put("fullName", m.getFullName());
        map.put("mobileNumber", m.getMobileNumber());
        map.put("areaAddress", m.getAreaAddress());
        map.put("joiningDate", m.getJoiningDate() != null ? m.getJoiningDate().toString() : null);
        map.put("billingAnchorDate", m.getBillingAnchorDate() != null ? m.getBillingAnchorDate().toString() : null);
        map.put("billingCycleIndex", m.getBillingCycleIndex());
        map.put("monthlyFee", m.getMonthlyFee());
        map.put("status", m.getStatus() != null ? m.getStatus().name() : null);
        map.put("deactivatedAt", m.getDeactivatedAt() != null ? m.getDeactivatedAt().toString() : null);
        return map;
    }
}

