import { validate } from './ledger.js';

export function canonicalJson(value) {
 if (value === null || value === undefined || typeof value !== 'object') {
  return JSON.stringify(value ?? null);
 }
 if (Array.isArray(value)) {
  return '[' + value.map(canonicalJson).join(',') + ']';
 }
 const keys = Object.keys(value).sort();
 return '{' + keys.filter(k => value[k] !== undefined).map(k => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}';
}

export function nextMonotonicTimestamp(previousIso, nowMs = Date.now()) {
 const prevMs = previousIso ? Date.parse(previousIso) : 0;
 const baseMs = Number.isFinite(prevMs) ? prevMs : 0;
 return new Date(Math.max(nowMs, baseMs + 1)).toISOString();
}

export function timestampsEqual(a, b) {
 if (!a || !b) return false;
 if (a === b) return true;
 const ta = Date.parse(a);
 const tb = Date.parse(b);
 return Number.isFinite(ta) && Number.isFinite(tb) && ta === tb;
}

function billMap(payload) {
 const map = new Map();
 for (const b of payload?.bills || []) {
  if (b && b.month) map.set(b.month, b);
 }
 return map;
}

function fieldDiffs(a, b) {
 const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
 const changed = [];
 for (const key of [...keys].sort()) {
  if (canonicalJson(a?.[key]) !== canonicalJson(b?.[key])) {
   changed.push({ key, from: a?.[key] ?? null, to: b?.[key] ?? null });
  }
 }
 return changed;
}

/**
 * 3-way conflict analyzer comparing base (last server-confirmed state),
 * local (what this device attempted to save), and server (current cloud state).
 * Never auto-merges overlapping financial records.
 */
export function analyzeLedgerConflict(base, local, server) {
 const safeBase = base || { version: 1, bills: [], updates: [], settings: {} };
 const safeLocal = local || { version: 1, bills: [], updates: [], settings: {} };
 const safeServer = server || { version: 1, bills: [], updates: [], settings: {} };

 const baseBills = billMap(safeBase);
 const localBills = billMap(safeLocal);
 const serverBills = billMap(safeServer);

 const allMonths = [...new Set([...baseBills.keys(), ...localBills.keys(), ...serverBills.keys()])].sort();
 const items = [];
 const overlaps = [];
 const mergedBillsMap = new Map(serverBills);

 for (const month of allMonths) {
  const b = baseBills.get(month) || null;
  const l = localBills.get(month) || null;
  const s = serverBills.get(month) || null;
  const bJ = canonicalJson(b);
  const lJ = canonicalJson(l);
  const sJ = canonicalJson(s);

  if (lJ === sJ) continue; // Both agree
  if (lJ === bJ) {
   // Only server changed (added, updated, or deleted) — keep server's version!
   items.push({
    scope: 'bill',
    month,
    kind: !s ? 'server-deleted' : !b ? 'server-added' : 'server-modified',
    overlap: false,
    fields: s && b ? fieldDiffs(b, s) : []
   });
   continue;
  }
  if (sJ === bJ) {
   // Only local changed — safe non-overlapping change!
   items.push({
    scope: 'bill',
    month,
    kind: !l ? 'local-deleted' : !b ? 'local-added' : 'local-modified',
    overlap: false,
    fields: l && b ? fieldDiffs(b, l) : []
   });
   if (l) mergedBillsMap.set(month, l);
   else mergedBillsMap.delete(month);
   continue;
  }
  // Both local and server changed this month differently -> OVERLAP!
  const overlapItem = {
   scope: 'bill',
   month,
   kind: !l || !s ? 'delete-modify-conflict' : 'both-modified',
   overlap: true,
   fields: fieldDiffs(s, l),
   localBill: l,
   serverBill: s
  };
  items.push(overlapItem);
  overlaps.push(overlapItem);
 }

 // Compare settings 3-way
 const baseSet = safeBase.settings || {};
 const localSet = safeLocal.settings || {};
 const serverSet = safeServer.settings || {};
 const settingKeys = [...new Set([...Object.keys(baseSet), ...Object.keys(localSet), ...Object.keys(serverSet)])].sort();
 const mergedSettings = { ...serverSet };

 for (const key of settingKeys) {
  const bJ = canonicalJson(baseSet[key]);
  const lJ = canonicalJson(localSet[key]);
  const sJ = canonicalJson(serverSet[key]);
  if (lJ === sJ) continue;
  if (lJ === bJ) {
   items.push({ scope: 'setting', key, kind: 'server-modified', overlap: false, from: baseSet[key] ?? null, to: serverSet[key] ?? null });
   continue;
  }
  if (sJ === bJ) {
   items.push({ scope: 'setting', key, kind: 'local-modified', overlap: false, from: baseSet[key] ?? null, to: localSet[key] ?? null });
   if (localSet[key] === undefined) delete mergedSettings[key];
   else mergedSettings[key] = localSet[key];
   continue;
  }
  const overlapItem = { scope: 'setting', key, kind: 'both-modified', overlap: true, from: serverSet[key] ?? null, to: localSet[key] ?? null };
  items.push(overlapItem);
  overlaps.push(overlapItem);
 }

 const canMerge = overlaps.length === 0 && items.some(i => i.kind.startsWith('local-'));
 let mergedPayload = null;
 if (canMerge) {
  const candidate = {
   version: 1,
   bills: [...mergedBillsMap.values()].sort((a, b) => a.month.localeCompare(b.month)),
   updates: safeServer.updates || [],
   settings: mergedSettings
  };
  try {
   mergedPayload = validate(candidate);
  } catch {
   mergedPayload = null;
  }
 }

 return {
  items,
  overlaps,
  canMerge: canMerge && !!mergedPayload,
  mergedPayload
 };
}

