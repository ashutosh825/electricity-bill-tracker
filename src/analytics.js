import { energyReading, householdConsumption, monthNames, round } from './ledger.js';

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function previousMonthKey(month) {
 if (!MONTH_RE.test(month || '')) return null;
 const d = new Date(month + '-01T00:00:00Z');
 d.setUTCMonth(d.getUTCMonth() - 1);
 return d.toISOString().slice(0, 7);
}

export function daysInMonth(month) {
 if (!MONTH_RE.test(month || '')) return null;
 const y = Number(month.slice(0, 4));
 const m = Number(month.slice(5, 7));
 return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function isLeapYear(year) {
 return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function shortMonthYear(month) {
 if (!MONTH_RE.test(month || '')) return String(month || '');
 return `${monthNames[Number(month.slice(5)) - 1].slice(0, 3)} ${month.slice(0, 4)}`;
}

/**
 * Percentage change: ((current - previous) / previous) * 100.
 * Returns null when previous is missing, non-finite, or zero, or current is missing.
 */
export function percentChange(current, previous) {
 if (current === null || current === undefined || previous === null || previous === undefined) return null;
 const c = Number(current);
 const p = Number(previous);
 if (!Number.isFinite(c) || !Number.isFinite(p) || p === 0) return null;
 return round(((c - p) / p) * 100);
}

function presentAmount(value) {
 if (value == null || (typeof value === 'string' && !value.trim())) return null;
 const n = Number(value);
 return Number.isFinite(n) ? n : null;
}

/**
 * Build previous-month comparison indicators for the latest consecutive
 * completed (non-provisional) billing months in the selected cycle.
 * Never compares provisional readings against complete months.
 */
export function momComparison(cycleBills = [], allBills = []) {
 const finals = cycleBills.filter(b => b && !b.provisional && MONTH_RE.test(b.month)).sort((a, b) => a.month.localeCompare(b.month));
 if (!finals.length) return { available: false, reason: 'no-final', current: null, previous: null, metrics: [] };

 const current = finals.at(-1);
 const prevKey = previousMonthKey(current.month);
 const pool = allBills.length ? allBills : cycleBills;
 const prev = pool.find(b => b && !b.provisional && b.month === prevKey) || null;

 if (!prev) {
  return {
   available: false,
   reason: 'no-consecutive-previous',
   current: current.month,
   previous: prevKey,
   metrics: []
  };
 }

 const specs = [
  { key: 'import', label: 'Grid import', unit: 'kWh', read: b => energyReading(b.import), goodDirection: 'down' },
  { key: 'export', label: 'Solar export', unit: 'kWh', read: b => energyReading(b.export), goodDirection: 'up' },
  { key: 'consumption', label: 'Household consumption', unit: 'kWh', read: b => householdConsumption(b), goodDirection: 'neutral' },
  { key: 'generation', label: 'Solar generation', unit: 'kWh', read: b => energyReading(b.generation), goodDirection: 'up' },
  { key: 'amount', label: 'Actual bill', unit: '₹', read: b => presentAmount(b.amount), goodDirection: 'down' }
 ];

 const metrics = specs.map(spec => {
  const curVal = spec.read(current);
  const prevVal = spec.read(prev);
  const pct = percentChange(curVal, prevVal);
  const delta = curVal !== null && prevVal !== null ? round(curVal - prevVal) : null;
  let tone = 'neutral';
  if (pct !== null && pct !== 0 && spec.goodDirection !== 'neutral') {
   const up = pct > 0;
   if (spec.goodDirection === 'up') tone = up ? 'positive' : 'negative';
   else if (spec.goodDirection === 'down') tone = up ? 'caution' : 'positive';
  }
  return {
   key: spec.key,
   label: spec.label,
   unit: spec.unit,
   current: curVal,
   previous: prevVal,
   delta,
   percent: pct,
   tone,
   unavailableReason: curVal === null || prevVal === null ? 'missing-data' : prevVal === 0 ? 'zero-previous' : null
  };
 });

 return {
  available: true,
  current: current.month,
  previous: prev.month,
  currentLabel: shortMonthYear(current.month),
  previousLabel: shortMonthYear(prev.month),
  metrics
 };
}

/**
 * Identify completed months in the selected annual cycle that have no final bill.
 * Excludes future months, the current ongoing month, and months before tracking began.
 * Distinguishes provisional readings from completely missing months.
 */
export function missingBillMonths(cycleMonthsList = [], allBills = [], todayISO = '') {
 if (!Array.isArray(cycleMonthsList) || !cycleMonthsList.length) return [];
 const todayMonth = MONTH_RE.test((todayISO || '').slice(0, 7)) ? todayISO.slice(0, 7) : null;
 if (!todayMonth) return [];

 const sortedAll = allBills.filter(b => b && MONTH_RE.test(b.month)).sort((a, b) => a.month.localeCompare(b.month));
 if (!sortedAll.length) return [];

 const trackingStart = sortedAll[0].month;
 const byMonth = new Map(sortedAll.map(b => [b.month, b]));

 const reminders = [];
 for (const month of cycleMonthsList) {
  if (!MONTH_RE.test(month)) continue;
  // Exclude current ongoing month and future months
  if (month >= todayMonth) continue;
  // Do not falsely flag periods before tracking began
  if (month < trackingStart) continue;
  const existing = byMonth.get(month);
  if (existing && !existing.provisional) continue;
  reminders.push({
   month,
   label: `${monthNames[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`,
   provisional: !!existing?.provisional,
   readingDate: existing?.readingDate || null,
   message: existing?.provisional
    ? 'Provisional readings recorded; final electricity bill pending.'
    : 'Electricity bill not recorded.'
  });
 }
 return reminders;
}

function daysBetweenUTC(startIso, endIso) {
 const s = Date.parse(startIso + 'T00:00:00Z');
 const e = Date.parse(endIso + 'T00:00:00Z');
 if (!Number.isFinite(s) || !Number.isFinite(e)) return null;
 return Math.round((e - s) / 86400000);
}

/**
 * Project month-end household consumption from provisional readings.
 * Uses the saved readingDate (never today's date when readings are stale).
 * Accounts for leap years and exact month lengths.
 */
export function projectedMonthEndConsumption(bill, priorBill = null) {
 if (!bill || !bill.provisional || !MONTH_RE.test(bill.month || '')) return null;
 const readingDate = bill.readingDate;
 if (!DATE_RE.test(readingDate || '') || readingDate.slice(0, 7) !== bill.month) return null;

 const consumptionToDate = householdConsumption(bill);
 if (consumptionToDate === null || consumptionToDate < 0) return null;

 const totalDays = daysInMonth(bill.month);
 if (!totalDays || totalDays <= 0) return null;

 // Determine elapsed measurement days cleanly:
 // If periodStart matches the prior bill's periodEnd (exclusive start, e.g. Oct 31 -> Nov 18 = 18 days),
 // use difference. If periodStart is inside this month (inclusive start, e.g. Nov 01 -> Nov 18 = 18 days),
 // add 1.
 let elapsedDays = null;
 const periodStart = DATE_RE.test(bill.periodStart || '') ? bill.periodStart : null;
 if (priorBill && DATE_RE.test(priorBill.periodEnd || '') && priorBill.periodEnd < bill.month + '-01') {
  elapsedDays = daysBetweenUTC(priorBill.periodEnd, readingDate);
 } else if (periodStart && periodStart < bill.month + '-01') {
  elapsedDays = daysBetweenUTC(periodStart, readingDate);
 } else if (periodStart && periodStart <= readingDate) {
  const diff = daysBetweenUTC(periodStart, readingDate);
  elapsedDays = diff === null ? null : diff + 1;
 } else {
  elapsedDays = Number(readingDate.slice(8, 10));
 }

 if (!Number.isFinite(elapsedDays) || elapsedDays <= 0) return null;
 // Clamp sanity: reading date cannot produce more days than totalDays unless period started earlier
 const projected = round((consumptionToDate / elapsedDays) * totalDays);
 if (!Number.isFinite(projected) || projected < 0) return null;

 return {
  month: bill.month,
  readingDate,
  consumptionToDate,
  elapsedDays,
  totalDays,
  projected,
  isCompleteMonth: elapsedDays >= totalDays
 };
}
