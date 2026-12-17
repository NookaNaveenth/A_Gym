import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Edit3,
  Eye,
  Power,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import apiClient, { extractErrorMessage } from '../../api/client';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function AllMembersPage() {
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal states
  const [editMember, setEditMember] = useState(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    mobileNumber: '',
    areaAddress: '',
    monthlyFee: '',
  });
  const [toggleMember, setToggleMember] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'ALL') params.status = statusFilter;
      const res = await apiClient.get('/members', { params });
      setMembers(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load members'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const openEdit = (m) => {
    setEditMember(m);
    setEditForm({
      fullName: m.fullName,
      mobileNumber: m.mobileNumber,
      areaAddress: m.areaAddress,
      monthlyFee: String(m.monthlyFee),
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setActionBusy(true);
    setError('');
    try {
      await apiClient.put(`/members/${editMember.id}`, {
        fullName: editForm.fullName.trim(),
        mobileNumber: editForm.mobileNumber.trim(),
        areaAddress: editForm.areaAddress.trim(),
        monthlyFee: Number(editForm.monthlyFee),
      });
      setEditMember(null);
      await loadMembers();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update member'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!toggleMember) return;
    setActionBusy(true);
    setError('');
    try {
      const endpoint =
        toggleMember.status === 'ACTIVE'
          ? `/members/${toggleMember.id}/deactivate`
          : `/members/${toggleMember.id}/reactivate`;
      await apiClient.post(endpoint);
      setToggleMember(null);
      await loadMembers();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to change member status'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionBusy(true);
    setError('');
    try {
      await apiClient.delete(`/members/${deleteTarget.id}`);
      setDeleteTarget(null);
      await loadMembers();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete member'));
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <AdminLayout
      title="All Members"
      subtitle="Sorted alphabetically (A–Z) • Manage active & inactive profiles"
      actions={
        <Link
          to="/members/new"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B58F22] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-105"
        >
          <UserPlus className="h-3.5 w-3.5" />
          Add New Member
        </Link>
      }
    >
      {error && (
        <div className="rounded-xl border border-gray-300 bg-gray-100 px-4 py-2.5 text-xs text-gray-800">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-3 border-b border-gray-200 px-4 py-2.5">
          <div className="md:col-span-7 flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl bg-gray-100 p-0.5">
              {['ALL', 'ACTIVE', 'INACTIVE'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold uppercase tracking-wider transition ${
                    statusFilter === st
                      ? 'bg-white text-[#8A6A10] shadow-sm ring-1 ring-gray-200'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st === 'ACTIVE' ? 'Active' : 'Inactive'}
                </button>
              ))}
            </div>
            <span className="text-xs font-medium text-gray-400 tabular-nums">
              {members.length} {members.length === 1 ? 'member' : 'members'}
            </span>
          </div>

          <div className="md:col-span-5 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Name, Phone, or ID..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-3 py-1.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#C5A028] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-[calc(100vh-195px)] overflow-y-auto">
          <table className="w-full table-auto text-left text-[13px]">
            <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Customer ID</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Full Name (A–Z)</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Phone</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Joining Date</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Fee</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Pending</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Status</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-xs text-gray-500">
                    Loading members...
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-xs text-gray-500">
                    No members match your search or filter.
                  </td>
                </tr>
              ) : (
                members.map((m) => (
                  <tr key={m.id} className="hover:bg-[#FAF6EA]/60 transition">
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className="rounded-md bg-[#FAF6EA] border border-[#E7D9A7] px-2 py-0.5 text-xs font-bold text-[#7A5D0D]">
                        {m.memberCode}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 max-w-[175px]">
                      <Link
                        to={`/members/${m.id}`}
                        className="block font-semibold text-gray-900 hover:text-[#9E7B16] truncate"
                      >
                        {m.fullName}
                      </Link>
                      <p className="text-[11px] text-gray-400 truncate">{m.areaAddress}</p>
                    </td>
                    <td className="px-3.5 py-2.5 text-gray-600 tabular-nums whitespace-nowrap">
                      {m.mobileNumber}
                    </td>
                    <td className="px-3.5 py-2.5 text-gray-600 whitespace-nowrap">
                      {formatDate(m.joiningDate)}
                    </td>
                    <td className="px-3.5 py-2.5 font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                      {formatCurrency(m.monthlyFee)}
                    </td>
                    <td className="px-3.5 py-2.5 tabular-nums whitespace-nowrap">
                      {m.unpaidCount > 0 ? (
                        <span className="text-gray-800 font-semibold">
                          {formatCurrency(m.totalPendingAmount)} ({m.unpaidCount})
                        </span>
                      ) : (
                        <span className="text-[#9E7B16] text-xs font-semibold">Cleared</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          m.status === 'ACTIVE'
                            ? 'border border-[#E7D9A7] bg-[#FAF6EA] text-[#7A5D0D]'
                            : 'border border-gray-300 bg-gray-100 text-gray-600'
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/members/${m.id}`}
                          title="View Details"
                          className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-600 hover:border-[#C5A028] hover:text-[#8A6A10] transition"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          title="Edit Member"
                          className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-600 hover:border-[#C5A028] hover:text-[#8A6A10] transition"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToggleMember(m)}
                          title={m.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                          className="rounded-lg border border-gray-200 bg-white p-1.5 text-[#9E7B16] hover:border-[#C5A028] hover:bg-[#FAF6EA] transition"
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(m)}
                          title="Permanent Delete"
                          className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-600 hover:border-gray-400 hover:bg-gray-100 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Member Modal */}
      {editMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 backdrop-blur-sm"
          onClick={() => setEditMember(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-200 pb-4 mb-4">
              <h3 className="font-display text-lg font-bold text-gray-900">
                Edit Member ({editMember.memberCode})
              </h3>
              <button
                type="button"
                onClick={() => setEditMember(null)}
                className="text-gray-500 hover:text-gray-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900 focus:border-[#C5A028] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                  Phone (10 digits)
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={editForm.mobileNumber}
                  onChange={(e) =>
                    setEditForm({ ...editForm, mobileNumber: e.target.value.replace(/\D/g, '') })
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900 focus:border-[#C5A028] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                  Area / Address
                </label>
                <textarea
                  rows={2}
                  required
                  value={editForm.areaAddress}
                  onChange={(e) => setEditForm({ ...editForm, areaAddress: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900 focus:border-[#C5A028] focus:outline-none resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                  Monthly Fee (₹)
                </label>
                <input
                  type="number"
                  min="100"
                  step="100"
                  required
                  value={editForm.monthlyFee}
                  onChange={(e) => setEditForm({ ...editForm, monthlyFee: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-900 focus:border-[#C5A028] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditMember(null)}
                  className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B58F22] px-5 py-2 text-sm font-bold text-white shadow-sm"
                >
                  {actionBusy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate / Reactivate Modal */}
      {toggleMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 backdrop-blur-sm"
          onClick={() => setToggleMember(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-gray-900">
              {toggleMember.status === 'ACTIVE' ? 'Deactivate Member?' : 'Reactivate Member?'}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-gray-600">
              {toggleMember.status === 'ACTIVE'
                ? `Deactivating ${toggleMember.fullName} (${toggleMember.memberCode}) pauses new monthly installment generation starting today. All existing PAID and UNPAID installments remain preserved.`
                : `Reactivating ${toggleMember.fullName} (${toggleMember.memberCode}) sets today as their new billing anchor date and generates a fresh UNPAID installment starting today. Inactive months are never charged, and prior unpaid installments remain preserved.`}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setToggleMember(null)}
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleConfirmToggle}
                className="rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B58F22] px-5 py-2 text-sm font-bold text-white"
              >
                {actionBusy
                  ? 'Updating...'
                  : toggleMember.status === 'ACTIVE'
                  ? 'Confirm Deactivate'
                  : 'Confirm Reactivate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Danger Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 backdrop-blur-sm"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-300 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-gray-900">
              <AlertTriangle className="h-6 w-6 shrink-0 text-[#9E7B16]" />
              <h3 className="font-display text-lg font-bold">Permanent Delete Member</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-gray-600">
              Are you sure you want to permanently delete{' '}
              <strong className="text-gray-900">
                {deleteTarget.fullName} ({deleteTarget.memberCode})
              </strong>
              ? This action cannot be undone.
            </p>
            <p className="mt-2 rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600">
              Financial Safeguard: All PAID installments and payment history will be preserved in financial &amp; audit records, and Customer ID {deleteTarget.memberCode} will never be reused.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleConfirmDelete}
                className="rounded-xl bg-gray-900 px-5 py-2 text-sm font-bold text-white hover:bg-gray-800"
              >
                {actionBusy ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
