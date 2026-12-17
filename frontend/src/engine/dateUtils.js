/**
 * Pure calendar-date helpers matching Java java.time.LocalDate semantics
 * (month-end clamping without timezone or DST drift).
 */

export function parseISODate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) {
    throw new Error(`Invalid ISO date format: ${isoDate}`);
  }
  return parts;
}

export function formatISO(year, month, day) {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function plusMonths(isoDate, monthsToAdd) {
  const [y, m, d] = parseISODate(isoDate);
  const totalMonths = y * 12 + (m - 1) + Number(monthsToAdd);
  const newYear = Math.floor(totalMonths / 12);
  const newMonth = (((totalMonths % 12) + 12) % 12) + 1;
  const maxDay = daysInMonth(newYear, newMonth);
  const clampedDay = Math.min(d, maxDay);
  return formatISO(newYear, newMonth, clampedDay);
}

export function minusDays(isoDate, daysToSubtract) {
  const [y, m, d] = parseISODate(isoDate);
  const dt = new Date(Date.UTC(y, m - 1, d - Number(daysToSubtract)));
  return formatISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function todayISO() {
  const now = new Date();
  return formatISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function yearMonthBounds(year, month) {
  const y = Number(year);
  const m = Number(month);
  return {
    start: formatISO(y, m, 1),
    end: formatISO(y, m, daysInMonth(y, m)),
  };
}

export function formatExportDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = parseISODate(isoDate);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(d).padStart(2, '0')} ${months[m - 1]} ${y}`;
}

export function monthName(month) {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return months[Number(month) - 1] || '';
}
