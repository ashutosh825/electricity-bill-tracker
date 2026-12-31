import test from 'node:test';
import assert from 'node:assert/strict';
import {
 analyzeLedgerConflict,
 canonicalJson,
 nextMonotonicTimestamp,
 reconcileLedgerWrite,
 saveCloudLedgerAtomic,
 timestampsEqual
} from '../src/cloudSync.js';

function makeMockSupabase(initialRow = null) {
 let row = initialRow ? structuredClone(initialRow) : null;
 let failNextUpdate = null;
 let failNextInsert = null;
 let writeSucceededButLostResponse = false;
 let lastQuery = null;

 const api = {
  getRow: () => (row ? structuredClone(row) : null),
  setRow: next => { row = next ? structuredClone(next) : null; },
  injectUpdateError: (err, commitBeforeFail = false) => {
   failNextUpdate = err;
   writeSucceededButLostResponse = commitBeforeFail;
  },
  injectInsertError: err => { failNextInsert = err; },
  lastQuery: () => lastQuery,
  from(table) {
   assert.equal(table, 'solar_ledgers');
   return {
    select() {
     const filters = {};
     return {
      eq(col, val) { filters[col] = val; return this; },
      async maybeSingle() {
       if (!row || (filters.user_id && row.user_id !== filters.user_id)) {
        return { data: null, error: null };
       }
       return { data: { payload: structuredClone(row.payload), updated_at: row.updated_at }, error: null };
      }
     };
    },
    insert(values) {
     lastQuery = { op: 'insert', values: structuredClone(values) };
     return {
      async select() {
       if (failNextInsert) {
        const err = failNextInsert;
        failNextInsert = null;
        return { data: null, error: err };
       }
       if (row && row.user_id === values.user_id) {
        return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
       }
       row = { user_id: values.user_id, payload: structuredClone(values.payload), updated_at: values.updated_at };
       return { data: [{ updated_at: row.updated_at }], error: null };
      }
     };
    },
    update(values) {
     const filters = {};
     lastQuery = { op: 'update', values: structuredClone(values), filters };
     return {
      eq(col, val) { filters[col] = val; return this; },
      async select() {
       if (failNextUpdate) {
        const err = failNextUpdate;
        const commit = writeSucceededButLostResponse;
        failNextUpdate = null;
        writeSucceededButLostResponse = false;
        if (commit && row && row.user_id === filters.user_id && timestampsEqual(row.updated_at, filters.updated_at)) {
         row = { user_id: row.user_id, payload: structuredClone(values.payload), updated_at: values.updated_at };
        }
        return { data: null, error: err };
       }
       if (!row || row.user_id !== filters.user_id) {
        return { data: [], error: null };
       }
       if (!timestampsEqual(row.updated_at, filters.updated_at)) {
        // Atomic conditional mismatch: do NOT overwrite!
        return { data: [], error: null };
       }
       row = { user_id: row.user_id, payload: structuredClone(values.payload), updated_at: values.updated_at };
       return { data: [{ updated_at: row.updated_at }], error: null };
      }
     };
    }
   };
  }
 };
 return api;
}

const baseLedger = {
 version: 1,
 bills: [
  { month: '2026-10', import: 200, export: 150, opening: 0, closing: 0, demand: 330, subsidy: 0, other: 0, amount: 400 },
  { month: '2026-11', import: 180, export: 220, opening: 0, closing: 40, demand: 330, subsidy: 0, other: 0, amount: 330 }
 ],
 updates: [],
 settings: { start: 4, energy: 6, payout: 2.5, distributor: 'PuVVNL' }
};

test('atomic conditional update commits when updated_at matches and advances timestamp', async () => {
 const t0 = '2026-12-30T10:00:00.000Z';
 const client = makeMockSupabase({ user_id: 'u1', payload: baseLedger, updated_at: t0 });
 const next = structuredClone(baseLedger);
 next.bills[0].amount = 420;
 const res = await saveCloudLedgerAtomic({
  client, uid: 'u1', nextPayload: next, basePayload: baseLedger, expectedUpdatedAt: t0, nowMs: Date.parse('2026-12-30T10:01:00.000Z')
 });
 assert.equal(res.status, 'saved');
 assert.equal(res.updatedAt, '2026-12-30T10:01:00.000Z');
 assert.equal(client.getRow().payload.bills[0].amount, 420);
});

