import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnnualExportData, exportFilename, sanitizeSpreadsheetText } from '../src/exportReport.js';
import { buildXlsxBytes } from '../src/exportXlsx.js';
import { cycleMonths } from '../src/ledger.js';

test('exportFilename formats annual cycle cleanly', () => {
 const mar = cycleMonths(2026, 3);
 assert.equal(exportFilename(mar, 'pdf'), 'Electricity-Bill-Tracker-Mar-2026-Feb-2027.pdf');
 assert.equal(exportFilename(mar, 'xlsx'), 'Electricity-Bill-Tracker-Mar-2026-Feb-2027.xlsx');
});

test('sanitizeSpreadsheetText prevents formula injection', () => {
 assert.equal(sanitizeSpreadsheetText('=SUM(A1:A10)'), "'=SUM(A1:A10)");
 assert.equal(sanitizeSpreadsheetText('+1+2'), "'+1+2");
 assert.equal(sanitizeSpreadsheetText('-cmd'), "'-cmd");
 assert.equal(sanitizeSpreadsheetText('@alert'), "'@alert");
 assert.equal(sanitizeSpreadsheetText('PuVVNL'), 'PuVVNL');
});

test('buildAnnualExportData excludes provisional readings from final totals and never sums surplus', () => {
 const months = cycleMonths(2026, 3);
 const rows = [
  { month: '2026-03', import: 200, export: 150, generation: 250, opening: 50, closing: 0, demand: 330, subsidy: 0, other: 0, amount: 400 },
  { month: '2026-04', import: 100, export: 80, generation: 120, opening: 0, closing: '', provisional: true, readingDate: '2026-04-15' }
 ];
 const report = buildAnnualExportData({
  months,
  rows,
  settings: { solarCapacity: 3, location: 'Varanasi' },
  distributor: 'PuVVNL',
  cycleLabel: 'Mar 2026 – Feb 2027',
  generatedAt: '2026-12-31'
 });
 assert.equal(report.recordedFinalCount, 1);
 assert.equal(report.provisionalCount, 1);
 assert.equal(report.finalTotals.import, 200);
 assert.equal(report.finalTotals.export, 150);
 assert.equal(report.finalTotals.amount, 400);
 assert.equal(report.openingSurplusStart, 50);
 assert.equal(report.closingSurplusEnd, 0);
 // Missing months remain null, never zero
 const may = report.rows.find(r => r.month === '2026-05');
 assert.equal(may.import, null);
 assert.equal(may.amount, null);

 const xlsx = buildXlsxBytes(report);
 // Valid ZIP magic header PK\x03\x04
 assert.equal(xlsx[0], 0x50);
 assert.equal(xlsx[1], 0x4b);
 assert.ok(xlsx.length > 1000);
});
