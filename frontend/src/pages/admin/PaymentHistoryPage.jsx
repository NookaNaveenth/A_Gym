import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  AlertTriangle,
  X,
} from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import apiClient, { extractErrorMessage } from '../../api/client';
import {
  formatCurrency,
  formatDate,
  formatPeriod,
  getMonthOptions,
} from '../../utils/formatters';

export default function PaymentHistoryPage() {
  const now = new Date();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [billingMonth, setBillingMonth] = useState('');
  const [billingYear, setBillingYear] = useState('');
  const [exporting, setExporting] = useState('');

  // Reversal Modal State
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reversing, setReversing] = useState(false);
  const [reverseError, setReverseError] = useState('');

  const monthOptions = getMonthOptions();
  const yearOptions = Array.from({ length: 6 }, (_, i) => now.getFullYear() - 3 + i);

  const buildParams = useCallback(() => {
    const params = {};
    if (search.trim()) params.search = search.trim();
    if (methodFilter !== 'ALL') params.method = methodFilter;
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    if (billingMonth && billingYear) {
      params.month = billingMonth;
      params.year = billingYear;
    }
    return params;
  }, [search, methodFilter, fromDate, toDate, billingMonth, billingYear]);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/payments/history', { params: buildParams() });
      setPayments(res.data || []);
    } catch (err) {
      console.error('Failed to fetch payment history:', err);
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchHistory();
    }, 220);
    return () => clearTimeout(timer);
  }, [fetchHistory]);

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const endpoint =
        format === 'excel' ? '/payments/export/excel' : '/payments/export/pdf';
      const res = await apiClient.get(endpoint, {
        params: buildParams(),
        responseType: 'blob',
      });
      const blob = new Blob([res.data], {
        type:
          format === 'excel'
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'application/pdf',
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        format === 'excel'
          ? 'arnold-strong-gym-payment-history.xlsx'
          : 'arnold-strong-gym-payment-history.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(`Failed to export ${format}:`, err);
    } finally {
      setExporting('');
    }
  };

  const handleReverseSubmit = async (e) => {
    e.preventDefault();
    if (!reverseTarget) return;
    if (!reverseReason.trim()) {
      setReverseError('Please enter a mandatory reason for payment reversal.');
      return;
    }

    setReversing(true);
    setReverseError('');
    try {
      await apiClient.post(`/payments/${reverseTarget.id}/reverse`, {
        reason: reverseReason.trim(),
      });
      setReverseTarget(null);
      setReverseReason('');
      fetchHistory();
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to reverse payment.';
      setReverseError(msg);
    } finally {
      setReversing(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setMethodFilter('ALL');
    setFromDate('');
    setToDate('');
    setBillingMonth('');
    setBillingYear('');
  };

  return (
    <AdminLayout title="Payment History">
      <div className="flex flex-col gap-3">
        {/* Compact Filter + Export Card */}
        <div className="space-y-2.5 rounded-xl border border-gray-200 bg-white p-3.5 shadow-sm">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Method Filter */}
              <div className="flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 p-1">
                {['ALL', 'CASH', 'UPI'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethodFilter(m)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-all ${
                      methodFilter === m
                        ? 'bg-[#B58F22] text-white shadow-sm'
                        : 'text-gray-600 hover:bg-white hover:text-gray-900'
                    }`}
                  >
                    {m === 'ALL' ? 'All' : m === 'CASH' ? 'Cash' : 'UPI'}
                  </button>
                ))}
              </div>

              {/* Search */}
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Name, ID, or Phone..."
                  className="w-full rounded-lg border border-gray-300 bg-white py-1.5 pl-9 pr-3 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#B58F22] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/25"
                />
              </div>
            </div>

            {/* Export Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('excel')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#9E7B16]" />
                {exporting === 'excel' ? 'Exporting...' : 'Export Excel (.xlsx)'}
              </button>
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('pdf')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7D9A7] bg-[#FAF6EA] px-3 py-1.5 text-xs font-semibold text-[#7A5D0D] transition-colors hover:bg-[#F3EBD2] disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5 text-[#9E7B16]" />
                {exporting === 'pdf' ? 'Exporting...' : 'Export PDF (.pdf)'}
              </button>
            </div>
          </div>

          {/* Date Range & Billing Period Row */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-gray-100 pt-2.5 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-gray-500">
                Payment From
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs text-gray-900 focus:border-[#B58F22] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-gray-500">
                Payment To
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs text-gray-900 focus:border-[#B58F22] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-gray-500">
                Billing Month
              </label>
              <select
                value={billingMonth}
                onChange={(e) => {
                  const val = e.target.value;
                  setBillingMonth(val);
                  if (val && !billingYear) setBillingYear(String(now.getFullYear()));
                }}
                className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs text-gray-900 focus:border-[#B58F22] focus:outline-none"
              >
                <option value="">All Months</option>
                {monthOptions.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-gray-500">
                Billing Year
              </label>
              <select
                value={billingYear}
                onChange={(e) => setBillingYear(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs text-gray-900 focus:border-[#B58F22] focus:outline-none"
              >
                <option value="">All Years</option>
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2 flex items-end sm:col-span-1">
              <button
                type="button"
                onClick={clearFilters}
                className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-100"
              >
                Reset Filters
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable History Table fitting inside 100vh */}
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="max-h-[calc(100vh-250px)] overflow-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                <tr>
                  <th className="whitespace-nowrap px-4 py-2.5">Customer ID</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Name</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Billing Period</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Amount</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Payment Date</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Method / UPI Ref</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Status</th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-xs text-gray-500">
                      Loading payment history...
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-xs text-gray-500">
                      No payment records match your filters.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => {
                    const isReversed = p.status === 'REVERSED';
                    return (
                      <tr
                        key={p.id}
                        className={`transition-colors hover:bg-gray-50/90 ${
                          isReversed ? 'bg-gray-50/60 text-gray-400' : ''
                        }`}
                      >
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 font-mono text-xs font-semibold ${
                              isReversed
                                ? 'border-gray-200 bg-gray-100 text-gray-500'
                                : 'border-[#E7D9A7] bg-[#FAF6EA] text-[#7A5D0D]'
                            }`}
                          >
                            {p.memberCodeSnapshot}
                          </span>
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-2.5 font-semibold ${
                            isReversed ? 'text-gray-500 line-through' : 'text-gray-900'
                          }`}
                        >
                          {p.memberNameSnapshot}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-xs text-gray-600">
                          {p.periodStart && p.periodEnd
                            ? formatPeriod(p.periodStart, p.periodEnd)
                            : '—'}
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums ${
                            isReversed ? 'text-gray-400 line-through' : 'text-gray-900'
                          }`}
                        >
                          {formatCurrency(p.amount)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-xs text-gray-600">
                          {formatDate(p.paymentDate)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded border border-gray-200 bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-700">
                              {p.paymentMethod}
                            </span>
                            {p.upiReference && (
                              <span className="max-w-[120px] truncate text-[11px] text-gray-500">
                                {p.upiReference}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              isReversed
                                ? 'border-gray-300 bg-gray-100 text-gray-500'
                                : 'border-[#E7D9A7] bg-[#FAF6EA] text-[#7A5D0D]'
                            }`}
                          >
                            {p.status}
                          </span>
                          {isReversed && p.reversalReason && (
                            <p
                              className="mt-0.5 max-w-[140px] truncate text-[10px] text-gray-400"
                              title={p.reversalReason}
                            >
                              {p.reversalReason}
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          {!isReversed ? (
                            <button
                              type="button"
                              onClick={() => {
                                setReverseTarget(p);
                                setReverseReason('');
                                setReverseError('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-semibold text-gray-700 transition-colors hover:border-[#B58F22] hover:bg-[#FAF6EA] hover:text-[#7A5D0D]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Reverse
                            </button>
                          ) : (
                            <span className="text-[11px] text-gray-400">Reversed</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {!loading && (
            <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-500">
              <span>{payments.length} transaction(s)</span>
              <span>Ordered newest first · Reversals preserved in audit logs</span>
            </div>
          )}
        </div>
      </div>

      {/* Payment Reversal Modal */}
      {reverseTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7D9A7] bg-[#FAF6EA] text-[#9E7B16]">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">
                    Reverse Payment Record
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Restores linked installment to UNPAID
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReverseTarget(null)}
                disabled={reversing}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-200/70 hover:text-gray-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleReverseSubmit} className="space-y-3.5 p-5">
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
                <p>
                  <span className="font-semibold text-gray-900">
                    {reverseTarget.memberNameSnapshot}
                  </span>{' '}
                  ({reverseTarget.memberCodeSnapshot})
                </p>
                <p className="mt-1 text-gray-500">
                  Amount:{' '}
                  <span className="font-semibold text-gray-900">
                    {formatCurrency(reverseTarget.amount)}
                  </span>{' '}
                  · Paid on {formatDate(reverseTarget.paymentDate)} ({reverseTarget.paymentMethod})
                </p>
              </div>

              {reverseError && (
                <div className="rounded-lg border border-gray-300 bg-gray-100 p-2.5 text-xs text-gray-800">
                  {reverseError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-gray-700">
                  Mandatory Reversal Reason <span className="text-[#9E7B16]">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  placeholder="Explain why this payment is being reversed (saved to audit logs)..."
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#B58F22] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/25"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-gray-200 pt-3">
                <button
                  type="button"
                  onClick={() => setReverseTarget(null)}
                  disabled={reversing}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reversing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {reversing ? 'Reversing...' : 'Confirm Reversal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
