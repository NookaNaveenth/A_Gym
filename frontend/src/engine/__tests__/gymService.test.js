import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  computePeriodEnd,
  computePeriodStart,
  ensureInitialized,
  gymService,
  resetEngineForTest,
  runBillingForAllActiveMembers,
} from '../gymService';
import {
  exportCollectionPdf,
  exportPaidUnpaidExcel,
  exportPaymentHistoryExcel,
  exportPendingPdf,
} from '../exportService';

describe('Arnold Strong Gym client-side engine business rules', () => {
  beforeEach(async () => {
    await resetEngineForTest();
  });

  it('initializes with default admin & Arnold Strong Gym settings and zero demo members', async () => {
    const auth = await gymService.login({ username: 'admin', password: 'Admin@123' });
    expect(auth.username).toBe('admin');
    expect(auth.token).toBeTruthy();

    await expect(
      gymService.login({ username: 'admin', password: 'WrongPassword' })
    ).rejects.toThrow('Invalid username or password');

    const settings = await gymService.getSettings();
    expect(settings.gymName).toBe('Arnold Strong Gym');
    expect(settings.defaultMonthlyFee).toBe(1000);

    const members = await gymService.listMembers();
    expect(members).toHaveLength(0);
    const nextCode = await gymService.getNextMemberCode();
    expect(nextCode.nextMemberCode).toBe('AG001');
  });

  it('computes joining-date cycles without month-end drift (Jan 31 -> Feb 28 -> Mar 31)', () => {
    const anchor = '2026-01-31';
    expect(computePeriodStart(anchor, 0)).toBe('2026-01-31');
    expect(computePeriodEnd(anchor, 0)).toBe('2026-02-27');

    expect(computePeriodStart(anchor, 1)).toBe('2026-02-28');
    expect(computePeriodEnd(anchor, 1)).toBe('2026-03-30');

    expect(computePeriodStart(anchor, 2)).toBe('2026-03-31');
    expect(computePeriodEnd(anchor, 2)).toBe('2026-04-29');

    expect(computePeriodStart('2024-01-31', 1)).toBe('2024-02-29');
  });

  it('catches up past cycles idempotently without creating duplicates', async () => {
    await ensureInitialized('2026-04-10');
    const created = await gymService.createMember(
      {
        fullName: 'Aarav Sharma',
        mobileNumber: '9876543210',
        areaAddress: 'Downtown',
        joiningDate: '2026-02-05',
        monthlyFee: 1000,
      },
      '2026-04-10'
    );

    expect(created.memberCode).toBe('AG001');
    let details = await gymService.getMemberDetails(created.id);
    expect(details.allInstallments.map((i) => i.periodStart)).toEqual([
      '2026-02-05',
      '2026-03-05',
      '2026-04-05',
    ]);
    expect(details.nextDueDate).toBe('2026-05-05');

    // Re-running catch-up on same date must not duplicate installments
    await runBillingForAllActiveMembers('2026-04-10');
    await runBillingForAllActiveMembers('2026-04-10');
    details = await gymService.getMemberDetails(created.id);
    expect(details.allInstallments).toHaveLength(3);
  });

  it('pauses billing on deactivation and skips inactive months on reactivation', async () => {
    await ensureInitialized('2026-01-05');
    const member = await gymService.createMember(
      {
        fullName: 'Rohan Verma',
        mobileNumber: '9123456789',
        areaAddress: 'East Wing',
        joiningDate: '2026-01-05',
        monthlyFee: 1200,
      },
      '2026-01-05'
    );

    await gymService.deactivateMember(member.id, '2026-01-20');
    await runBillingForAllActiveMembers('2026-04-05');

    let details = await gymService.getMemberDetails(member.id);
    expect(details.status).toBe('INACTIVE');
    // Still only the Jan installment; Feb/Mar/Apr inactive months not billed
    expect(details.unpaidInstallments).toHaveLength(1);
    expect(details.nextDueDate).toBeNull();

    // Reactivate on 2026-05-12
    await gymService.reactivateMember(member.id, '2026-05-12');
    details = await gymService.getMemberDetails(member.id);
    expect(details.status).toBe('ACTIVE');
    expect(details.billingAnchorDate).toBe('2026-05-12');
    expect(details.unpaidInstallments.map((i) => i.periodStart)).toEqual([
      '2026-01-05',
      '2026-05-12',
    ]);
    expect(details.nextDueDate).toBe('2026-06-12');
  });

  it('keeps existing installment amounts immutable when updating member fee', async () => {
    await ensureInitialized('2026-02-01');
    const member = await gymService.createMember(
      {
        fullName: 'Vikram Singh',
        mobileNumber: '9988776655',
        areaAddress: 'North Block',
        joiningDate: '2026-02-01',
        monthlyFee: 1000,
      },
      '2026-02-01'
    );

    await gymService.updateMember(member.id, {
      fullName: 'Vikram Singh',
      mobileNumber: '9988776655',
      areaAddress: 'North Block',
      monthlyFee: 1500,
    });

    await runBillingForAllActiveMembers('2026-03-01');
    const details = await gymService.getMemberDetails(member.id);
    expect(details.allInstallments[0].amount).toBe(1000);
    expect(details.allInstallments[1].amount).toBe(1500);
  });

  it('enforces full payment only, audit-safe reversal, and non-reusable AG codes on delete', async () => {
    await ensureInitialized('2026-03-01');
    const m1 = await gymService.createMember(
      {
        fullName: 'Kiran Rao',
        mobileNumber: '9000011111',
        areaAddress: 'Sector 4',
        joiningDate: '2026-02-01',
        monthlyFee: 1000,
      },
      '2026-03-01'
    );

    const details = await gymService.getMemberDetails(m1.id);
    const febInst = details.unpaidInstallments[0];

    // Reject partial payment
    await expect(
      gymService.recordPayment({
        installmentId: febInst.id,
        amount: 500,
        paymentDate: '2026-02-05',
        paymentMethod: 'CASH',
      })
    ).rejects.toThrow(/Partial or mismatched/);

    const payment = await gymService.recordPayment({
      installmentId: febInst.id,
      amount: 1000,
      paymentDate: '2026-02-05',
      paymentMethod: 'UPI',
      upiReference: 'UTR12345',
    });

    // Reject duplicate payment
    await expect(
      gymService.recordPayment({
        installmentId: febInst.id,
        amount: 1000,
        paymentDate: '2026-02-06',
        paymentMethod: 'CASH',
      })
    ).rejects.toThrow(/already paid/);

    // Reverse requires mandatory reason
    await expect(
      gymService.reversePayment(payment.id, { reason: '   ' })
    ).rejects.toThrow(/mandatory/);

    const reversed = await gymService.reversePayment(payment.id, {
      reason: 'Entered on wrong date',
    });
    expect(reversed.status).toBe('REVERSED');

    const collectionAfterReverse = await gymService.getCollectionReport({
      month: 2,
      year: 2026,
    });
    expect(collectionAfterReverse.totalAmount).toBe(0);

    // Re-pay Feb installment and keep March unpaid, then permanently delete member
    await gymService.recordPayment({
      installmentId: febInst.id,
      amount: 1000,
      paymentDate: '2026-02-07',
      paymentMethod: 'CASH',
    });
    await gymService.deleteMember(m1.id);

    // Next member code must be AG002, never AG001
    const nextCode = await gymService.getNextMemberCode();
    expect(nextCode.nextMemberCode).toBe('AG002');

    // Paid history and collection survive deletion with snapshot intact
    const history = await gymService.getPaymentHistory();
    expect(history).toHaveLength(2);
    expect(history[0].memberCode).toBe('AG001');
    expect(history[0].memberId).toBeNull();

    const pending = await gymService.getPendingReport();
    expect(pending.pendingInstallmentCount).toBe(0);

    const audits = await gymService.getAuditLogs();
    expect(audits.some((a) => a.action === 'DELETE' && a.entityType === 'MEMBER')).toBe(true);
    expect(audits.some((a) => a.action === 'PAYMENT_REVERSED')).toBe(true);
  });

  it('generates valid Excel and PDF export blobs in the browser', async () => {
    await ensureInitialized('2026-03-01');
    const member = await gymService.createMember(
      {
        fullName: 'Meera Nair',
        mobileNumber: '9111122222',
        areaAddress: 'Lake View',
        joiningDate: '2026-03-01',
        monthlyFee: 1000,
      },
      '2026-03-01'
    );
    const details = await gymService.getMemberDetails(member.id);
    await gymService.recordPayment({
      installmentId: details.unpaidInstallments[0].id,
      amount: 1000,
      paymentDate: '2026-03-02',
      paymentMethod: 'UPI',
      upiReference: 'UPI999',
    });

    const [gym, history, collection, paidUnpaid, pending] = await Promise.all([
      gymService.getSettings(),
      gymService.getPaymentHistory(),
      gymService.getCollectionReport({ month: 3, year: 2026 }),
      gymService.getPaidUnpaidReport({ month: 3, year: 2026 }),
      gymService.getPendingReport(),
    ]);

    expect(exportPaymentHistoryExcel(gym, history).size).toBeGreaterThan(500);
    expect(exportCollectionPdf(gym, collection).size).toBeGreaterThan(500);
    expect(exportPaidUnpaidExcel(gym, paidUnpaid).size).toBeGreaterThan(500);
    expect(exportPendingPdf(gym, pending).size).toBeGreaterThan(500);
  });
});
