package com.arnoldgym;

import com.arnoldgym.dto.*;
import com.arnoldgym.entity.*;
import com.arnoldgym.exception.BusinessRuleException;
import com.arnoldgym.repository.*;
import com.arnoldgym.service.*;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class BusinessRulesIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private MemberService memberService;
    @Autowired
    private BillingService billingService;
    @Autowired
    private PaymentService paymentService;
    @Autowired
    private SettingsService settingsService;
    @Autowired
    private ReportService reportService;
    @Autowired
    private BackupService backupService;
    @Autowired
    private ExportService exportService;

    @Autowired
    private PaymentRepository paymentRepository;
    @Autowired
    private MembershipInstallmentRepository installmentRepository;
    @Autowired
    private GymMemberRepository memberRepository;
    @Autowired
    private AuditLogRepository auditLogRepository;

    @BeforeEach
    void cleanDatabase() {
        paymentRepository.deleteAll();
        installmentRepository.deleteAll();
        memberRepository.deleteAll();
        auditLogRepository.deleteAll();
        settingsService.updateSettings(new UpdateSettingsRequest(
                "Arnold Strong Gym",
                "Main Road, Fitness Hub",
                "9876543210",
                new BigDecimal("1000.00"),
                "DARK",
                "CURRENT_MONTH"
        ));
    }

    @Test
    void monthEndAnchorCalculationPreventsDrift() {
        LocalDate jan31 = LocalDate.of(2025, 1, 31);
        MemberResponse created = memberService.createMemberAsOf(
                new MemberRequest("Rohan Sharma", "9876543210", "Sector 14", jan31, new BigDecimal("1000.00")),
                LocalDate.of(2025, 4, 30)
        );

        List<MembershipInstallment> installments = installmentRepository.findByMemberIdOrderByDueDateAsc(created.id());
        assertEquals(4, installments.size());

        // Cycle 0: Jan 31 -> Feb 27
        assertEquals(LocalDate.of(2025, 1, 31), installments.get(0).getPeriodStart());
        assertEquals(LocalDate.of(2025, 2, 27), installments.get(0).getPeriodEnd());

        // Cycle 1: Feb 28 -> Mar 30
        assertEquals(LocalDate.of(2025, 2, 28), installments.get(1).getPeriodStart());
        assertEquals(LocalDate.of(2025, 3, 30), installments.get(1).getPeriodEnd());

        // Cycle 2: Mar 31 -> Apr 29 (recovered 31st instead of drifting to 28th!)
        assertEquals(LocalDate.of(2025, 3, 31), installments.get(2).getPeriodStart());
        assertEquals(LocalDate.of(2025, 4, 29), installments.get(2).getPeriodEnd());

        // Cycle 3: Apr 30 -> May 30
        assertEquals(LocalDate.of(2025, 4, 30), installments.get(3).getPeriodStart());
        assertEquals(LocalDate.of(2025, 5, 30), installments.get(3).getPeriodEnd());
    }

    @Test
    void schedulerCatchUpIsIdempotentAndPreventsDuplicates() {
        LocalDate joinDate = LocalDate.of(2025, 5, 5);
        MemberResponse member = memberService.createMemberAsOf(
                new MemberRequest("Amit Verma", "9123456789", "MG Road", joinDate, new BigDecimal("1000.00")),
                LocalDate.of(2025, 5, 5)
        );
        assertEquals(1, installmentRepository.findByMemberIdOrderByDueDateAsc(member.id()).size());

        // Simulate 3 months downtime catch-up
        LocalDate august10 = LocalDate.of(2025, 8, 10);
        billingService.runBillingForAllActiveMembers(august10);
        assertEquals(4, installmentRepository.findByMemberIdOrderByDueDateAsc(member.id()).size());

        // Run scheduler repeatedly for same date -> zero duplicates
        billingService.runBillingForAllActiveMembers(august10);
        billingService.runBillingForAllActiveMembers(august10);
        assertEquals(4, installmentRepository.findByMemberIdOrderByDueDateAsc(member.id()).size());
    }

    @Test
    void deactivationAndReactivationSkipInactiveMonthsAndPreservePriorUnpaid() {
        LocalDate jan5 = LocalDate.of(2025, 1, 5);
        MemberResponse member = memberService.createMemberAsOf(
                new MemberRequest("Vikram Singh", "9988776655", "Civil Lines", jan5, new BigDecimal("1000.00")),
                LocalDate.of(2025, 2, 10)
        );
        // Should have 2 unpaid installments (Jan 5 and Feb 5)
        assertEquals(2, installmentRepository.findByMemberIdAndStatusOrderByDueDateAsc(member.id(), InstallmentStatus.UNPAID).size());

        // Deactivate on Feb 15
        memberService.deactivateMember(member.id(), LocalDate.of(2025, 2, 15));

        // Run billing across March, April, May -> NO new installments generated while INACTIVE
        billingService.runBillingForAllActiveMembers(LocalDate.of(2025, 5, 20));
        List<MembershipInstallment> duringInactive = installmentRepository.findByMemberIdOrderByDueDateAsc(member.id());
        assertEquals(2, duringInactive.size());

        // Reactivate on May 20 -> prior 2 unpaid preserved + 1 new UNPAID starting May 20
        memberService.reactivateMember(member.id(), LocalDate.of(2025, 5, 20));
        List<MembershipInstallment> afterReactivate = installmentRepository.findByMemberIdOrderByDueDateAsc(member.id());
        assertEquals(3, afterReactivate.size());
        assertEquals(LocalDate.of(2025, 5, 20), afterReactivate.get(2).getPeriodStart());
        assertEquals(LocalDate.of(2025, 6, 19), afterReactivate.get(2).getPeriodEnd());
        assertEquals(InstallmentStatus.UNPAID, afterReactivate.get(2).getStatus());
    }

    @Test
    void monthlyFeeChangeLeavesExistingInstallmentsUnchanged() {
        LocalDate jan10 = LocalDate.of(2025, 1, 10);
        MemberResponse member = memberService.createMemberAsOf(
                new MemberRequest("Neha Kapoor", "9811223344", "Model Town", jan10, new BigDecimal("1000.00")),
                LocalDate.of(2025, 1, 15)
        );

        // Existing installment created at 1000.00
        List<MembershipInstallment> initial = installmentRepository.findByMemberIdOrderByDueDateAsc(member.id());
        assertEquals(1, initial.size());
        assertEquals(0, new BigDecimal("1000.00").compareTo(initial.get(0).getAmount()));

        // Update default monthly fee in settings to 1500.00
        settingsService.updateSettings(new UpdateSettingsRequest(
                "Arnold Strong Gym",
                "Main Road",
                "9876543210",
                new BigDecimal("1500.00"),
                "DARK",
                "CURRENT_MONTH"
        ));

        // Catch up February installment -> new installment should be 1500.00, Jan remains 1000.00
        billingService.runBillingForAllActiveMembers(LocalDate.of(2025, 2, 12));
        List<MembershipInstallment> afterFeeChange = installmentRepository.findByMemberIdOrderByDueDateAsc(member.id());
        assertEquals(2, afterFeeChange.size());
        assertEquals(0, new BigDecimal("1000.00").compareTo(afterFeeChange.get(0).getAmount()));
        assertEquals(0, new BigDecimal("1500.00").compareTo(afterFeeChange.get(1).getAmount()));
    }

    @Test
    void paymentReversalRevertsInstallmentToUnpaidAndLogsAudit() {
        LocalDate join = LocalDate.of(2025, 3, 1);
        MemberResponse member = memberService.createMemberAsOf(
                new MemberRequest("Karan Malhotra", "9000011111", "Park Street", join, new BigDecimal("1000.00")),
                LocalDate.of(2025, 3, 1)
        );

        MembershipInstallment inst = installmentRepository.findByMemberIdOrderByDueDateAsc(member.id()).get(0);

        // Partial payment must be rejected
        assertThrows(BusinessRuleException.class, () -> paymentService.recordPayment(
                new PaymentRequest(inst.getId(), new BigDecimal("500.00"), LocalDate.of(2025, 3, 2), PaymentMethod.CASH, null)
        ));

        // Record full UPI payment
        PaymentResponse recorded = paymentService.recordPayment(
                new PaymentRequest(inst.getId(), new BigDecimal("1000.00"), LocalDate.of(2025, 3, 2), PaymentMethod.UPI, "UPI123456")
        );
        assertEquals(PaymentStatus.SUCCESS, recorded.status());
        assertEquals(InstallmentStatus.PAID, installmentRepository.findById(inst.getId()).orElseThrow().getStatus());

        // Duplicate payment must be rejected
        assertThrows(BusinessRuleException.class, () -> paymentService.recordPayment(
                new PaymentRequest(inst.getId(), new BigDecimal("1000.00"), LocalDate.of(2025, 3, 2), PaymentMethod.CASH, null)
        ));

        // Reverse payment with mandatory reason
        PaymentResponse reversed = paymentService.reversePayment(recorded.id(), new ReversePaymentRequest("Wrong member selected"));
        assertEquals(PaymentStatus.REVERSED, reversed.status());
        assertEquals("Wrong member selected", reversed.reversalReason());
        assertEquals(InstallmentStatus.UNPAID, installmentRepository.findById(inst.getId()).orElseThrow().getStatus());

        // Verify audit log contains PAYMENT_REVERSED
        List<AuditLog> logs = auditLogRepository.findAllByOrderByCreatedAtDesc();
        assertTrue(logs.stream().anyMatch(l -> "PAYMENT".equals(l.getEntityType())
                && "PAYMENT_REVERSED".equals(l.getAction())
                && "Wrong member selected".equals(l.getReason())));
    }

    @Test
    void permanentDeletePreservesFinancialHistoryAndNeverReusesMemberCode() {
        MemberResponse first = memberService.createMemberAsOf(
                new MemberRequest("Suresh Raina", "9111122222", "Lane 4", LocalDate.of(2025, 1, 1), new BigDecimal("1000.00")),
                LocalDate.of(2025, 2, 5)
        );
        String firstCode = first.memberCode();
        List<MembershipInstallment> insts = installmentRepository.findByMemberIdOrderByDueDateAsc(first.id());
        // Pay first installment, leave second unpaid
        paymentService.recordPayment(new PaymentRequest(
                insts.get(0).getId(), new BigDecimal("1000.00"), LocalDate.of(2025, 1, 2), PaymentMethod.CASH, null
        ));

        memberService.deleteMember(first.id());
        assertTrue(memberRepository.findById(first.id()).isEmpty());

        // Paid installment and payment remain preserved with snapshot info and null member_id
        List<Payment> allPayments = paymentRepository.findAll();
        assertEquals(1, allPayments.size());
        assertNull(allPayments.get(0).getMember());
        assertEquals(firstCode, allPayments.get(0).getMemberCodeSnapshot());
        assertEquals("Suresh Raina", allPayments.get(0).getMemberNameSnapshot());

        // Unattached unpaid installment deleted, paid installment kept
        List<MembershipInstallment> remainingInst = installmentRepository.findAll();
        assertEquals(1, remainingInst.size());
        assertEquals(InstallmentStatus.PAID, remainingInst.get(0).getStatus());

        // Next member gets a strictly higher code, never reusing firstCode
        MemberResponse second = memberService.createMemberAsOf(
                new MemberRequest("Deepak Chahar", "9222233333", "Lane 5", LocalDate.of(2025, 2, 5), new BigDecimal("1000.00")),
                LocalDate.of(2025, 2, 5)
        );
        assertNotEquals(firstCode, second.memberCode());

        // Verify exports and backup run cleanly
        assertTrue(backupService.generatePortableBackup().length > 0);
        byte[] collectionXlsx = exportService.exportCollectionExcel(reportService.getMonthlyCollectionReport(1, 2025));
        assertTrue(collectionXlsx.length > 0);
        assertTrue(exportService.exportCollectionPdf(reportService.getMonthlyCollectionReport(1, 2025)).length > 0);

        byte[] historyXlsx = exportService.exportPaymentHistoryExcel(paymentService.getPaymentHistory(null, null, null, null, null, null));
        try (Workbook wb1 = new XSSFWorkbook(new ByteArrayInputStream(collectionXlsx));
             Workbook wb2 = new XSSFWorkbook(new ByteArrayInputStream(historyXlsx))) {
            Sheet s1 = wb1.getSheetAt(0);
            Row header1 = s1.getRow(5);
            assertEquals("Customer ID", header1.getCell(0).getStringCellValue());

            Sheet s2 = wb2.getSheetAt(0);
            Row header2 = s2.getRow(3);
            assertEquals("Customer ID", header2.getCell(0).getStringCellValue());
        } catch (Exception e) {
            fail("Failed to inspect exported Excel headers", e);
        }
    }

    @Test
    void internalEndpointsRejectUnauthenticatedRequests() throws Exception {
        mockMvc.perform(get("/api/dashboard")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/members")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/payments/history")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/reports/collection")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/public/gym-info")).andExpect(status().isUnauthorized());
    }
}

