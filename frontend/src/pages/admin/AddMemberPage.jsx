import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import apiClient, { extractErrorMessage } from '../../api/client';
import {
  formatCurrency,
  formatDate,
  formatFullPeriod,
  formatPeriod,
  getTodayISO,
} from '../../utils/formatters';

function computePreviewEndDate(startIso) {
  if (!startIso) return '';
  const [y, m, d] = startIso.split('-').map(Number);
  if (!y || !m || !d) return '';
  const targetMonth = m;
  const daysInNextMonth = new Date(y, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, daysInNextMonth);
  const nextMonthDate = new Date(y, targetMonth, clampedDay);
  nextMonthDate.setDate(nextMonthDate.getDate() - 1);
  const ey = nextMonthDate.getFullYear();
  const em = String(nextMonthDate.getMonth() + 1).padStart(2, '0');
  const ed = String(nextMonthDate.getDate()).padStart(2, '0');
  return `${ey}-${em}-${ed}`;
}

export default function AddMemberPage() {
  const navigate = useNavigate();
  const [nextCode, setNextCode] = useState('AG001');
  const [form, setForm] = useState({
    fullName: '',
    mobileNumber: '',
    areaAddress: '',
    joiningDate: getTodayISO(),
    monthlyFee: '1000',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([apiClient.get('/members/next-code'), apiClient.get('/settings')])
      .then(([codeRes, settingsRes]) => {
        if (codeRes.data?.nextMemberCode) {
          setNextCode(codeRes.data.nextMemberCode);
        }
        if (settingsRes.data?.defaultMonthlyFee != null) {
          setForm((prev) => ({
            ...prev,
            monthlyFee: String(settingsRes.data.defaultMonthlyFee),
          }));
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.fullName.trim()) {
      setError('Full Name is required.');
      return;
    }
    if (!/^\d{10}$/.test(form.mobileNumber.trim())) {
      setError('Phone must be strictly 10 digits.');
      return;
    }
    if (!form.areaAddress.trim()) {
      setError('Area / Address is required.');
      return;
    }
    if (!form.joiningDate) {
      setError('Joining Date is required.');
      return;
    }
    const fee = Number(form.monthlyFee);
    if (!Number.isFinite(fee) || fee <= 0) {
      setError('Monthly Fee must be a positive amount.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post('/members', {
        fullName: form.fullName.trim(),
        mobileNumber: form.mobileNumber.trim(),
        areaAddress: form.areaAddress.trim(),
        joiningDate: form.joiningDate,
        monthlyFee: fee,
      });
      navigate(`/members/${res.data.id}`, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to register member'));
      setSubmitting(false);
    }
  };

  const previewPeriodEnd = computePreviewEndDate(form.joiningDate);

  return (
    <AdminLayout
      title="Add New Member"
      subtitle="Enroll a new athlete and generate their initial joining-date billing cycle"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 8 Columns: Compact Enrollment Form */}
        <div className="lg:col-span-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-gray-300 bg-gray-100 px-3.5 py-2.5 text-xs text-gray-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#9E7B16]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Customer ID (Auto-Generated)
                </label>
                <input
                  type="text"
                  readOnly
                  value={nextCode}
                  className="w-full rounded-xl border border-[#E7D9A7] bg-[#FAF6EA] px-3.5 py-2 text-sm font-bold text-[#7A5D0D] cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Member Status
                </label>
                <div className="flex h-[38px] items-center rounded-xl border border-[#E7D9A7] bg-[#FAF6EA] px-3.5 text-xs font-bold text-[#7A5D0D]">
                  <CheckCircle2 className="h-3.5 w-3.5 mr-2 text-[#9E7B16]" />
                  ACTIVE (Default)
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="e.g. Rohan Sharma"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#C5A028] focus:ring-2 focus:ring-[#D4AF37]/20 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Phone (10 Digits) *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={form.mobileNumber}
                  onChange={(e) =>
                    setForm({ ...form, mobileNumber: e.target.value.replace(/\D/g, '') })
                  }
                  placeholder="9876543210"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 tabular-nums focus:border-[#C5A028] focus:ring-2 focus:ring-[#D4AF37]/20 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Joining Date *
                </label>
                <input
                  type="date"
                  required
                  value={form.joiningDate}
                  onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 focus:border-[#C5A028] focus:ring-2 focus:ring-[#D4AF37]/20 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Area / Address *
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.areaAddress}
                  onChange={(e) => setForm({ ...form, areaAddress: e.target.value })}
                  placeholder="Sector 14, Main Market..."
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#C5A028] focus:ring-2 focus:ring-[#D4AF37]/20 focus:outline-none resize-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Monthly Fee (₹) *
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease monthly fee by ₹100"
                    onClick={() => {
                      const current = Number(form.monthlyFee) || 0;
                      const next = Math.max(100, current - 100);
                      setForm({ ...form, monthlyFee: String(next) });
                    }}
                    className="flex h-[38px] items-center gap-1 rounded-xl border border-gray-300 bg-gray-50 px-3.5 text-xs font-bold text-gray-800 hover:border-[#C5A028] hover:bg-[#FAF6EA] transition"
                  >
                    <Minus className="h-3.5 w-3.5" />
                    ₹100
                  </button>
                  <input
                    type="number"
                    min="100"
                    step="100"
                    required
                    value={form.monthlyFee}
                    onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm font-semibold text-gray-900 tabular-nums focus:border-[#C5A028] focus:ring-2 focus:ring-[#D4AF37]/20 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Increase monthly fee by ₹100"
                    onClick={() => {
                      const current = Number(form.monthlyFee) || 0;
                      const next = current + 100;
                      setForm({ ...form, monthlyFee: String(next) });
                    }}
                    className="flex h-[38px] items-center gap-1 rounded-xl border border-gray-300 bg-gray-50 px-3.5 text-xs font-bold text-gray-800 hover:border-[#C5A028] hover:bg-[#FAF6EA] transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    ₹100
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-gray-500">Adjusts strictly in ₹100 steps.</p>
              </div>
            </div>

            <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/members')}
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                All Members
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B58F22] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {submitting ? 'Saving...' : 'Save & View Member'}
              </button>
            </div>
          </form>
        </div>

        {/* Right 4 Columns: Live Enrollment Preview Card */}
        <div className="lg:col-span-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Enrollment Preview
              </p>
              <h3 className="font-display text-base font-bold text-gray-900 mt-0.5">
                {form.fullName.trim() || 'New Member'}
              </h3>
            </div>
            <span className="rounded-lg bg-[#FAF6EA] border border-[#E7D9A7] px-2.5 py-0.5 text-xs font-bold text-[#7A5D0D]">
              {nextCode}
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-gray-500">
                <Calendar className="h-3.5 w-3.5 text-[#B58F22]" />
                Joining Date
              </span>
              <span className="font-semibold text-gray-900">
                {form.joiningDate ? formatDate(form.joiningDate) : '—'}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-gray-500">
                <CreditCard className="h-3.5 w-3.5 text-[#B58F22]" />
                Initial Cycle
              </span>
              <span
                title={
                  form.joiningDate && previewPeriodEnd
                    ? formatFullPeriod(form.joiningDate, previewPeriodEnd)
                    : undefined
                }
                className="font-semibold text-gray-700"
              >
                {form.joiningDate && previewPeriodEnd
                  ? formatPeriod(form.joiningDate, previewPeriodEnd)
                  : '—'}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-gray-100 pt-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Monthly Fee
              </span>
              <span className="font-display text-2xl font-bold text-[#9E7B16] tabular-nums">
                {formatCurrency(form.monthlyFee || 0)}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[#E7D9A7] bg-[#FAF6EA] p-3 text-[11px] text-[#7A5D0D] leading-relaxed flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#9E7B16] mt-0.5" />
            <span>
              The first monthly cycle is created immediately as <strong>UNPAID</strong> starting on the joining date (no grace period).
            </span>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
