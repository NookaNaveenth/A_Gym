import React from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { getMonthOptions } from '../../utils/formatters';

export default function MonthYearPicker({ month, year, onChange, label = 'Reporting Period' }) {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const monthOptions = getMonthOptions();
  const yearOptions = Array.from({ length: 7 }, (_, i) => currentYear - 3 + i);

  const stepMonth = (delta) => {
    let m = month + delta;
    let y = year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    onChange(m, y);
  };

  const isCurrent = month === currentMonth && year === currentYear;

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500">
        <Calendar className="h-3.5 w-3.5 text-[#B58F22]" />
        {label}
      </span>

      <div className="inline-flex items-center rounded-xl border border-gray-200 bg-gray-50 p-0.5 shadow-inner">
        <button
          type="button"
          onClick={() => stepMonth(-1)}
          aria-label="Previous month"
          className="rounded-lg p-1.5 text-gray-500 hover:bg-white hover:text-gray-900 hover:shadow-sm transition"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <div className="flex items-center divide-x divide-gray-200 px-1">
          <select
            value={month}
            onChange={(e) => onChange(Number(e.target.value), year)}
            aria-label="Select month"
            className="bg-transparent px-2 py-1 text-xs font-bold text-gray-900 focus:outline-none cursor-pointer"
          >
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => onChange(month, Number(e.target.value))}
            aria-label="Select year"
            className="bg-transparent px-2 py-1 text-xs font-bold text-gray-700 tabular-nums focus:outline-none cursor-pointer"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => stepMonth(1)}
          aria-label="Next month"
          className="rounded-lg p-1.5 text-gray-500 hover:bg-white hover:text-gray-900 hover:shadow-sm transition"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {!isCurrent && (
        <button
          type="button"
          onClick={() => onChange(currentMonth, currentYear)}
          className="rounded-lg border border-[#E7D9A7] bg-[#FAF6EA] px-2.5 py-1 text-[11px] font-semibold text-[#8A6A10] hover:bg-[#F5EDD2] transition"
        >
          Current
        </button>
      )}
    </div>
  );
}

