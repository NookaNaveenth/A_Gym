import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  MapPin,
  Phone,
  Power,
  X,
} from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import PaymentConfirmationModal from '../../components/admin/PaymentConfirmationModal';
import apiClient, { extractErrorMessage } from '../../api/client';
import { formatCurrency, formatDate, formatFullPeriod, formatPeriod } from '../../utils/formatters';

function getInitials(name) {
  if (!name) return 'M';
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}

export default function MemberDetailsPage() {
  const { id } = useParams();
  const [member, setMember] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [selectedInstallment, setSelectedInstallment] = useState(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: '',
    mobileNumber: '',
    areaAddress: '',
    monthlyFee: '',
  });
  const [toggleModalOpen, setToggleModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadMember = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get(`/members/${id}`);
      setMember(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load member details'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadMember();
  }, [loadMember]);

  const openEdit = () => {
    if (!member) return;
    setEditForm({
      fullName: member.fullName,
      mobileNumber: member.mobileNumber,
      areaAddress: member.areaAddress,
      monthlyFee: String(member.monthlyFee),
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiClient.put(`/members/${id}`, {
        fullName: editForm.fullName.trim(),
        mobileNumber: editForm.mobileNumber.trim(),
        areaAddress: editForm.areaAddress.trim(),
        monthlyFee: Number(editForm.monthlyFee),
      });
      setEditOpen(false);
      await loadMember();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update member'));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!member) return;
    setBusy(true);
    try {
      const endpoint =
        member.status === 'ACTIVE' ? `/members/${id}/deactivate` : `/members/${id}/reactivate`;
      await apiClient.post(endpoint);
      setToggleModalOpen(false);
      await loadMember();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update status'));
    } finally {
      setBusy(false);
    }
  };

  const firstUnpaid = member?.unpaidInstallments?.[0] || null;
  const visibleHistory = showAllHistory
    ? member?.paymentHistory || []
    : (member?.paymentHistory || []).slice(0, 5);

  return (
    <AdminLayout
      title={member ? member.fullName : 'Member Details'}
      subtitle={member ? `Customer ID: ${member.memberCode}` : 'Loading profile...'}
      actions={
        <Link
          to="/members"
          className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Members
        </Link>
      }
    >
      {error && (
        <div className="rounded-xl border border-gray-300 bg-gray-100 px-4 py-2.5 text-xs text-gray-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-xs text-gray-500 shadow-sm">
          Loading member profile...
        </div>
      ) : member ? (
        <>
          {/* Compact Profile Card */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-200">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#9E7B16] font-display text-base font-bold text-white shadow-sm">
                  {getInitials(member.fullName)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg sm:text-xl font-bold text-gray-900">
                      {member.fullName}
                    </h2>
                    <span className="rounded-md bg-[#FAF6EA] border border-[#E7D9A7] px-2 py-0.5 text-xs font-bold text-[#7A5D0D]">
                      {member.memberCode}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        member.status === 'ACTIVE'
                          ? 'border border-[#E7D9A7] bg-[#FAF6EA] text-[#7A5D0D]'
                          : 'border border-gray-300 bg-gray-100 text-gray-600'
                      }`}
                    >
                      {member.status}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-[#B58F22]" />
                      {member.mobileNumber}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#B58F22]" />
                      {member.areaAddress}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-[#B58F22]" />
                      Joined {formatDate(member.joiningDate)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openEdit}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-700 hover:border-[#C5A028] transition"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setToggleModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-700 hover:border-[#C5A028] transition"
                >
                  <Power className="h-3.5 w-3.5" />
                  {member.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                </button>
                {firstUnpaid && (
                  <button
                    type="button"
                    onClick={() => setSelectedInstallment(firstUnpaid)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B58F22] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:brightness-105 transition"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Mark Paid
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  Monthly Fee
                </span>
                <p className="mt-0.5 font-display text-lg font-bold text-[#9E7B16] tabular-nums">
                  {formatCurrency(member.monthlyFee)}
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  Current Cycle Due
                </span>
                <p className="mt-0.5 text-xs font-semibold text-gray-900">
                  {member.currentInstallment
                    ? `${formatDate(member.currentInstallment.dueDate)} (${member.currentInstallment.status})`
                    : '—'}
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  Next Due Date
                </span>
                <p className="mt-0.5 text-xs font-semibold text-gray-900">
                  {member.nextDueDate ? formatDate(member.nextDueDate) : 'Paused (Inactive)'}
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  Payment Status
                </span>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      member.overallPaymentStatus === 'PAID'
                        ? 'bg-[#FAF6EA] text-[#7A5D0D] border border-[#E7D9A7]'
                        : 'bg-gray-200 text-gray-800 border border-gray-300'
                    }`}
                  >
                    {member.overallPaymentStatus === 'PAID' ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {member.overallPaymentStatus}
                  </span>
                  {Number(member.totalPendingAmount) > 0 && (
                    <span className="text-xs font-semibold text-gray-700 tabular-nums">
                      ({formatCurrency(member.totalPendingAmount)})
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Side-by-side 12-Col Grid so entire page fits on 1 screen */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Unpaid Installments (5 cols) */}
            <div className="lg:col-span-5 rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
              <div className="border-b border-gray-200 px-4 py-3">
                <h3 className="font-display text-sm font-bold text-gray-900">
                  Unpaid Installments ({member.unpaidInstallments.length})
                </h3>
              </div>

              {member.unpaidInstallments.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs font-medium text-[#8A6A10]">
                  All installments for this member are currently PAID.
                </div>
              ) : (
                <div className="divide-y divide-gray-100 max-h-[calc(100vh-380px)] overflow-y-auto">
                  {member.unpaidInstallments.map((inst) => (
                    <div
                      key={inst.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#FAF6EA]/60 transition"
                    >
                      <div>
                        <span
                          title={formatFullPeriod(inst.periodStart, inst.periodEnd)}
                          className="text-xs font-semibold text-gray-900"
                        >
                          {formatPeriod(inst.periodStart, inst.periodEnd)}
                        </span>
                        <p className="mt-0.5 text-[11px] text-gray-500">
                          Due: {formatDate(inst.dueDate)} •{' '}
                          <strong className="text-gray-900 tabular-nums">
                            {formatCurrency(inst.amount)}
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedInstallment(inst)}
                        className="rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#B58F22] px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:brightness-105"
                      >
                        Mark Paid
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payment History (7 cols) */}
            <div className="lg:col-span-7 rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
              <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-gray-900">
                    Payment History ({member.paymentHistory.length})
                  </h3>
                </div>
                {member.paymentHistory.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllHistory((v) => !v)}
                    className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-semibold text-[#8A6A10] hover:bg-[#FAF6EA]"
                  >
                    {showAllHistory ? 'Show Latest 5' : `View All (${member.paymentHistory.length})`}
                  </button>
                )}
              </div>

              <div className="overflow-x-auto max-h-[calc(100vh-380px)] overflow-y-auto">
                <table className="w-full table-auto text-left text-[12.5px]">
                  <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                    <tr>
                      <th className="px-3.5 py-2.5 whitespace-nowrap">Billing Period</th>
                      <th className="px-3.5 py-2.5 whitespace-nowrap">Payment Date</th>
                      <th className="px-3.5 py-2.5 whitespace-nowrap">Method</th>
                      <th className="px-3.5 py-2.5 whitespace-nowrap">Amount</th>
                      <th className="px-3.5 py-2.5 whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {visibleHistory.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-xs text-gray-500">
                          No payment transactions recorded yet.
                        </td>
                      </tr>
                    ) : (
                      visibleHistory.map((p) => (
                        <tr
                          key={p.id}
                          className={`hover:bg-[#FAF6EA]/60 transition ${
                            p.status === 'REVERSED' ? 'opacity-60' : ''
                          }`}
                        >
                          <td
                            title={formatFullPeriod(p.periodStart, p.periodEnd)}
                            className="px-3.5 py-2.5 text-gray-800 whitespace-nowrap"
                          >
                            {formatPeriod(p.periodStart, p.periodEnd)}
                          </td>
                          <td className="px-3.5 py-2.5 text-gray-600 whitespace-nowrap">
                            {formatDate(p.paymentDate)}
                          </td>
                          <td className="px-3.5 py-2.5 text-gray-700 whitespace-nowrap">
                            {p.paymentMethod}
                          </td>
                          <td className="px-3.5 py-2.5 font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                            <span className={p.status === 'REVERSED' ? 'line-through' : ''}>
                              {formatCurrency(p.amount)}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                p.status === 'SUCCESS'
                                  ? 'border border-[#E7D9A7] bg-[#FAF6EA] text-[#7A5D0D]'
                                  : 'border border-gray-300 bg-gray-100 text-gray-600'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      ) : null}

      <PaymentConfirmationModal
        installment={selectedInstallment}
        isOpen={Boolean(selectedInstallment)}
        onClose={() => setSelectedInstallment(null)}
        onSuccess={loadMember}
      />

      {/* Edit Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 backdrop-blur-sm"
          onClick={() => setEditOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-200">
              <h3 className="font-display text-lg font-bold text-gray-900">Edit Member</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="text-gray-500 hover:text-gray-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs uppercase text-gray-600 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900"
                />
              </div>
              <div>
                <label className="block text-xs uppercase text-gray-600 mb-1">Phone</label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={editForm.mobileNumber}
                  onChange={(e) =>
                    setEditForm({ ...editForm, mobileNumber: e.target.value.replace(/\D/g, '') })
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900"
                />
              </div>
              <div>
                <label className="block text-xs uppercase text-gray-600 mb-1">Area / Address</label>
                <textarea
                  rows={2}
                  required
                  value={editForm.areaAddress}
                  onChange={(e) => setEditForm({ ...editForm, areaAddress: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs uppercase text-gray-600 mb-1">
                  Monthly Fee (₹)
                </label>
                <input
                  type="number"
                  min="100"
                  step="100"
                  required
                  value={editForm.monthlyFee}
                  onChange={(e) => setEditForm({ ...editForm, monthlyFee: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B58F22] px-5 py-2 text-sm font-bold text-white"
                >
                  {busy ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate/Reactivate Confirm */}
      {toggleModalOpen && member && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 backdrop-blur-sm"
          onClick={() => setToggleModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-gray-900">
              {member.status === 'ACTIVE' ? 'Deactivate Member?' : 'Reactivate Member?'}
            </h3>
            <p className="mt-3 text-sm text-gray-600">
              {member.status === 'ACTIVE'
                ? 'Pauses new installment generation starting today while preserving all existing PAID and UNPAID installments.'
                : 'Resets billing anchor to today and creates a fresh UNPAID installment starting today. Inactive months are never billed.'}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setToggleModalOpen(false)}
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleToggleStatus}
                className="rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B58F22] px-5 py-2 text-sm font-bold text-white"
              >
                {busy ? 'Updating...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
