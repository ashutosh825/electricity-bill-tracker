import test from 'node:test';
import assert from 'node:assert/strict';
import { detectDuplicateBill, mergePreservingOptional } from '../src/duplicateCheck.js';

test('detectDuplicateBill covers all 6 explicit classifications', () => {
 const existing = [
  { month: '2026-10', import: 200, export: 150, opening: 20, closing: 0, demand: 330, subsidy: 0, other: 10, amount: 500, billNumber: 'INV-100', consumerNumber: 'ACC-12345' },
  { month: '2026-11', import: 100, export: 80, provisional: true, readingDate: '2026-11-15', consumerNumber: 'ACC-12345' }
 ];

 // 1. Exact duplicate
 const exact = detectDuplicateBill({ ...existing[0] }, existing);
 assert.equal(exact.duplicate, true);
 assert.equal(exact.matchType, 'exact');
 assert.equal(exact.differences.length, 0);

 // 2. Revised electricity bill (different bill number for same month)
 const revisedByNo = detectDuplicateBill({ ...existing[0], billNumber: 'INV-100-REV', amount: 540 }, existing);
 assert.equal(revisedByNo.duplicate, true);
 assert.equal(revisedByNo.matchType, 'revised');
 assert.ok(revisedByNo.differences.some(d => d.key === 'billNumber'));
 assert.ok(revisedByNo.differences.some(d => d.key === 'amount'));

 // 3. Revised electricity bill (changed amount without bill number)
 const revisedByAmt = detectDuplicateBill({ month: '2026-10', import: 200, export: 150, opening: 20, closing: 0, demand: 330, subsidy: 0, other: 10, amount: 550 }, existing);
 assert.equal(revisedByAmt.duplicate, true);
 assert.equal(revisedByAmt.matchType, 'revised');

 // 4. Existing provisional reading
 const prov = detectDuplicateBill({ month: '2026-11', import: 210, export: 190, amount: 400 }, existing);
 assert.equal(prov.duplicate, true);
 assert.equal(prov.matchType, 'provisional');

 // 5. Different consumer / connection
 const diffConsumer = detectDuplicateBill({ ...existing[0], consumerNumber: 'ACC-99999' }, existing);
 assert.equal(diffConsumer.duplicate, true);
 assert.equal(diffConsumer.matchType, 'different_consumer');

 // 6. Unsupported / unreadable PDF (no extractable fields)
 const unsupported = detectDuplicateBill({}, existing);
 assert.equal(unsupported.duplicate, false);
 assert.equal(unsupported.matchType, 'unsupported');

 // Fresh month with zero values (not treated as missing!)
 const freshZero = detectDuplicateBill({ month: '2026-09', import: 0, export: 0, amount: 0 }, existing);
 assert.equal(freshZero.duplicate, false);
});

test('mergePreservingOptional retains manually entered generation, notes, and consumerNumber unless overwritten', () => {
 const existing = { month: '2026-10', generation: 312.5, notes: 'Inverter calibrated', consumerNumber: 'ACC-12345' };
 const imported = { month: '2026-10', import: 200, export: 150, notes: '' };
 const kept = mergePreservingOptional(existing, imported, false);
 assert.equal(kept.generation, 312.5);
 assert.equal(kept.notes, 'Inverter calibrated');
 assert.equal(kept.consumerNumber, 'ACC-12345');

 const overwritten = mergePreservingOptional(existing, imported, true);
 assert.equal(overwritten.generation, undefined);
 assert.equal(overwritten.notes, '');
});