/**
 * Fetch the authoritative current cloud ledger along with its updated_at token.
 */
export async function readCloudLedger(client, uid) {
 const { data, error } = await client
  .from('solar_ledgers')
  .select('payload, updated_at')
  .eq('user_id', uid)
  .maybeSingle();
 if (error) throw error;
 if (!data) return { exists: false, payload: null, updatedAt: null };
 return {
  exists: true,
  payload: validate(data.payload),
  updatedAt: data.updated_at || null
 };
}

/**
 * Reconcile an uncertain write outcome (e.g., timeout or dropped response).
 * Never re-writes blindly; verifies whether the server actually committed the write.
 */
export async function reconcileLedgerWrite({ client, uid, expectedUpdatedAt, attemptedPayload, basePayload, nextPayload = attemptedPayload }) {
 const remote = await readCloudLedger(client, uid);
 // Timestamps alone cannot distinguish simultaneous writes from different devices.
 if (remote.exists && canonicalJson(remote.payload) === canonicalJson(attemptedPayload)) {
  return {
   status: canonicalJson(nextPayload) === canonicalJson(remote.payload) ? 'confirmed' : 'resume',
   payload: remote.payload,
   updatedAt: remote.updatedAt
  };
 }
 if (!remote.exists) {
  if (expectedUpdatedAt === null) return { status: 'safe-to-retry', remote };
  return {
   status: 'conflict',
   serverPayload: null,
   serverUpdatedAt: null,
   diff: analyzeLedgerConflict(basePayload, nextPayload, { version: 1, bills: [], updates: [], settings: {} })
  };
 }
 if (expectedUpdatedAt !== null && timestampsEqual(remote.updatedAt, expectedUpdatedAt)) {
  return { status: 'safe-to-retry', remote };
 }
 return {
  status: 'conflict',
  serverPayload: remote.payload,
  serverUpdatedAt: remote.updatedAt,
  diff: analyzeLedgerConflict(basePayload, nextPayload, remote.payload)
 };
}

/**
 * Atomically persist a ledger using optimistic concurrency control against updated_at.
 * - First-time save uses INSERT (fails safely with 23505 on simultaneous creation).
 * - Existing record save uses conditional UPDATE WHERE user_id = uid AND updated_at = expectedUpdatedAt.
 * - Zero rows returned on update signals a newer cloud version (conflict) without overwriting!
 */
export async function saveCloudLedgerAtomic({
 client,
 uid,
 nextPayload,
 basePayload,
 expectedUpdatedAt,
 nowMs = Date.now()
}) {
 validate(nextPayload);
 if (!uid) throw Error('Sign in and load records first');
 const attemptedUpdatedAt = nextMonotonicTimestamp(expectedUpdatedAt, nowMs);

 if (expectedUpdatedAt === null) {
  const { data, error } = await client
   .from('solar_ledgers')
   .insert({ user_id: uid, payload: nextPayload, updated_at: attemptedUpdatedAt })
   .select('updated_at');

  if (error) {
   if (error.code === '23505') {
    const remote = await readCloudLedger(client, uid);
    return {
     status: 'conflict',
     attemptedUpdatedAt,
     serverPayload: remote.payload,
     serverUpdatedAt: remote.updatedAt,
     diff: analyzeLedgerConflict(basePayload, nextPayload, remote.payload)
    };
   }
   return { status: 'error', error, uncertain: true, attemptedUpdatedAt };
  }
  const confirmedAt = (Array.isArray(data) ? data[0]?.updated_at : data?.updated_at) || attemptedUpdatedAt;
  return { status: 'saved', payload: nextPayload, updatedAt: confirmedAt };
 }

 const { data, error } = await client
  .from('solar_ledgers')
  .update({ payload: nextPayload, updated_at: attemptedUpdatedAt })
  .eq('user_id', uid)
  .eq('updated_at', expectedUpdatedAt)
  .select('updated_at');

 if (error) {
  const msg = String(error?.message || error || '');
  const uncertain = /failed to fetch|network|timeout|timed out|aborted|load failed|connection/i.test(msg);
  return { status: 'error', error, uncertain, attemptedUpdatedAt };
 }

 const updatedRows = Array.isArray(data) ? data : data ? [data] : [];
 if (updatedRows.length === 0) {
  // Conditional update matched zero rows -> newer cloud record exists (or row removed)!
  const remote = await readCloudLedger(client, uid);
  return {
   status: 'conflict',
   attemptedUpdatedAt,
   serverPayload: remote.payload,
   serverUpdatedAt: remote.updatedAt,
   diff: analyzeLedgerConflict(basePayload, nextPayload, remote.payload)
  };
 }

 return {
  status: 'saved',
  payload: nextPayload,
  updatedAt: updatedRows[0]?.updated_at || attemptedUpdatedAt
 };
}
