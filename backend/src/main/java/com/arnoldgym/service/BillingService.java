package com.arnoldgym.service;

import com.arnoldgym.entity.AuditLog;
import com.arnoldgym.entity.GymMember;
import com.arnoldgym.entity.InstallmentStatus;
import com.arnoldgym.entity.MemberStatus;
import com.arnoldgym.entity.MembershipInstallment;
import com.arnoldgym.repository.AuditLogRepository;
import com.arnoldgym.repository.GymMemberRepository;
import com.arnoldgym.repository.MembershipInstallmentRepository;
import com.arnoldgym.repository.PaymentRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class BillingService {

    private static final Pattern MEMBER_CODE_PATTERN = Pattern.compile("AG(\\d+)");

    private final GymMemberRepository memberRepository;
    private final MembershipInstallmentRepository installmentRepository;
    private final PaymentRepository paymentRepository;
    private final AuditLogRepository auditLogRepository;

    public BillingService(
            GymMemberRepository memberRepository,
            MembershipInstallmentRepository installmentRepository,
            PaymentRepository paymentRepository,
            AuditLogRepository auditLogRepository) {
        this.memberRepository = memberRepository;
        this.installmentRepository = installmentRepository;
        this.paymentRepository = paymentRepository;
        this.auditLogRepository = auditLogRepository;
    }

    public synchronized String previewNextMemberCode() {
        return formatMemberCode(findMaxIssuedSequence() + 1);
    }

    @Transactional
    public synchronized String generateNextMemberCode() {
        return formatMemberCode(findMaxIssuedSequence() + 1);
    }

    private int findMaxIssuedSequence() {
        int max = 0;
        max = Math.max(max, maxSequenceFromStrings(memberRepository.findAllMemberCodes()));
        max = Math.max(max, maxSequenceFromStrings(installmentRepository.findAllMemberCodeSnapshots()));
        max = Math.max(max, maxSequenceFromStrings(paymentRepository.findAllMemberCodeSnapshots()));

        List<AuditLog> memberAudits = auditLogRepository.findByEntityType("MEMBER");
        for (AuditLog log : memberAudits) {
            max = Math.max(max, extractMaxFromText(log.getOldValue()));
            max = Math.max(max, extractMaxFromText(log.getNewValue()));
        }
        return max;
    }

    private int maxSequenceFromStrings(List<String> codes) {
        int max = 0;
        for (String code : codes) {
            max = Math.max(max, extractMaxFromText(code));
        }
        return max;
    }

    private int extractMaxFromText(String text) {
        if (text == null || text.isBlank()) {
            return 0;
        }
        int max = 0;
        Matcher matcher = MEMBER_CODE_PATTERN.matcher(text);
        while (matcher.find()) {
            try {
                int num = Integer.parseInt(matcher.group(1));
                if (num > max) {
                    max = num;
                }
            } catch (NumberFormatException ignored) {
            }
        }
        return max;
    }

    private String formatMemberCode(int sequence) {
        return String.format("AG%03d", sequence);
    }

    public LocalDate computePeriodStart(LocalDate anchorDate, int cycleIndex) {
        return anchorDate.plusMonths(cycleIndex);
    }

    public LocalDate computePeriodEnd(LocalDate anchorDate, int cycleIndex) {
        return anchorDate.plusMonths(cycleIndex + 1L).minusDays(1);
    }

    @Transactional
    public void createInitialInstallmentsForNewMember(GymMember member, LocalDate asOfDate) {
        if (member.getBillingAnchorDate().isAfter(asOfDate)) {
            createInstallmentIfAbsent(member, 0);
            member.setBillingCycleIndex(1);
            memberRepository.save(member);
        } else {
            catchUpMemberInstallments(member, asOfDate);
        }
    }

    @Transactional
    public void catchUpMemberInstallments(GymMember member, LocalDate asOfDate) {
        if (member.getStatus() != MemberStatus.ACTIVE) {
            return;
        }
        int index = member.getBillingCycleIndex() == null ? 0 : member.getBillingCycleIndex();
        while (true) {
            LocalDate periodStart = computePeriodStart(member.getBillingAnchorDate(), index);
            if (periodStart.isAfter(asOfDate)) {
                break;
            }
            createInstallmentIfAbsent(member, index);
            index++;
        }
        if (member.getBillingCycleIndex() == null || index != member.getBillingCycleIndex()) {
            member.setBillingCycleIndex(index);
            memberRepository.save(member);
        }
    }

    private void createInstallmentIfAbsent(GymMember member, int cycleIndex) {
        LocalDate periodStart = computePeriodStart(member.getBillingAnchorDate(), cycleIndex);
        if (installmentRepository.existsByMemberIdAndPeriodStart(member.getId(), periodStart)) {
            return;
        }
        LocalDate periodEnd = computePeriodEnd(member.getBillingAnchorDate(), cycleIndex);
        MembershipInstallment inst = new MembershipInstallment();
        inst.setMember(member);
        inst.setMemberCodeSnapshot(member.getMemberCode());
        inst.setMemberNameSnapshot(member.getFullName());
        inst.setPeriodStart(periodStart);
        inst.setPeriodEnd(periodEnd);
        inst.setDueDate(periodStart);
        inst.setAmount(member.getMonthlyFee());
        inst.setStatus(InstallmentStatus.UNPAID);
        installmentRepository.save(inst);
    }

    @Scheduled(cron = "0 5 0 * * *")
    @Transactional
    public void runScheduledBilling() {
        runBillingForAllActiveMembers(LocalDate.now());
    }

    @Transactional
    public void runBillingForAllActiveMembers(LocalDate asOfDate) {
        List<GymMember> activeMembers = memberRepository.findByStatus(MemberStatus.ACTIVE);
        for (GymMember member : activeMembers) {
            catchUpMemberInstallments(member, asOfDate);
        }
    }
}