test('two devices editing different bills detect conflict without overwriting and offer safe non-overlapping merge', async () => {
 const t0 = '2026-12-30T10:00:00.000Z';
 const phoneSaved = structuredClone(baseLedger);
 phoneSaved.bills[1].amount = 355; // phone edited Nov
 const tPhone = '2026-12-30T10:02:00.000Z';
 const client = makeMockSupabase({ user_id: 'u1', payload: phoneSaved, updated_at: tPhone });

 const laptopDraft = structuredClone(baseLedger);
 laptopDraft.bills[0].amount = 415; // laptop edited Oct

 const res = await saveCloudLedgerAtomic({
  client, uid: 'u1', nextPayload: laptopDraft, basePayload: baseLedger, expectedUpdatedAt: t0
 });
 assert.equal(res.status, 'conflict');
 // Server MUST retain phone's change untouched!
 assert.equal(client.getRow().payload.bills[1].amount, 355);
 assert.equal(client.getRow().payload.bills[0].amount, 400);
 // 3-way analyzer recognizes non-overlapping merge is possible
 assert.equal(res.diff.overlaps.length, 0);
 assert.equal(res.diff.canMerge, true);
 assert.equal(res.diff.mergedPayload.bills[0].amount, 415);
 assert.equal(res.diff.mergedPayload.bills[1].amount, 355);
});

test('two devices editing the same bill block automatic merge and preserve server data', async () => {
 const t0 = '2026-12-30T10:00:00.000Z';
 const phoneSaved = structuredClone(baseLedger);
 phoneSaved.bills[0].amount = 500;
 const client = makeMockSupabase({ user_id: 'u1', payload: phoneSaved, updated_at: '2026-12-30T10:05:00.000Z' });

 const laptopDraft = structuredClone(baseLedger);
 laptopDraft.bills[0].amount = 450;

 const res = await saveCloudLedgerAtomic({
  client, uid: 'u1', nextPayload: laptopDraft, basePayload: baseLedger, expectedUpdatedAt: t0
 });
 assert.equal(res.status, 'conflict');
 assert.equal(res.diff.canMerge, false);
 assert.equal(res.diff.overlaps.length, 1);
 assert.equal(res.diff.overlaps[0].month, '2026-10');
 assert.equal(client.getRow().payload.bills[0].amount, 500);
});

test('deleted record on server is not silently reintroduced by stale client', async () => {
 const server = structuredClone(baseLedger);
 server.bills = [server.bills[1]]; // deleted 2026-10 on phone
 const laptop = structuredClone(baseLedger);
 laptop.bills.push({ month: '2026-12', import: 100, export: 50, opening: 0, closing: 0, demand: 330, subsidy: 0, other: 0, amount: 330 });

 const diff = analyzeLedgerConflict(baseLedger, laptop, server);
 assert.equal(diff.canMerge, true);
 assert.equal(diff.mergedPayload.bills.some(b => b.month === '2026-10'), false);
 assert.equal(diff.mergedPayload.bills.some(b => b.month === '2026-12'), true);
});

test('uncertain write timeout after successful server commit reconciles as confirmed instead of re-writing', async () => {
 const t0 = '2026-12-30T10:00:00.000Z';
 const client = makeMockSupabase({ user_id: 'u1', payload: baseLedger, updated_at: t0 });
 const next = structuredClone(baseLedger);
 next.bills[0].amount = 499;

 client.injectUpdateError(new TypeError('Failed to fetch'), true); // commits server-side, drops response!
 const res = await saveCloudLedgerAtomic({
  client, uid: 'u1', nextPayload: next, basePayload: baseLedger, expectedUpdatedAt: t0, nowMs: Date.parse('2026-12-30T10:03:00.000Z')
 });
 assert.equal(res.status, 'error');
 assert.equal(res.uncertain, true);

 const recon = await reconcileLedgerWrite({
  client, uid: 'u1', expectedUpdatedAt: t0, attemptedUpdatedAt: res.attemptedUpdatedAt, attemptedPayload: next, basePayload: baseLedger
 });
 assert.equal(recon.status, 'confirmed');
 assert.equal(recon.payload.bills[0].amount, 499);
});

