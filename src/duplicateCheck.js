import { energyReading, round } from './ledger.js';

function numOrNull(value) {
 if (value == null || (typeof value === 'string' && !value.trim())) return null;
 const n = Number(value);
 return Number.isFinite(n) ? n : null;
}

function sameNum(a, b, tol = 0.02) {
 const x = numOrNull(a);
 const y = numOrNull(b);
 if (x === null && y === null) return true;
 if (x === null || y === null) return false;
 return Math.abs(round(x - y)) <= tol;
}

/**
 * Inspect an imported PDF bill draft against existing saved bills to identify
 * exact duplicates, possible duplicates / revised bills, or provisional upgrades.
 * Never mutates records or stores raw PDF data.
 */
export function detectDuplicateBill(imported, existingBills = []) {
 if (!imported || !Array.isArray(existingBills) || !existingBills.length) {
  return { duplicate: false, matchType: null, existing: null, differences: [], reasons: [] };
 }

 const byMonth = imported.month ? existingBills.find(b => b.month === imported.month) : null;
 const byBillNo = imported.billNumber
  ? existingBills.find(b => b.billNumber && String(b.billNumber).trim().toLowerCase() === String(imported.billNumber).trim().toLowerCase())
  : null;

 const existing = byMonth || byBillNo;
 if (!existing) {
  return { duplicate: false, matchType: null, existing: null, differences: [], reasons: [] };
 }

 const reasons = [];
 const comparedFields = [
  ['import', 'Grid import (kWh)'],
  ['export', 'Grid export (kWh)'],
  ['opening', 'Opening surplus (kWh)'],
  ['closing', 'Closing surplus (kWh)'],
  ['amount', 'Actual bill amount (₹)'],
  ['demand', 'Demand charges (₹)'],
  ['subsidy', 'Subsidy (₹)'],
  ['other', 'Other charges (₹)'],
  ['importPrevious', 'Opening import reading'],
  ['importCurrent', 'Closing import reading'],
  ['exportPrevious', 'Opening export reading'],
  ['exportCurrent', 'Closing export reading']
 ];

 const differences = [];
 for (const [key, label] of comparedFields) {
  const impVal = numOrNull(imported[key]);
  const exVal = numOrNull(existing[key]);
  if (impVal === null && exVal === null) continue;
  if (!sameNum(exVal, impVal)) {
   differences.push({ key, label, existing: exVal, imported: impVal });
  }
 }

 if (byBillNo && byMonth && byBillNo.month === byMonth.month) {
  reasons.push('Same billing month and matching bill number.');
 } else if (byBillNo) {
  reasons.push('Matching bill number found on another month.');
 }
 if (existing.provisional) {
  reasons.push(`Provisional readings exist as of ${existing.readingDate || 'earlier'}.`);
  return {
   duplicate: true,
   matchType: 'provisional',
   existing,
   differences,
   reasons
  };
 }

 if (byMonth) {
  reasons.push('A final bill for this month has already been recorded.');
 }

 const sameCore =
  sameNum(existing.import, imported.import) &&
  sameNum(existing.export, imported.export) &&
  sameNum(existing.amount, imported.amount);

 const sameConsumer = imported.consumerNumber && existing.consumerNumber
  ? String(imported.consumerNumber).trim().toLowerCase() === String(existing.consumerNumber).trim().toLowerCase()
  : true;

 if (byMonth && sameCore && differences.length === 0 && sameConsumer) {
  return {
   duplicate: true,
   matchType: 'exact',
   existing,
   differences,
   reasons: [...reasons, 'All extracted energy and billing values match the saved record.']
  };
 }

 return {
  duplicate: true,
  matchType: sameCore && sameConsumer ? 'exact' : 'possible',
  existing,
  differences,
  reasons
 };
}

/**
 * Merge imported PDF values into a draft while preserving manually entered
 * optional values (like inverter solar generation and user notes) unless absent
 * or explicitly overwritten.
 */
export function mergePreservingOptional(existing, imported, overwriteOptional = false) {
 if (!existing) return { ...imported };
 const merged = { ...imported };
 if (!overwriteOptional) {
  if (energyReading(merged.generation) === null && energyReading(existing.generation) !== null) {
   merged.generation = existing.generation;
  }
  if (!merged.notes && existing.notes) {
   merged.notes = existing.notes;
  }
 }
 return merged;
}
