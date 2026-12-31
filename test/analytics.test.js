import test from 'node:test';
import assert from 'node:assert/strict';
import { daysInMonth, isLeapYear, missingBillMonths, momComparison, percentChange, projectedMonthEndConsumption } from '../src/analytics.js';
import { cycleMonths } from '../src/ledger.js';

test('percentChange computes exact percentage and guards against zero or missing values', () => {
 assert.equal(percentChange(112.4, 100), 12.4);
 assert.equal(percentChange(91.8, 100), -8.2);
 assert.equal(percentChange(50, 0), null);
 assert.equal(percentChange(null, 100), null);
 assert.equal(percentChange(100, undefined), null);
});

test('momComparison compares consecutive final bills only and ignores provisional readings', () => {
 const bills = [
  { month: '2026-10', import: 200, export: 100, generation: 250, amount: 800 },
  { month: '2026-11', import: 220, export: 130, generation: 280, amount: 720 },
  { month: '2026-12', import: 100, export: 50, generation: 120, amount: '', provisional: true, readingDate: '2026-12-15' }
 ];
 const res = momComparison(bills, bills);
 assert.equal(res.available, true);
 assert.equal(res.current, '2026-11');
 assert.equal(res.previous, '2026-10');
 const imp = res.metrics.find(m => m.key === 'import');
 assert.equal(imp.percent, 10);
 assert.equal(imp.tone, 'caution');
 const exp = res.metrics.find(m => m.key === 'export');
 assert.equal(exp.percent, 30);
 assert.equal(exp.tone, 'positive');
 const amt = res.metrics.find(m => m.key === 'amount');
 assert.equal(amt.percent, -10);
 assert.equal(amt.tone, 'positive');
});

test('momComparison returns unavailable when previous consecutive month is missing', () => {
 const bills = [
  { month: '2026-08', import: 200, export: 100, amount: 500 },
  { month: '2026-11', import: 250, export: 120, amount: 600 }
 ];
 assert.equal(momComparison(bills, bills).available, false);
});

test('missingBillMonths excludes future, ongoing, and pre-tracking months while flagging provisional', () => {
 const cycle = cycleMonths(2026, 4);
 const bills = [
  { month: '2026-06', import: 100, export: 50 },
  { month: '2026-09', import: 110, export: 60, provisional: true, readingDate: '2026-09-20' }
 ];
 const missing = missingBillMonths(cycle, bills, '2026-11-15');
 assert.deepEqual(missing.map(r => r.month), ['2026-07', '2026-08', '2026-09', '2026-10']);
 assert.equal(missing.find(r => r.month === '2026-09').provisional, true);
 assert.equal(missing.find(r => r.month === '2026-07').provisional, false);
 // Empty accounts produce zero reminders
 assert.deepEqual(missingBillMonths(cycle, [], '2026-11-15'), []);
});

test('leap year month lengths and projectedMonthEndConsumption accuracy', () => {
 assert.equal(isLeapYear(2024), true);
 assert.equal(isLeapYear(2026), false);
 assert.equal(daysInMonth('2024-02'), 29);
 assert.equal(daysInMonth('2026-02'), 28);
 assert.equal(daysInMonth('2026-11'), 30);

 const prov = {
  month: '2026-11',
  provisional: true,
  readingDate: '2026-11-18',
  periodStart: '2026-11-01',
  import: 120,
  export: 90,
  generation: 175.5
 };
 // consumption = 120 + 175.5 - 90 = 205.5 over 18 days -> 205.5 / 18 * 30 = 342.5
 const proj = projectedMonthEndConsumption(prov);
 assert.equal(proj.elapsedDays, 18);
 assert.equal(proj.totalDays, 30);
 assert.equal(proj.projected, 342.5);

 // Missing solar generation returns null (never estimates!)
 assert.equal(projectedMonthEndConsumption({ ...prov, generation: '' }), null);
 // Final bills return null
 assert.equal(projectedMonthEndConsumption({ ...prov, provisional: false }), null);
 // Reading date with prior periodEnd uses exact elapsed days
 const projWithPrior = projectedMonthEndConsumption(
  { ...prov, periodStart: '2026-10-31', readingDate: '2026-11-15' },
  { month: '2026-10', periodEnd: '2026-10-31' }
 );
 assert.equal(projWithPrior.elapsedDays, 15);
});
