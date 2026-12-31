import test from 'node:test';
import assert from 'node:assert/strict';
import { detectDuplicateBill, mergePreservingOptional } from '../src/duplicateCheck.js';

test('detectDuplicateBill distinguishes exact, possible, and provisional duplicates', () => {
 const existing = [
  { month: '2026-10', import: 200, export: 150, opening: 20, closing: 0, demand: 330, subsidy: 0, other: 10, amount: 500, billNumber: 'INV-100' },
  { month: '2026-11', import: 100, export: 80, provisional: true, readingDate: '2026-11-15' }
 ];

 const exact = detectDuplicateBill({ ...existing[0] }, existing);
 assert.equal(exact.duplicate, true);
 assert.equal(exact.matchType, 'exact');
 assert.equal(exact.differences.length, 0);

 const revised = detectDuplicateBill({ ...existing[0], amount: 550 }, existing);
 assert.equal(revised.duplicate, true);
 assert.equal(revised.matchType, 'possible');
 assert.ok(revised.differences.some(d => d.key === 'amount'));

 const prov = detectDuplicateBill({ month: '2026-11', import: 210, export: 190, amount: 400 }, existing);
 assert.equal(prov.duplicate, true);
 assert.equal(prov.matchType, 'provisional');

 const fresh = detectDuplicateBill({ month: '2026-09', import: 180, export: 120, amount: 300 }, existing);
 assert.equal(fresh.duplicate, false);
});

test('mergePreservingOptional retains manually entered generation and notes unless overwritten', () => {
 const existing = { month: '2026-10', generation: 312.5, notes: 'Inverter calibrated' };
 const imported = { month: '2026-10', import: 200, export: 150, notes: '' };
 const kept = mergePreservingOptional(existing, imported, false);
 assert.equal(kept.generation, 312.5);
 assert.equal(kept.notes, 'Inverter calibrated');

 const overwritten = mergePreservingOptional(existing, imported, true);
 assert.equal(overwritten.generation, undefined);
 assert.equal(overwritten.notes, '');
});
