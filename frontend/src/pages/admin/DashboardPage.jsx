import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Search, UserPlus } from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import MonthYearPicker from '../../components/admin/MonthYearPicker';
import apiClient, { extractErrorMessage } from '../../api/client';
import { formatCurrency, formatDate, formatFullPeriod, formatPeriod } from '../../utils/formatters';

export default function DashboardPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { month, year };
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'ALL') params.status = statusFilter;
      const res = await apiClient.get('/dashboard', { params });
      setData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard'));
    } finally {
      setLoading(false);
    }
  }, [month, year, search, statusFilter]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const paidCount = Number(data?.paidInstallments || 0);
  const unpaidCount = Number(data?.unpaidInstallments || 0);
  const collectedAmt = Number(data?.monthCollection || 0);
  const pendingAmt = Number(data?.totalPendingAmount || 0);

  const installmentChartData = [
    { name: 'Paid', value: paidCount },
    { name: 'Unpaid', value: unpaidCount },
  ];

  const amountChartData = [
    { name: 'Collected', value: collectedAmt },
    { name: 'Pending', value: pendingAmt },
  ];

  const kpiItems = [
    { label: 'Active Members', value: data ? data.totalActiveMembers : '—', gold: false },
    { label: 'Paid Cycles', value: data ? paidCount : '—', gold: true },
    { label: 'Unpaid Cycles', value: data ? unpaidCount : '—', gold: false },
    { label: 'Month Collection', value: data ? formatCurrency(collectedAmt) : '—', gold: true },
    { label: 'Total Pending', value: data ? formatCurrency(pendingAmt) : '—', gold: false },
  ];

  return (
    <AdminLayout
      title="Dashboard"
      subtitle="Monthly membership billing & collection overview"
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
      {/* Structured Reporting Period Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 shadow-sm">
        <MonthYearPicker
          month={month}
          year={year}
          onChange={(m, y) => {
            setMonth(m);
            setYear(y);
          }}
        />
        <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-[11px] font-medium text-gray-500">
          Cycle: Joining Date • No Grace Period
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-gray-300 bg-gray-100 px-4 py-2.5 text-xs text-gray-800">
          {error}
        </div>
      )}

      {/* Compact Grey & Gold Analytics Strip (KPIs + 2 Neat Graphs) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Left 6 cols: 5 Compact Grey & Gold Metric Tiles */}
        <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {kpiItems.map((item) => (
            <div
              key={item.label}
              className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 shadow-sm"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                {item.label}
              </span>
              <span
                className={`mt-1 font-display text-xl font-bold tabular-nums ${
                  item.gold ? 'text-[#9E7B16]' : 'text-gray-900'
                }`}
              >
                {item.value}
              </span>
            </div>
          ))}
          <div className="flex flex-col justify-center rounded-xl border border-[#E7D9A7] bg-[#FAF6EA] px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A6A10]">
              Settlement Rate
            </span>
            <span className="mt-1 font-display text-xl font-bold text-[#7A5D0D] tabular-nums">
              {paidCount + unpaidCount > 0
                ? `${Math.round((paidCount / (paidCount + unpaidCount)) * 100)}%`
                : '0%'}
            </span>
          </div>
        </div>

        {/* Right 6 cols: 2 Compact Grey & Gold Graphs */}
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-gray-600">
                Installment Status
              </h2>
              <span className="text-[10px] text-gray-400">Gold: Paid • Grey: Unpaid</span>
            </div>
            <div className="h-[110px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={installmentChartData}
                  margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#4B5563', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#6B7280', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E5E7EB',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#111827',
                    }}
                  />
                  <Bar dataKey="value" barSize={32} radius={[6, 6, 0, 0]}>
                    <Cell fill="#C5A028" />
                    <Cell fill="#9CA3AF" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-gray-600">
                Collection vs Pending (₹)
              </h2>
              <span className="text-[10px] text-gray-400">Gold: Paid • Grey: Due</span>
            </div>
            <div className="h-[110px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      collectedAmt + pendingAmt > 0
                        ? amountChartData
                        : [{ name: 'No Data', value: 1 }]
                    }
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={30}
                    outerRadius={46}
                    paddingAngle={3}
                  >
                    <Cell fill={collectedAmt + pendingAmt > 0 ? '#C5A028' : '#E5E7EB'} />
                    <Cell fill="#9CA3AF" />
                  </Pie>
                  <Tooltip
                    formatter={(val) => (collectedAmt + pendingAmt > 0 ? formatCurrency(val) : '₹0')}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E5E7EB',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#111827',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Overview Table Fitting Display */}
      <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-3 border-b border-gray-200 px-4 py-2.5">
          <div className="md:col-span-7 flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-gray-100 p-0.5">
              {['ALL', 'PAID', 'UNPAID'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold uppercase tracking-wider transition ${
                    statusFilter === tab
                      ? 'bg-white text-[#8A6A10] shadow-sm ring-1 ring-gray-200'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {tab === 'ALL' ? 'All' : tab === 'PAID' ? 'Paid' : 'Unpaid'}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-5 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Name or Phone..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-3 py-1.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#C5A028] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-[calc(100vh-385px)] overflow-y-auto">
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
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500 text-xs">
                    Loading dashboard installments...
                  </td>
                </tr>
              ) : !data?.installments?.length ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500 text-xs">
                    No installments found for the selected month and filter.
                  </td>
                </tr>
              ) : (
                data.installments.map((inst) => (
                  <tr key={inst.id} className="hover:bg-[#FAF6EA]/60 transition">
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className="rounded-md bg-[#FAF6EA] border border-[#E7D9A7] px-2 py-0.5 text-xs font-bold text-[#7A5D0D]">
                        {inst.memberCode}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap max-w-[175px] truncate">
                      {inst.memberId ? (
                        <Link
                          to={`/members/${inst.memberId}`}
                          className="font-semibold text-gray-900 hover:text-[#9E7B16]"
                        >
                          {inst.memberName}
                        </Link>
                      ) : (
                        <span className="font-semibold text-gray-700">{inst.memberName}</span>
                      )}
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
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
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
    </AdminLayout>
  );
}
