import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, CreditCard } from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import PaymentConfirmationModal from '../../components/admin/PaymentConfirmationModal';
import MonthYearPicker from '../../components/admin/MonthYearPicker';
import apiClient, { extractErrorMessage } from '../../api/client';
import { formatCurrency, formatDate, formatPeriod } from '../../utils/formatters';

export default function PaymentManagementPage() {
  const now = new Date();
  const [installments, setInstallments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [useMonthFilter, setUseMonthFilter] = useState(false);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [selectedInstallment, setSelectedInstallment] = useState(null);

  const fetchInstallments = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        search: search || undefined,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      };
      if (useMonthFilter) {
        params.month = month;
        params.year = year;
      }
      const res = await apiClient.get('/payments/installments', { params });
      setInstallments(res.data || []);
    } catch (err) {
      console.error('Failed to load installments:', err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, useMonthFilter, month, year]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInstallments();
    }, 220);
    return () => clearTimeout(timer);
  }, [fetchInstallments]);

  return (
    <AdminLayout title="Payment Management">
      <div className="flex flex-col gap-3">
        {/* Compact Filter Bar */}
        <div className="flex flex-col gap-2.5 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 p-1">
              {['ALL', 'PAID', 'UNPAID'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-all ${
                    statusFilter === tab
                      ? 'bg-[#B58F22] text-white shadow-sm'
                      : 'text-gray-600 hover:bg-white hover:text-gray-900'
                  }`}
                >
                  {tab === 'ALL' ? 'All' : tab === 'PAID' ? 'Paid' : 'Unpaid'}
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-700 select-none hover:bg-gray-100">
              <input
                type="checkbox"
                checked={useMonthFilter}
                onChange={(e) => setUseMonthFilter(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-gray-300 text-[#B58F22] focus:ring-[#D4AF37]"
              />
              Filter by Month
            </label>

            {useMonthFilter && (
              <MonthYearPicker
                month={month}
                year={year}
                onChange={(m, y) => {
                  setMonth(m);
                  setYear(y);
                }}
              />
            )}
          </div>

          <div className="relative w-full xl:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Name, ID, or Phone..."
              className="w-full rounded-lg border border-gray-300 bg-white py-1.5 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#B58F22] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/25"
            />
          </div>
        </div>

        {/* Scrollable Installments Table Container fitting inside 100vh */}
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="max-h-[calc(100vh-195px)] overflow-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                <tr>
                  <th className="whitespace-nowrap px-4 py-2.5">Customer ID</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Name</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Phone</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Billing Period</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Due Date</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Amount</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Status</th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-xs text-gray-500">
                      Loading installments...
                    </td>
                  </tr>
                ) : installments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-xs text-gray-500">
                      No installments found for the selected filters.
                    </td>
                  </tr>
                ) : (
                  installments.map((inst) => (
                    <tr key={inst.id} className="transition-colors hover:bg-gray-50/90">
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <span className="inline-block rounded border border-[#E7D9A7] bg-[#FAF6EA] px-2 py-0.5 font-mono text-xs font-semibold text-[#7A5D0D]">
                          {inst.memberCode}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {inst.memberId ? (
                          <Link
                            to={`/members/${inst.memberId}`}
                            className="font-semibold text-gray-900 hover:text-[#9E7B16]"
                          >
                            {inst.memberName}
                          </Link>
                        ) : (
                          <span className="font-semibold text-gray-700">
                            {inst.memberName}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-gray-600">
                        {inst.mobileNumber || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-gray-700">
                        {formatPeriod(inst.periodStart, inst.periodEnd)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-gray-700">
                        {formatDate(inst.dueDate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums text-gray-900">
                        {formatCurrency(inst.amount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            inst.status === 'PAID'
                              ? 'border-[#E7D9A7] bg-[#FAF6EA] text-[#7A5D0D]'
                              : 'border-gray-300 bg-gray-100 text-gray-700'
                          }`}
                        >
                          {inst.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        {inst.status === 'UNPAID' ? (
                          <button
                            type="button"
                            onClick={() => setSelectedInstallment(inst)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B58F22] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#9E7B16]"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Mark as Paid
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-gray-400">Paid</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loading && (
            <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-500">
              <span>Showing {installments.length} installment(s)</span>
              <span>Full payment only · Cash & UPI</span>
            </div>
          )}
        </div>
      </div>

      <PaymentConfirmationModal
        installment={selectedInstallment}
        isOpen={Boolean(selectedInstallment)}
        onClose={() => setSelectedInstallment(null)}
        onSuccess={fetchInstallments}
      />
    </AdminLayout>
  );
}