test('uncertain write followed by newer edit on another device reports conflict', async () => {
 const t0 = '2026-12-30T10:00:00.000Z';
 const otherDevice = structuredClone(baseLedger);
 otherDevice.bills[0].amount = 777;
 const client = makeMockSupabase({ user_id: 'u1', payload: otherDevice, updated_at: '2026-12-30T10:04:00.000Z' });

 const laptopAttempt = structuredClone(baseLedger);
 laptopAttempt.bills[0].amount = 499;
 const recon = await reconcileLedgerWrite({
  client, uid: 'u1', expectedUpdatedAt: t0, attemptedUpdatedAt: '2026-12-30T10:03:00.000Z', attemptedPayload: laptopAttempt, basePayload: baseLedger
 });
 assert.equal(recon.status, 'conflict');
 assert.equal(recon.serverPayload.bills[0].amount, 777);
});

test('simultaneous first-time ledger creation rejects duplicate insert with conflict', async () => {
 const other = structuredClone(baseLedger);
 const client = makeMockSupabase({ user_id: 'u1', payload: other, updated_at: '2026-12-30T09:59:59.000Z' });
 const res = await saveCloudLedgerAtomic({
  client, uid: 'u1', nextPayload: baseLedger, basePayload: null, expectedUpdatedAt: null
 });
 assert.equal(res.status, 'conflict');
 assert.equal(client.lastQuery().op, 'insert');
});

test('nextMonotonicTimestamp advances even when clock is behind previous server timestamp', () => {
 const prev = '2026-12-30T10:00:00.500Z';
 const next = nextMonotonicTimestamp(prev, Date.parse('2026-12-30T09:00:00.000Z'));
 assert.ok(Date.parse(next) > Date.parse(prev));
 assert.equal(canonicalJson({ b: 2, a: 1 }), canonicalJson({ a: 1, b: 2 }));
});

for (const firstSave of [false,true]) {
 test('lost response then edited draft saves the new amount, first save: '+firstSave, async()=>{
  const previous = firstSave ? null : '2026-12-30T10:00:00.000Z';
  const attemptedPayload = structuredClone(baseLedger);
  attemptedPayload.bills[0].amount = 450;
  const nextPayload = structuredClone(attemptedPayload);
  nextPayload.bills[0].amount = 475;
  const updated_at = '2026-12-30T10:03:00.000Z';
  const client = makeMockSupabase({user_id:'u1',payload:attemptedPayload,updated_at});
  const recon = await reconcileLedgerWrite({client,uid:'u1',expectedUpdatedAt:previous,attemptedPayload,nextPayload,basePayload:baseLedger});
  assert.equal(recon.status,'resume');
  const result = await saveCloudLedgerAtomic({client,uid:'u1',basePayload:recon.payload,expectedUpdatedAt:recon.updatedAt,nextPayload});
  assert.equal(result.status,'saved');
  assert.equal(result.payload.bills[0].amount,475);
 });
}

test('matching timestamp with different cloud contents cannot confirm a timed-out save',async()=>{
 const updated_at='2026-12-30T10:03:00.000Z';
 const client=makeMockSupabase({user_id:'u1',payload:baseLedger,updated_at});
 const attemptedPayload=structuredClone(baseLedger);
 attemptedPayload.bills[0].amount=4567;
 const result=await reconcileLedgerWrite({client,uid:'u1',expectedUpdatedAt:null,attemptedUpdatedAt:updated_at,attemptedPayload,basePayload:baseLedger});
 assert.equal(result.status,'conflict');
});
