import {
  STORES,
  deleteRecord,
  enqueueWrite,
  getAll,
  getById,
  insertRecord,
  putRecord,
  resetConnectionForTest,
} from './localDb';
import {
  minusDays,
  plusMonths,
  todayISO,
  yearMonthBounds,
} from './dateUtils';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

let initPromise = null;
let lastCatchUpDate = null;
let rolloverIntervalId = null;

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function normalizeMoney(val) {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

function extractMaxFromText(text) {
  if (!text || typeof text !== 'string') return 0;
  let max = 0;
  const regex = /AG(\d+)/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const n = parseInt(match[1], 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return max;
}

async function computeNextMemberCode() {
  const [members, installments, payments, audits] = await Promise.all([
    getAll(STORES.MEMBERS),
    getAll(STORES.INSTALLMENTS),
    getAll(STORES.PAYMENTS),
    getAll(STORES.AUDIT_LOGS),
  ]);

  let max = 0;
  for (const m of members) max = Math.max(max, extractMaxFromText(m.memberCode));
  for (const i of installments) max = Math.max(max, extractMaxFromText(i.memberCodeSnapshot));
  for (const p of payments) max = Math.max(max, extractMaxFromText(p.memberCodeSnapshot));
  for (const a of audits) {
    if (a.entityType === 'MEMBER') {
      max = Math.max(max, extractMaxFromText(a.oldValue));
      max = Math.max(max, extractMaxFromText(a.newValue));
    }
  }
  return `AG${String(max + 1).padStart(3, '0')}`;
}

export function computePeriodStart(anchorDate, cycleIndex) {
  return plusMonths(anchorDate, cycleIndex);
}

export function computePeriodEnd(anchorDate, cycleIndex) {
  return minusDays(plusMonths(anchorDate, cycleIndex + 1), 1);
}

async function appendAuditLog(entityType, entityId, action, reason, oldValue, newValue) {
  await insertRecord(STORES.AUDIT_LOGS, {
    entityType,
    entityId: entityId ?? null,
    action,
    reason: reason ?? null,
    oldValue: oldValue != null ? (typeof oldValue === 'string' ? oldValue : JSON.stringify(oldValue)) : null,
    newValue: newValue != null ? (typeof newValue === 'string' ? newValue : JSON.stringify(newValue)) : null,
    createdAt: new Date().toISOString(),
  });
}

function memberSnapshot(member) {
  return {
    id: member.id,
    memberCode: member.memberCode,
    fullName: member.fullName,
    mobileNumber: member.mobileNumber,
    areaAddress: member.areaAddress,
    joiningDate: member.joiningDate,
    billingAnchorDate: member.billingAnchorDate,
    billingCycleIndex: member.billingCycleIndex,
    monthlyFee: member.monthlyFee,
    status: member.status,
    deactivatedAt: member.deactivatedAt ?? null,
  };
}

function paymentSnapshot(payment) {
  return {
    id: payment.id,
    installmentId: payment.installmentId,
    memberCode: payment.memberCodeSnapshot,
    memberName: payment.memberNameSnapshot,
    amount: payment.amount,
    paymentDate: payment.paymentDate,
    paymentMethod: payment.paymentMethod,
    upiReference: payment.upiReference ?? null,
    status: payment.status,
    reversalReason: payment.reversalReason ?? null,
  };
}

async function createInstallmentIfAbsent(member, cycleIndex) {
  const periodStart = computePeriodStart(member.billingAnchorDate, cycleIndex);
  const allInstallments = await getAll(STORES.INSTALLMENTS);
  const exists = allInstallments.some(
    (inst) => inst.memberId === member.id && inst.periodStart === periodStart
  );
  if (exists) return;

  const nowIso = new Date().toISOString();
  const periodEnd = computePeriodEnd(member.billingAnchorDate, cycleIndex);
  await insertRecord(STORES.INSTALLMENTS, {
    memberId: member.id,
    memberCodeSnapshot: member.memberCode,
    memberNameSnapshot: member.fullName,
    periodStart,
    periodEnd,
    dueDate: periodStart,
    amount: normalizeMoney(member.monthlyFee),
    status: 'UNPAID',
    createdAt: nowIso,
    updatedAt: nowIso,
  });
}

export async function catchUpMemberInstallments(member, asOfDate) {
  if (member.status !== 'ACTIVE') return member;

  let index = member.billingCycleIndex ?? 0;
  while (true) {
    const periodStart = computePeriodStart(member.billingAnchorDate, index);
    if (periodStart > asOfDate) break;
    await createInstallmentIfAbsent(member, index);
    index += 1;
  }

  if (index !== (member.billingCycleIndex ?? 0)) {
    const updated = {
      ...member,
      billingCycleIndex: index,
      updatedAt: new Date().toISOString(),
    };
    return putRecord(STORES.MEMBERS, updated);
  }
  return member;
}

async function createInitialInstallmentsForNewMember(member, asOfDate) {
  if (member.billingAnchorDate > asOfDate) {
    await createInstallmentIfAbsent(member, 0);
    return putRecord(STORES.MEMBERS, {
      ...member,
      billingCycleIndex: 1,
      updatedAt: new Date().toISOString(),
    });
  }
  return catchUpMemberInstallments(member, asOfDate);
}

export async function runBillingForAllActiveMembers(asOfDate = todayISO()) {
  return enqueueWrite(async () => {
    const members = await getAll(STORES.MEMBERS);
    for (const member of members) {
      if (member.status === 'ACTIVE') {
        await catchUpMemberInstallments(member, asOfDate);
      }
    }
    lastCatchUpDate = asOfDate;
  });
}

function startRolloverWatcher() {
  if (typeof window === 'undefined' || rolloverIntervalId != null) return;
  rolloverIntervalId = window.setInterval(() => {
    const current = todayISO();
    if (lastCatchUpDate && current > lastCatchUpDate) {
      runBillingForAllActiveMembers(current).catch(() => {});
    }
  }, 60_000);
}

export async function ensureInitialized(asOfDate = todayISO()) {
  if (!initPromise) {
    initPromise = enqueueWrite(async () => {
      const admins = await getAll(STORES.ADMIN);
      if (admins.length === 0) {
        const passwordHash = await sha256Hex('arnold_strong_gym:Admin@123');
        await insertRecord(STORES.ADMIN, {
          username: 'admin',
          passwordHash,
          updatedAt: new Date().toISOString(),
        });
      }

      const existingSettings = await getById(STORES.SETTINGS, 1);
      if (!existingSettings) {
        await putRecord(STORES.SETTINGS, {
          id: 1,
          gymName: 'Arnold Strong Gym',
          address: 'Main Road, Fitness Hub',
          contactNumber: '9876543210',
          defaultMonthlyFee: 1000,
          defaultTheme: 'DARK',
          defaultDashboardFilter: 'CURRENT_MONTH',
          updatedAt: new Date().toISOString(),
        });
      }

      const members = await getAll(STORES.MEMBERS);
      for (const member of members) {
        if (member.status === 'ACTIVE') {
          await catchUpMemberInstallments(member, asOfDate);
        }
      }
      lastCatchUpDate = asOfDate;
      startRolloverWatcher();
    });
  }
  await initPromise;
}

export async function resetEngineForTest() {
  initPromise = null;
  lastCatchUpDate = null;
  if (rolloverIntervalId != null && typeof window !== 'undefined') {
    window.clearInterval(rolloverIntervalId);
    rolloverIntervalId = null;
  }
  await resetConnectionForTest();
}

function buildMemberMap(members) {
  const map = new Map();
  for (const m of members) map.set(m.id, m);
  return map;
}

function buildInstallmentMap(installments) {
  const map = new Map();
  for (const i of installments) map.set(i.id, i);
  return map;
}

function toInstallmentResponse(inst, memberMap, oldestUnpaid) {
  const member = inst.memberId != null ? memberMap.get(inst.memberId) : null;
  return {
    id: inst.id,
    memberId: member ? member.id : null,
    memberCode: inst.memberCodeSnapshot,
    memberName: inst.memberNameSnapshot,
    mobileNumber: member ? member.mobileNumber : null,
    periodStart: inst.periodStart,
    periodEnd: inst.periodEnd,
    dueDate: inst.dueDate,
    amount: normalizeMoney(inst.amount),
    status: inst.status,
    oldestUnpaidForMember: Boolean(oldestUnpaid),
  };
}

function toPaymentResponse(payment, memberMap, installmentMap) {
  const member = payment.memberId != null ? memberMap.get(payment.memberId) : null;
  const inst = installmentMap.get(payment.installmentId);
  return {
    id: payment.id,
    installmentId: payment.installmentId,
    memberId: member ? member.id : null,
    memberCode: payment.memberCodeSnapshot,
    memberName: payment.memberNameSnapshot,
    mobileNumber: member ? member.mobileNumber : null,
    periodStart: inst ? inst.periodStart : null,
    periodEnd: inst ? inst.periodEnd : null,
    amount: normalizeMoney(payment.amount),
    paymentDate: payment.paymentDate,
    paymentMethod: payment.paymentMethod,
    upiReference: payment.upiReference ?? null,
    status: payment.status,
    reversalReason: payment.reversalReason ?? null,
    reversedAt: payment.reversedAt ?? null,
    createdAt: payment.createdAt,
  };
}

function toMemberResponse(member, allInstallments) {
  const unpaid = allInstallments.filter(
    (i) => i.memberId === member.id && i.status === 'UNPAID'
  );
  const totalPendingAmount = unpaid.reduce((sum, i) => sum + normalizeMoney(i.amount), 0);
  const nextDueDate =
    member.status === 'ACTIVE'
      ? computePeriodStart(member.billingAnchorDate, member.billingCycleIndex ?? 0)
      : null;

  return {
    id: member.id,
    memberCode: member.memberCode,
    fullName: member.fullName,
    mobileNumber: member.mobileNumber,
    areaAddress: member.areaAddress,
    joiningDate: member.joiningDate,
    billingAnchorDate: member.billingAnchorDate,
    billingCycleIndex: member.billingCycleIndex,
    monthlyFee: normalizeMoney(member.monthlyFee),
    status: member.status,
    deactivatedAt: member.deactivatedAt ?? null,
    nextDueDate,
    unpaidCount: unpaid.length,
    totalPendingAmount: normalizeMoney(totalPendingAmount),
  };
}

function sortInstallmentsAsc(list) {
  return [...list].sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id
  );
}

function sortPaymentsDesc(list) {
  return [...list].sort(
    (a, b) =>
      b.paymentDate.localeCompare(a.paymentDate) ||
      String(b.createdAt).localeCompare(String(a.createdAt)) ||
      b.id - a.id
  );
}

export const gymService = {
  async login({ username, password }) {
    await ensureInitialized();
    const admins = await getAll(STORES.ADMIN);
    const uname = String(username || '').trim();
    const admin = admins.find((a) => a.username === uname);
    if (!admin) {
      throw new HttpError(401, 'Invalid username or password');
    }
    const candidateHash = await sha256Hex(`arnold_strong_gym:${String(password || '')}`);
    if (candidateHash !== admin.passwordHash) {
      throw new HttpError(401, 'Invalid username or password');
    }
    const payload = btoa(
      JSON.stringify({ sub: admin.username, iat: Date.now() })
    );
    return {
      token: `local-session.${payload}`,
      username: admin.username,
    };
  },

  async getSettings() {
    await ensureInitialized();
    return getById(STORES.SETTINGS, 1);
  },

  async getNextMemberCode() {
    await ensureInitialized();
    const nextMemberCode = await computeNextMemberCode();
    return { nextMemberCode };
  },

  async listMembers({ search, status } = {}) {
    await ensureInitialized();
    const [members, installments] = await Promise.all([
      getAll(STORES.MEMBERS),
      getAll(STORES.INSTALLMENTS),
    ]);
    const query = String(search || '').trim().toLowerCase();

    return members
      .slice()
      .sort((a, b) => a.fullName.localeCompare(b.fullName, undefined, { sensitivity: 'base' }))
      .filter((m) => !status || status === 'ALL' || m.status === status)
      .filter(
        (m) =>
          !query ||
          m.fullName.toLowerCase().includes(query) ||
          m.mobileNumber.toLowerCase().includes(query) ||
          m.memberCode.toLowerCase().includes(query)
      )
      .map((m) => toMemberResponse(m, installments));
  },

  async createMember(request, asOfDate = todayISO()) {
    await ensureInitialized(asOfDate);
    const fullName = String(request?.fullName || '').trim();
    const mobileNumber = String(request?.mobileNumber || '').trim();
    const areaAddress = String(request?.areaAddress || '').trim();
    const joiningDate = String(request?.joiningDate || '').trim();
    const monthlyFee = normalizeMoney(request?.monthlyFee);

    if (!fullName) throw new HttpError(400, 'Full Name is required');
    if (!/^\d{10}$/.test(mobileNumber)) {
      throw new HttpError(400, 'Phone must be strictly 10 numeric digits');
    }
    if (!areaAddress) throw new HttpError(400, 'Area / Address is required');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(joiningDate)) {
      throw new HttpError(400, 'Valid Joining Date is required');
    }
    if (monthlyFee <= 0) throw new HttpError(400, 'Monthly Fee must be positive');

    return enqueueWrite(async () => {
      const nowIso = new Date().toISOString();
      const memberCode = await computeNextMemberCode();
      const inserted = await insertRecord(STORES.MEMBERS, {
        memberCode,
        fullName,
        mobileNumber,
        areaAddress,
        joiningDate,
        billingAnchorDate: joiningDate,
        billingCycleIndex: 0,
        monthlyFee,
        status: 'ACTIVE',
        deactivatedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      const updatedMember = await createInitialInstallmentsForNewMember(inserted, asOfDate);
      await appendAuditLog('MEMBER', updatedMember.id, 'CREATE', null, null, memberSnapshot(updatedMember));

      const installments = await getAll(STORES.INSTALLMENTS);
      return toMemberResponse(updatedMember, installments);
    });
  },

  async getMemberDetails(id) {
    await ensureInitialized();
    const numId = Number(id);
    const member = await getById(STORES.MEMBERS, numId);
    if (!member) {
      throw new HttpError(404, `Member not found with id: ${id}`);
    }

    const [members, allInstallments, allPayments] = await Promise.all([
      getAll(STORES.MEMBERS),
      getAll(STORES.INSTALLMENTS),
      getAll(STORES.PAYMENTS),
    ]);
    const memberMap = buildMemberMap(members);
    const installmentMap = buildInstallmentMap(allInstallments);

    const memberInsts = sortInstallmentsAsc(
      allInstallments.filter((i) => i.memberId === numId)
    );
    const firstUnpaid = memberInsts.find((i) => i.status === 'UNPAID');
    const oldestUnpaidId = firstUnpaid ? firstUnpaid.id : null;

    const mappedAll = memberInsts.map((i) =>
      toInstallmentResponse(i, memberMap, i.id === oldestUnpaidId)
    );
    const unpaidInstallments = mappedAll.filter((i) => i.status === 'UNPAID');
    const currentInstallment =
      unpaidInstallments[0] ||
      (mappedAll.length > 0 ? mappedAll[mappedAll.length - 1] : null);

    const nextDueDate =
      member.status === 'ACTIVE'
        ? computePeriodStart(member.billingAnchorDate, member.billingCycleIndex ?? 0)
        : null;

    const totalPendingAmount = normalizeMoney(
      unpaidInstallments.reduce((sum, i) => sum + i.amount, 0)
    );
    const overallPaymentStatus = unpaidInstallments.length === 0 ? 'PAID' : 'UNPAID';

    const paymentHistory = sortPaymentsDesc(
      allPayments.filter((p) => p.memberId === numId)
    ).map((p) => toPaymentResponse(p, memberMap, installmentMap));

    return {
      id: member.id,
      memberCode: member.memberCode,
      fullName: member.fullName,
      mobileNumber: member.mobileNumber,
      areaAddress: member.areaAddress,
      joiningDate: member.joiningDate,
      billingAnchorDate: member.billingAnchorDate,
      billingCycleIndex: member.billingCycleIndex,
      monthlyFee: normalizeMoney(member.monthlyFee),
      status: member.status,
      deactivatedAt: member.deactivatedAt ?? null,
      currentInstallment,
      nextDueDate,
      overallPaymentStatus,
      totalPendingAmount,
      unpaidInstallments,
      allInstallments: mappedAll,
      paymentHistory,
    };
  },

  async updateMember(id, request) {
    await ensureInitialized();
    const numId = Number(id);
    const fullName = String(request?.fullName || '').trim();
    const mobileNumber = String(request?.mobileNumber || '').trim();
    const areaAddress = String(request?.areaAddress || '').trim();
    const monthlyFee = normalizeMoney(request?.monthlyFee);

    if (!fullName) throw new HttpError(400, 'Full Name is required');
    if (!/^\d{10}$/.test(mobileNumber)) {
      throw new HttpError(400, 'Phone must be strictly 10 numeric digits');
    }
    if (!areaAddress) throw new HttpError(400, 'Area / Address is required');
    if (monthlyFee <= 0) throw new HttpError(400, 'Monthly Fee must be positive');

    return enqueueWrite(async () => {
      const existing = await getById(STORES.MEMBERS, numId);
      if (!existing) throw new HttpError(404, `Member not found with id: ${id}`);

      const oldSnap = memberSnapshot(existing);
      const updated = await putRecord(STORES.MEMBERS, {
        ...existing,
        fullName,
        mobileNumber,
        areaAddress,
        monthlyFee,
        updatedAt: new Date().toISOString(),
      });
      await appendAuditLog('MEMBER', updated.id, 'UPDATE', null, oldSnap, memberSnapshot(updated));

      const installments = await getAll(STORES.INSTALLMENTS);
      return toMemberResponse(updated, installments);
    });
  },

  async deactivateMember(id, date = todayISO()) {
    await ensureInitialized();
    const numId = Number(id);
    return enqueueWrite(async () => {
      const existing = await getById(STORES.MEMBERS, numId);
      if (!existing) throw new HttpError(404, `Member not found with id: ${id}`);
      if (existing.status === 'INACTIVE') {
        throw new HttpError(400, 'Member is already inactive');
      }

      const oldSnap = memberSnapshot(existing);
      const updated = await putRecord(STORES.MEMBERS, {
        ...existing,
        status: 'INACTIVE',
        deactivatedAt: date,
        updatedAt: new Date().toISOString(),
      });
      await appendAuditLog('MEMBER', updated.id, 'DEACTIVATE', null, oldSnap, memberSnapshot(updated));

      const installments = await getAll(STORES.INSTALLMENTS);
      return toMemberResponse(updated, installments);
    });
  },

  async reactivateMember(id, reactivationDate = todayISO()) {
    await ensureInitialized();
    const numId = Number(id);
    return enqueueWrite(async () => {
      const existing = await getById(STORES.MEMBERS, numId);
      if (!existing) throw new HttpError(404, `Member not found with id: ${id}`);
      if (existing.status === 'ACTIVE') {
        throw new HttpError(400, 'Member is already active');
      }

      const oldSnap = memberSnapshot(existing);
      const reactivated = await putRecord(STORES.MEMBERS, {
        ...existing,
        status: 'ACTIVE',
        deactivatedAt: null,
        billingAnchorDate: reactivationDate,
        billingCycleIndex: 0,
        updatedAt: new Date().toISOString(),
      });

      const finalMember = await catchUpMemberInstallments(reactivated, reactivationDate);
      await appendAuditLog(
        'MEMBER',
        finalMember.id,
        'REACTIVATE',
        null,
        oldSnap,
        memberSnapshot(finalMember)
      );

      const installments = await getAll(STORES.INSTALLMENTS);
      return toMemberResponse(finalMember, installments);
    });
  },

  async deleteMember(id) {
    await ensureInitialized();
    const numId = Number(id);
    return enqueueWrite(async () => {
      const existing = await getById(STORES.MEMBERS, numId);
      if (!existing) throw new HttpError(404, `Member not found with id: ${id}`);

      const oldSnap = memberSnapshot(existing);
      const [allInstallments, allPayments] = await Promise.all([
        getAll(STORES.INSTALLMENTS),
        getAll(STORES.PAYMENTS),
      ]);

      const memberInstallments = allInstallments.filter((i) => i.memberId === numId);
      for (const inst of memberInstallments) {
        const hasAnyPayment = allPayments.some((p) => p.installmentId === inst.id);
        if (inst.status === 'UNPAID' && !hasAnyPayment) {
          await deleteRecord(STORES.INSTALLMENTS, inst.id);
        } else {
          await putRecord(STORES.INSTALLMENTS, { ...inst, memberId: null });
        }
      }

      const memberPayments = allPayments.filter((p) => p.memberId === numId);
      for (const p of memberPayments) {
        await putRecord(STORES.PAYMENTS, { ...p, memberId: null });
      }

      await appendAuditLog(
        'MEMBER',
        existing.id,
        'DELETE',
        'Permanent member deletion',
        oldSnap,
        null
      );
      await deleteRecord(STORES.MEMBERS, numId);
    });
  },

  async getDashboard({ month, year, search, status } = {}) {
    await ensureInitialized();
    const now = new Date();
    const m = Number(month) || now.getMonth() + 1;
    const y = Number(year) || now.getFullYear();
    const { start, end } = yearMonthBounds(y, m);

    const [members, allInstallments, allPayments] = await Promise.all([
      getAll(STORES.MEMBERS),
      getAll(STORES.INSTALLMENTS),
      getAll(STORES.PAYMENTS),
    ]);
    const memberMap = buildMemberMap(members);

    const totalActiveMembers = members.filter((mbr) => mbr.status === 'ACTIVE').length;
    const monthInstallments = sortInstallmentsAsc(
      allInstallments.filter((i) => i.dueDate >= start && i.dueDate <= end)
    );
    const paidInstallments = monthInstallments.filter((i) => i.status === 'PAID').length;
    const unpaidInstallments = monthInstallments.filter((i) => i.status === 'UNPAID').length;

    const monthCollection = normalizeMoney(
      allPayments
        .filter(
          (p) =>
            p.status === 'SUCCESS' &&
            p.paymentDate >= start &&
            p.paymentDate <= end
        )
        .reduce((sum, p) => sum + normalizeMoney(p.amount), 0)
    );

    const allUnpaid = sortInstallmentsAsc(allInstallments.filter((i) => i.status === 'UNPAID'));
    const totalPendingAmount = normalizeMoney(
      allUnpaid.reduce((sum, i) => sum + normalizeMoney(i.amount), 0)
    );

    const oldestUnpaidByMember = new Map();
    for (const inst of allUnpaid) {
      if (!oldestUnpaidByMember.has(inst.memberCodeSnapshot)) {
        oldestUnpaidByMember.set(inst.memberCodeSnapshot, inst.id);
      }
    }

    const query = String(search || '').trim().toLowerCase();
    const statusFilter = status && status !== 'ALL' ? status : null;

    const rows = monthInstallments
      .filter((i) => !statusFilter || i.status === statusFilter)
      .filter((i) => {
        if (!query) return true;
        const member = i.memberId != null ? memberMap.get(i.memberId) : null;
        const mobile = member ? member.mobileNumber.toLowerCase() : '';
        return (
          i.memberNameSnapshot.toLowerCase().includes(query) ||
          i.memberCodeSnapshot.toLowerCase().includes(query) ||
          mobile.includes(query)
        );
      })
      .map((i) =>
        toInstallmentResponse(
          i,
          memberMap,
          i.status === 'UNPAID' &&
            oldestUnpaidByMember.get(i.memberCodeSnapshot) === i.id
        )
      );

    return {
      month: m,
      year: y,
      totalActiveMembers,
      paidInstallments,
      unpaidInstallments,
      monthCollection,
      totalPendingAmount,
      installments: rows,
    };
  },

  async listInstallments({ search, status, month, year } = {}) {
    await ensureInitialized();
    const [members, allInstallments] = await Promise.all([
      getAll(STORES.MEMBERS),
      getAll(STORES.INSTALLMENTS),
    ]);
    const memberMap = buildMemberMap(members);

    let list = sortInstallmentsAsc(allInstallments);
    if (month && year) {
      const { start, end } = yearMonthBounds(year, month);
      list = list.filter((i) => i.dueDate >= start && i.dueDate <= end);
    }

    const allUnpaid = sortInstallmentsAsc(allInstallments.filter((i) => i.status === 'UNPAID'));
    const oldestUnpaidByCode = new Map();
    for (const inst of allUnpaid) {
      if (!oldestUnpaidByCode.has(inst.memberCodeSnapshot)) {
        oldestUnpaidByCode.set(inst.memberCodeSnapshot, inst.id);
      }
    }

    const statusFilter = status && status !== 'ALL' ? status : null;
    const query = String(search || '').trim().toLowerCase();

    return list
      .filter((i) => !statusFilter || i.status === statusFilter)
      .filter((i) => {
        if (!query) return true;
        const member = i.memberId != null ? memberMap.get(i.memberId) : null;
        const mobile = member ? member.mobileNumber.toLowerCase() : '';
        return (
          i.memberNameSnapshot.toLowerCase().includes(query) ||
          i.memberCodeSnapshot.toLowerCase().includes(query) ||
          mobile.includes(query)
        );
      })
      .map((i) =>
        toInstallmentResponse(
          i,
          memberMap,
          i.status === 'UNPAID' &&
            oldestUnpaidByCode.get(i.memberCodeSnapshot) === i.id
        )
      );
  },

  async recordPayment(request) {
    await ensureInitialized();
    const installmentId = Number(request?.installmentId);
    const paymentDate = String(request?.paymentDate || '').trim();
    const paymentMethod = String(request?.paymentMethod || '').toUpperCase();
    const upiReference = request?.upiReference ? String(request.upiReference).trim() : null;

    if (!['CASH', 'UPI'].includes(paymentMethod)) {
      throw new HttpError(400, 'Payment method must be CASH or UPI');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(paymentDate)) {
      throw new HttpError(400, 'Valid payment date is required');
    }

    return enqueueWrite(async () => {
      const installment = await getById(STORES.INSTALLMENTS, installmentId);
      if (!installment) {
        throw new HttpError(404, `Installment not found with id: ${installmentId}`);
      }
      const allPayments = await getAll(STORES.PAYMENTS);
      const alreadyPaid =
        installment.status === 'PAID' ||
        allPayments.some((p) => p.installmentId === installmentId && p.status === 'SUCCESS');
      if (alreadyPaid) {
        throw new HttpError(400, 'This installment is already paid');
      }

      if (
        request?.amount != null &&
        normalizeMoney(request.amount) !== normalizeMoney(installment.amount)
      ) {
        throw new HttpError(
          400,
          `Partial or mismatched payments are not allowed. Exact amount required: ${installment.amount}`
        );
      }

      const nowIso = new Date().toISOString();
      const payment = await insertRecord(STORES.PAYMENTS, {
        installmentId: installment.id,
        memberId: installment.memberId ?? null,
        memberCodeSnapshot: installment.memberCodeSnapshot,
        memberNameSnapshot: installment.memberNameSnapshot,
        amount: normalizeMoney(installment.amount),
        paymentDate,
        paymentMethod,
        upiReference: paymentMethod === 'UPI' && upiReference ? upiReference : null,
        status: 'SUCCESS',
        reversalReason: null,
        reversedAt: null,
        createdAt: nowIso,
      });

      const updatedInst = await putRecord(STORES.INSTALLMENTS, {
        ...installment,
        status: 'PAID',
        updatedAt: nowIso,
      });

      await appendAuditLog(
        'PAYMENT',
        payment.id,
        'PAYMENT_RECORDED',
        null,
        null,
        paymentSnapshot(payment)
      );

      const members = await getAll(STORES.MEMBERS);
      return toPaymentResponse(
        payment,
        buildMemberMap(members),
        new Map([[updatedInst.id, updatedInst]])
      );
    });
  },

  async getPaymentHistory({
    search,
    method,
    fromDate,
    toDate,
    billingMonth,
    billingYear,
    month,
    year,
  } = {}) {
    await ensureInitialized();
    const [members, allInstallments, allPayments] = await Promise.all([
      getAll(STORES.MEMBERS),
      getAll(STORES.INSTALLMENTS),
      getAll(STORES.PAYMENTS),
    ]);

    const memberMap = buildMemberMap(members);
    const installmentMap = buildInstallmentMap(allInstallments);

    const effectiveMonth = billingMonth || month;
    const effectiveYear = billingYear || year;
    const billingRange =
      effectiveMonth && effectiveYear ? yearMonthBounds(effectiveYear, effectiveMonth) : null;
    const methodFilter = method && method !== 'ALL' ? method : null;
    const query = String(search || '').trim().toLowerCase();

    return sortPaymentsDesc(allPayments)
      .filter((p) => !methodFilter || p.paymentMethod === methodFilter)
      .filter((p) => !fromDate || p.paymentDate >= fromDate)
      .filter((p) => !toDate || p.paymentDate <= toDate)
      .filter((p) => {
        if (!billingRange) return true;
        const inst = installmentMap.get(p.installmentId);
        if (!inst) return false;
        return inst.dueDate >= billingRange.start && inst.dueDate <= billingRange.end;
      })
      .filter((p) => {
        if (!query) return true;
        const member = p.memberId != null ? memberMap.get(p.memberId) : null;
        const mobile = member ? member.mobileNumber.toLowerCase() : '';
        const upi = p.upiReference ? p.upiReference.toLowerCase() : '';
        return (
          p.memberNameSnapshot.toLowerCase().includes(query) ||
          p.memberCodeSnapshot.toLowerCase().includes(query) ||
          mobile.includes(query) ||
          upi.includes(query)
        );
      })
      .map((p) => toPaymentResponse(p, memberMap, installmentMap));
  },

  async reversePayment(paymentId, request) {
    await ensureInitialized();
    const numId = Number(paymentId);
    const reason = String(request?.reason || '').trim();
    if (!reason) {
      throw new HttpError(400, 'Reversal reason is mandatory');
    }

    return enqueueWrite(async () => {
      const payment = await getById(STORES.PAYMENTS, numId);
      if (!payment) {
        throw new HttpError(404, `Payment not found with id: ${paymentId}`);
      }
      if (payment.status === 'REVERSED') {
        throw new HttpError(400, 'Payment is already reversed');
      }

      const oldSnap = paymentSnapshot(payment);
      const nowIso = new Date().toISOString();
      const updatedPayment = await putRecord(STORES.PAYMENTS, {
        ...payment,
        status: 'REVERSED',
        reversalReason: reason,
        reversedAt: nowIso,
      });

      const installment = await getById(STORES.INSTALLMENTS, payment.installmentId);
      if (installment) {
        await putRecord(STORES.INSTALLMENTS, {
          ...installment,
          status: 'UNPAID',
          updatedAt: nowIso,
        });
      }

      await appendAuditLog(
        'PAYMENT',
        updatedPayment.id,
        'PAYMENT_REVERSED',
        reason,
        oldSnap,
        paymentSnapshot(updatedPayment)
      );

      const [members, allInstallments] = await Promise.all([
        getAll(STORES.MEMBERS),
        getAll(STORES.INSTALLMENTS),
      ]);
      return toPaymentResponse(
        updatedPayment,
        buildMemberMap(members),
        buildInstallmentMap(allInstallments)
      );
    });
  },

  async getCollectionReport({ month, year } = {}) {
    await ensureInitialized();
    const now = new Date();
    const m = Number(month) || now.getMonth() + 1;
    const y = Number(year) || now.getFullYear();
    const { start, end } = yearMonthBounds(y, m);

    const [members, allInstallments, allPayments] = await Promise.all([
      getAll(STORES.MEMBERS),
      getAll(STORES.INSTALLMENTS),
      getAll(STORES.PAYMENTS),
    ]);
    const memberMap = buildMemberMap(members);
    const installmentMap = buildInstallmentMap(allInstallments);

    const filtered = sortPaymentsDesc(
      allPayments.filter(
        (p) => p.status === 'SUCCESS' && p.paymentDate >= start && p.paymentDate <= end
      )
    );

    let totalAmount = 0;
    let cashAmount = 0;
    let cashCount = 0;
    let upiAmount = 0;
    let upiCount = 0;

    for (const p of filtered) {
      const amt = normalizeMoney(p.amount);
      totalAmount += amt;
      if (p.paymentMethod === 'CASH') {
        cashAmount += amt;
        cashCount += 1;
      } else if (p.paymentMethod === 'UPI') {
        upiAmount += amt;
        upiCount += 1;
      }
    }

    return {
      month: m,
      year: y,
      totalAmount: normalizeMoney(totalAmount),
      transactionCount: filtered.length,
      cashAmount: normalizeMoney(cashAmount),
      cashCount,
      upiAmount: normalizeMoney(upiAmount),
      upiCount,
      transactions: filtered.map((p) => toPaymentResponse(p, memberMap, installmentMap)),
    };
  },

  async getPaidUnpaidReport({ month, year } = {}) {
    await ensureInitialized();
    const now = new Date();
    const m = Number(month) || now.getMonth() + 1;
    const y = Number(year) || now.getFullYear();
    const { start, end } = yearMonthBounds(y, m);

    const [members, allInstallments] = await Promise.all([
      getAll(STORES.MEMBERS),
      getAll(STORES.INSTALLMENTS),
    ]);
    const memberMap = buildMemberMap(members);

    const list = sortInstallmentsAsc(
      allInstallments.filter((i) => i.dueDate >= start && i.dueDate <= end)
    );

    let paidCount = 0;
    let unpaidCount = 0;
    let paidAmount = 0;
    let unpaidAmount = 0;

    for (const inst of list) {
      const amt = normalizeMoney(inst.amount);
      if (inst.status === 'PAID') {
        paidCount += 1;
        paidAmount += amt;
      } else {
        unpaidCount += 1;
        unpaidAmount += amt;
      }
    }

    return {
      month: m,
      year: y,
      totalCount: list.length,
      paidCount,
      unpaidCount,
      paidAmount: normalizeMoney(paidAmount),
      unpaidAmount: normalizeMoney(unpaidAmount),
      installments: list.map((i) => toInstallmentResponse(i, memberMap, false)),
    };
  },

  async getPendingReport() {
    await ensureInitialized();
    const [members, allInstallments] = await Promise.all([
      getAll(STORES.MEMBERS),
      getAll(STORES.INSTALLMENTS),
    ]);
    const memberMap = buildMemberMap(members);
    const unpaid = sortInstallmentsAsc(allInstallments.filter((i) => i.status === 'UNPAID'));

    const oldestByCode = new Map();
    const memberCodes = new Set();
    let totalPending = 0;

    for (const inst of unpaid) {
      if (!oldestByCode.has(inst.memberCodeSnapshot)) {
        oldestByCode.set(inst.memberCodeSnapshot, inst.id);
      }
      memberCodes.add(inst.memberCodeSnapshot);
      totalPending += normalizeMoney(inst.amount);
    }

    return {
      pendingInstallmentCount: unpaid.length,
      pendingMemberCount: memberCodes.size,
      totalPendingAmount: normalizeMoney(totalPending),
      unpaidInstallments: unpaid.map((i) =>
        toInstallmentResponse(
          i,
          memberMap,
          oldestByCode.get(i.memberCodeSnapshot) === i.id
        )
      ),
    };
  },

  async getAuditLogs() {
    await ensureInitialized();
    return getAll(STORES.AUDIT_LOGS);
  },
};
