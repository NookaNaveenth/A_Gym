import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileSpreadsheet, FileText } from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import MonthYearPicker from '../../components/admin/MonthYearPicker';
import apiClient, { downloadBlob, extractErrorMessage } from '../../api/client';
import { formatCurrency, formatDate, formatFullPeriod, formatPeriod } from '../../utils/formatters';

const TABS = [
  { id: 'COLLECTION', label: 'Monthly Collection' },
  { id: 'PAID_UNPAID', label: 'Paid & Unpaid' },
  { id: 'PENDING', label: 'Pending Payments' },
];

export default function ReportsPage() {
  const now = new Date();
  const [activeTab, setActiveTab] = useState('COLLECTION');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const [collectionReport, setCollectionReport] = useState(null);
  const [paidUnpaidReport, setPaidUnpaidReport] = useState(null);
  const [pendingReport, setPendingReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (activeTab === 'COLLECTION') {
        const res = await apiClient.get('/reports/collection', { params: { month, year } });
        setCollectionReport(res.data);
      } else if (activeTab === 'PAID_UNPAID') {
        const res = await apiClient.get('/reports/paid-unpaid', { params: { month, year } });
        setPaidUnpaidReport(res.data);
      } else {
        const res = await apiClient.get('/reports/pending');
        setPendingReport(res.data);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load report'));
    } finally {
      setLoading(false);
    }
  }, [activeTab, month, year]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleExport = async (format) => {
    try {
      const url = format === 'excel' ? '/reports/export/excel' : '/reports/export/pdf';
      await downloadBlob(
        url,
        { type: activeTab, month, year },
        `arnold-strong-gym-${activeTab.toLowerCase()}.${format === 'excel' ? 'xlsx' : 'pdf'}`
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to export report'));
    }
  };

  const collectionChartData = collectionReport
    ? [
        { name: 'Cash', amount: Number(collectionReport.cashAmount || 0) },
        { name: 'UPI', amount: Number(collectionReport.upiAmount || 0) },
      ]
    : [];

  const paidUnpaidChartData = paidUnpaidReport
    ? [
        { name: 'Paid', amount: Number(paidUnpaidReport.paidAmount || 0), count: paidUnpaidReport.paidCount },
        { name: 'Unpaid', amount: Number(paidUnpaidReport.unpaidAmount || 0), count: paidUnpaidReport.unpaidCount },
      ]
    : [];

  return (
    <AdminLayout
      title="Reports"
      subtitle="Organized monthly financial statements & exports"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleExport('excel')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50 transition"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#9E7B16]" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B58F22] px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:brightness-105 transition"
          >
            <FileText className="h-3.5 w-3.5" />
            Export PDF
          </button>
        </div>
      }
    >
      {/* Unified Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 shadow-sm">
        <div className="inline-flex flex-wrap rounded-xl bg-gray-100 p-0.5 gap-0.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                activeTab === t.id
                  ? 'bg-white text-[#8A6A10] shadow-sm ring-1 ring-gray-200'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab !== 'PENDING' && (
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

      {error && (
        <div className="rounded-xl border border-gray-300 bg-gray-100 px-4 py-2.5 text-xs text-gray-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-xs text-gray-500 shadow-sm">
          Generating report...
        </div>
      ) : activeTab === 'COLLECTION' && collectionReport ? (
        <>
          {/* Compact 12-Col Analytics Strip: KPIs + Bar Chart + Donut Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
            <div className="lg:col-span-4 flex flex-col justify-between gap-2 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm">
              <div className="flex items-center justify-between rounded-xl border border-[#E7D9A7] bg-[#FAF6EA] px-3.5 py-2.5">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A6A10]">
                    Total Collection
                  </span>
                  <p className="text-[11px] text-gray-500">
                    {collectionReport.transactionCount} transactions
                  </p>
                </div>
                <span className="font-display text-xl font-bold text-[#7A5D0D] tabular-nums">
                  {formatCurrency(collectionReport.totalAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600">
                    Cash
                  </span>
                  <span className="ml-2 text-[11px] text-gray-400">
                    ({collectionReport.cashCount})
                  </span>
                </div>
                <span className="font-display text-base font-bold text-[#9E7B16] tabular-nums">
                  {formatCurrency(collectionReport.cashAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600">
                    UPI
                  </span>
                  <span className="ml-2 text-[11px] text-gray-400">
                    ({collectionReport.upiCount})
                  </span>
                </div>
                <span className="font-display text-base font-bold text-gray-800 tabular-nums">
                  {formatCurrency(collectionReport.upiAmount)}
                </span>
              </div>
            </div>

            <div className="lg:col-span-4 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Cash vs UPI (₹)
                </h3>
                <span className="text-[10px] text-gray-400">Gold: Cash • Grey: UPI</span>
              </div>
              <div className="h-[145px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={collectionChartData}
                    margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#4B5563', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fill: '#6B7280', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
                    />
                    <Tooltip
                      formatter={(val) => [formatCurrency(val), 'Collected']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E5E7EB',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#111827',
                      }}
                    />
                    <Bar dataKey="amount" barSize={42} radius={[6, 6, 0, 0]}>
                      <Cell fill="#C5A028" />
                      <Cell fill="#6B7280" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Payment Share
                </h3>
                <span className="text-[10px] text-gray-400">Proportional split</span>
              </div>
              <div className="h-[145px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={
                        Number(collectionReport.totalAmount) > 0
                          ? collectionChartData
                          : [{ name: 'No Data', amount: 1 }]
                      }
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      innerRadius={36}
                      outerRadius={54}
                      paddingAngle={3}
                    >
                      <Cell fill={Number(collectionReport.totalAmount) > 0 ? '#C5A028' : '#E5E7EB'} />
                      <Cell fill="#6B7280" />
                    </Pie>
                    <Tooltip
                      formatter={(val) =>
                        Number(collectionReport.totalAmount) > 0 ? formatCurrency(val) : '₹0'
                      }
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E5E7EB',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#111827',
                      }}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={22}
                      formatter={(value) => <span className="text-[11px] text-gray-700">{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Compact Collection Table */}
          <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto max-h-[calc(100vh-375px)] overflow-y-auto">
              <table className="w-full table-auto text-left text-[13px]">
                <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Customer ID</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Name</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Billing Period</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Payment Date</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Method</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {collectionReport.transactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-gray-500">
                        No successful collections recorded in this month.
                      </td>
                    </tr>
                  ) : (
                    collectionReport.transactions.map((p) => (
                      <tr key={p.id} className="hover:bg-[#FAF6EA]/60 transition">
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <span className="rounded-md bg-[#FAF6EA] border border-[#E7D9A7] px-2 py-0.5 text-xs font-bold text-[#7A5D0D]">
                            {p.memberCode}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-gray-900 whitespace-nowrap">
                          {p.memberName}
                        </td>
                        <td
                          title={formatFullPeriod(p.periodStart, p.periodEnd)}
                          className="px-3.5 py-2.5 text-gray-700 whitespace-nowrap"
                        >
                          {formatPeriod(p.periodStart, p.periodEnd)}
                        </td>
                        <td className="px-3.5 py-2.5 text-gray-600 whitespace-nowrap">
                          {formatDate(p.paymentDate)}
                        </td>
                        <td className="px-3.5 py-2.5 text-gray-700 whitespace-nowrap">
                          {p.paymentMethod}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-semibold text-[#9E7B16] tabular-nums whitespace-nowrap">
                          {formatCurrency(p.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : activeTab === 'PAID_UNPAID' && paidUnpaidReport ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
            <div className="lg:col-span-4 flex flex-col justify-between gap-2 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm">
              <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600">
                  Total Due Cycles
                </span>
                <span className="font-display text-lg font-bold text-gray-900 tabular-nums">
                  {paidUnpaidReport.totalCount}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#E7D9A7] bg-[#FAF6EA] px-3.5 py-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A6A10]">
                  Paid ({paidUnpaidReport.paidCount})
                </span>
                <span className="font-display text-lg font-bold text-[#7A5D0D] tabular-nums">
                  {formatCurrency(paidUnpaidReport.paidAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600">
                  Unpaid ({paidUnpaidReport.unpaidCount})
                </span>
                <span className="font-display text-lg font-bold text-gray-800 tabular-nums">
                  {formatCurrency(paidUnpaidReport.unpaidAmount)}
                </span>
              </div>
            </div>

            <div className="lg:col-span-8 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Paid vs Unpaid Breakdown (₹)
                </h3>
                <span className="text-[10px] text-gray-400">Gold: Paid • Grey: Unpaid</span>
              </div>
              <div className="h-[135px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={paidUnpaidChartData}
                    layout="vertical"
                    margin={{ top: 6, right: 20, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: '#6B7280', fontSize: 10 }}
                      tickFormatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tick={{ fill: '#374151', fontSize: 11, fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val) => [formatCurrency(val), 'Amount']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E5E7EB',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#111827',
                      }}
                    />
                    <Bar dataKey="amount" barSize={26} radius={[0, 6, 6, 0]}>
                      <Cell fill="#C5A028" />
                      <Cell fill="#9CA3AF" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto max-h-[calc(100vh-370px)] overflow-y-auto">
              <table className="w-full table-auto text-left text-[13px]">
                <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Customer ID</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Name</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Phone</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Billing Period</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Due Date</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Amount</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paidUnpaidReport.installments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-gray-500">
                        No installments due in this calendar month.
                      </td>
                    </tr>
                  ) : (
                    paidUnpaidReport.installments.map((inst) => (
                      <tr key={inst.id} className="hover:bg-[#FAF6EA]/60 transition">
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <span className="rounded-md bg-[#FAF6EA] border border-[#E7D9A7] px-2 py-0.5 text-xs font-bold text-[#7A5D0D]">
                            {inst.memberCode}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-gray-900 whitespace-nowrap">
                          {inst.memberName}
                        </td>
                        <td className="px-3.5 py-2.5 text-gray-600 tabular-nums whitespace-nowrap">
                          {inst.mobileNumber || '—'}
                        </td>
                        <td
                          title={formatFullPeriod(inst.periodStart, inst.periodEnd)}
                          className="px-3.5 py-2.5 text-gray-700 whitespace-nowrap"
                        >
                          {formatPeriod(inst.periodStart, inst.periodEnd)}
                        </td>
                        <td className="px-3.5 py-2.5 text-gray-600 whitespace-nowrap">
                          {formatDate(inst.dueDate)}
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                          {formatCurrency(inst.amount)}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              inst.status === 'PAID'
                                ? 'border border-[#E7D9A7] bg-[#FAF6EA] text-[#7A5D0D]'
                                : 'border border-gray-300 bg-gray-100 text-gray-700'
                            }`}
                          >
                            {inst.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : pendingReport ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="flex items-center justify-between rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Members With Dues
              </span>
              <span className="font-display text-2xl font-bold text-gray-900 tabular-nums">
                {pendingReport.pendingMemberCount}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Unpaid Installments
              </span>
              <span className="font-display text-2xl font-bold text-gray-800 tabular-nums">
                {pendingReport.pendingInstallmentCount}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-[#E7D9A7] bg-[#FAF6EA] px-4 py-3 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A6A10]">
                Total Pending Amount
              </span>
              <span className="font-display text-2xl font-bold text-[#7A5D0D] tabular-nums">
                {formatCurrency(pendingReport.totalPendingAmount)}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
              <table className="w-full table-auto text-left text-[13px]">
                <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Customer ID</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Name</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Phone</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Billing Period</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Due Date</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap text-right">Pending Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pendingReport.unpaidInstallments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-xs font-medium text-[#8A6A10]">
                        Zero pending installments across all members!
                      </td>
                    </tr>
                  ) : (
                    pendingReport.unpaidInstallments.map((inst) => (
                      <tr key={inst.id} className="hover:bg-[#FAF6EA]/60 transition">
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <span className="rounded-md bg-[#FAF6EA] border border-[#E7D9A7] px-2 py-0.5 text-xs font-bold text-[#7A5D0D]">
                            {inst.memberCode}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-gray-900 whitespace-nowrap">
                          {inst.memberName}
                        </td>
                        <td className="px-3.5 py-2.5 text-gray-600 tabular-nums whitespace-nowrap">
                          {inst.mobileNumber || '—'}
                        </td>
                        <td
                          title={formatFullPeriod(inst.periodStart, inst.periodEnd)}
                          className="px-3.5 py-2.5 text-gray-700 whitespace-nowrap"
                        >
                          {formatPeriod(inst.periodStart, inst.periodEnd)}
                        </td>
                        <td className="px-3.5 py-2.5 text-gray-600 whitespace-nowrap">
                          {formatDate(inst.dueDate)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                          {formatCurrency(inst.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </AdminLayout>
  );
}
