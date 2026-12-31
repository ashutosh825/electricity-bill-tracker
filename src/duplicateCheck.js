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

function normId(value) {
 if (value == null) return '';
 return String(value).trim().toLowerCase().replace(/\s+/g, '');
}

/**
 * Inspect an imported PDF bill draft against existing saved bills to classify:
 *  - 'exact'              : Exact duplicate (same month + matching core values + same bill/consumer if present)
 *  - 'revised'            : Revised electricity bill (same month + different bill number or changed charges/readings)
 *  - 'possible'           : Possible duplicate (same month with partial/ambiguous differences)
 *  - 'provisional'        : Existing provisional reading for this month
 *  - 'different_consumer' : Bill belongs to a different consumer/connection ID than existing records
 *  - 'unsupported'        : Missing required extractable data (unreadable / scanned / unsupported layout)
 *
 * Never mutates records or stores raw PDF data.
 */
export function detectDuplicateBill(imported, existingBills = []) {
 if (!imported || (imported.month == null && imported.import == null && imported.export == null && imported.amount == null)) {
  return {
   duplicate: false,
   matchType: 'unsupported',
   existing: null,
   differences: [],
   reasons: ['No recognizable billing fields were extracted from this PDF.']
  };
 }

 if (!Array.isArray(existingBills) || !existingBills.length) {
  return { duplicate: false, matchType: null, existing: null, differences: [], reasons: [] };
 }

 // Check if the imported PDF belongs to a different consumer/connection than existing account records
 const importedConsumer = normId(imported.consumerNumber);
 const knownConsumers = [...new Set(existingBills.map(b => normId(b.consumerNumber)).filter(Boolean))];
 const byMonth = imported.month ? existingBills.find(b => b.month === imported.month) : null;
 const importedBillNo = normId(imported.billNumber);
 const byBillNo = importedBillNo
  ? existingBills.find(b => normId(b.billNumber) && normId(b.billNumber) === importedBillNo)
  : null;

 if (importedConsumer && knownConsumers.length > 0 && !knownConsumers.includes(importedConsumer)) {
  return {
   duplicate: true,
   matchType: 'different_consumer',
   existing: byMonth || existingBills.find(b => normId(b.consumerNumber)) || null,
   differences: byMonth ? computeDifferences(byMonth, imported) : [],
   reasons: ['This PDF lists a different consumer/connection number than your existing bills.']
  };
 }

 const existing = byMonth || byBillNo;
 if (!existing) {
  return { duplicate: false, matchType: null, existing: null, differences: [], reasons: [] };
 }

 const differences = computeDifferences(existing, imported);
 const reasons = [];
 const existingBillNo = normId(existing.billNumber);
 const existingConsumer = normId(existing.consumerNumber);

 if (importedConsumer && existingConsumer && importedConsumer !== existingConsumer) {
  return {
   duplicate: true,
   matchType: 'different_consumer',
   existing,
   differences,
   reasons: ['This PDF lists a different consumer/connection number than the saved bill for this month.']
  };
 }

 if (existing.provisional) {
  reasons.push(`Provisional readings exist as of ${existing.readingDate || 'an earlier date'}.`);
  return {
   duplicate: true,
   matchType: 'provisional',
   existing,
   differences,
   reasons
  };
 }

 if (byBillNo && byMonth && byBillNo.month === byMonth.month) {
  reasons.push('Same billing month and matching bill number.');
 } else if (byBillNo && (!byMonth || byBillNo.month !== byMonth.month)) {
  reasons.push(`Matching bill number found on ${byBillNo.month}.`);
 } else if (byMonth) {
  reasons.push('A final bill for this month has already been recorded.');
 }

 const sameCore =
  sameNum(existing.import, imported.import) &&
  sameNum(existing.export, imported.export) &&
  sameNum(existing.amount, imported.amount);

 if (byMonth && sameCore && differences.length === 0) {
  return {
   duplicate: true,
   matchType: 'exact',
   existing,
   differences,
   reasons: [...reasons, 'All extracted energy and billing values match the saved record.']
  };
 }

 // Distinct bill number for the same month OR changed monetary/energy figures -> revised electricity bill
 if (byMonth && importedBillNo && existingBillNo && importedBillNo !== existingBillNo) {
  return {
   duplicate: true,
   matchType: 'revised',
   existing,
   differences,
   reasons: ['Same billing month with a different bill number (likely a revised or corrected bill).']
  };
 }

 const coreChanged = !sameNum(existing.amount, imported.amount) || !sameNum(existing.import, imported.import) || !sameNum(existing.export, imported.export);
 if (byMonth && coreChanged && (existing.amount !== '' && existing.amount != null) && (imported.amount !== '' && imported.amount != null)) {
  return {
   duplicate: true,
   matchType: 'revised',
   existing,
   differences,
   reasons: ['A bill exists for this month with different energy or billing amounts (possible revised bill).']
  };
 }

 return {
  duplicate: true,
  matchType: sameCore ? 'exact' : 'possible',
  existing,
  differences,
  reasons
 };
}

function computeDifferences(existing, imported) {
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
 if (imported.billNumber && existing.billNumber && normId(imported.billNumber) !== normId(existing.billNumber)) {
  differences.unshift({ key: 'billNumber', label: 'Bill number', existing: existing.billNumber, imported: imported.billNumber });
 }
 if (imported.consumerNumber && existing.consumerNumber && normId(imported.consumerNumber) !== normId(existing.consumerNumber)) {
  differences.unshift({ key: 'consumerNumber', label: 'Consumer / Account ID', existing: existing.consumerNumber, imported: imported.consumerNumber });
 }
 return differences;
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
  if (!merged.consumerNumber && existing.consumerNumber) {
   merged.consumerNumber = existing.consumerNumber;
  }
 }
 return merged;
}
