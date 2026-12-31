import React, { useLayoutEffect, useRef, useState } from 'react';
import { closeDialog, openDialog } from './dialogMotion.js';
import { monthNames } from './ledger.js';

const monthLabel = m => (m && /^\d{4}-\d{2}$/.test(m) ? `${monthNames[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}` : m);

const SETTING_LABELS = {
 start: 'Annual cycle start month',
 distributor: 'Distribution utility',
 energy: 'Estimated energy rate',
 payout: 'Settlement payout rate',
 solarCapacity: 'Solar array capacity',
 location: 'Location',
 animations: 'Animations preference',
 tariffOverride: 'Custom tariff override'
};

function describeItem(item) {
 if (item.scope === 'bill') {
  const m = monthLabel(item.month);
  switch (item.kind) {
   case 'server-added': return { label: m, detail: 'Added on another device', tone: 'server' };
   case 'server-deleted': return { label: m, detail: 'Deleted on another device', tone: 'warning' };
   case 'server-modified': return { label: m, detail: 'Updated on another device', tone: 'server' };
   case 'local-added': return { label: m, detail: 'Added in this session', tone: 'local' };
   case 'local-deleted': return { label: m, detail: 'Deleted in this session', tone: 'local' };
   case 'local-modified': return { label: m, detail: 'Edited in this session', tone: 'local' };
   case 'delete-modify-conflict': return { label: m, detail: 'Deleted on one device and edited on another', tone: 'conflict' };
   default: return { label: m, detail: 'Modified differently on both devices', tone: 'conflict' };
  }
 }
 const name = SETTING_LABELS[item.key] || item.key;
 if (item.kind === 'both-modified') return { label: name, detail: 'Changed differently on both devices', tone: 'conflict' };
 if (item.kind === 'server-modified') return { label: name, detail: 'Changed on another device', tone: 'server' };
 return { label: name, detail: 'Changed in this session', tone: 'local' };
}

function fmtVal(v) {
 if (v === null || v === undefined || v === '') return '—';
 if (typeof v === 'object') return JSON.stringify(v);
 return String(v);
}

export default function ConflictDialog({ conflict, busy, onLoadLatest, onKeepEditing, onApplyMerged, origin = null }) {
 const ref = useRef(null);
 const titleId = React.useId();
 const [showDetails, setShowDetails] = useState(false);

 useLayoutEffect(() => {
  const el = ref.current;
  if (el && !el.open) openDialog(el, origin);
  return () => { if (el?.open) el.close(); };
 }, []);

 const items = conflict?.diff?.items || [];
 const overlaps = conflict?.diff?.overlaps || [];
 const canMerge = !!conflict?.diff?.canMerge && !!conflict?.diff?.mergedPayload;

 async function run(fn) {
  await closeDialog(ref.current, origin);
  fn?.();
 }

 return (
  <dialog
   ref={ref}
   className="account-dialog savings-dialog conflict-dialog"
   aria-labelledby={titleId}
   onCancel={e => { e.preventDefault(); if (!busy) run(onKeepEditing); }}
   onClick={e => { if (e.target === e.currentTarget && !busy) run(onKeepEditing); }}
  >
   <div className="savings-dialog-content">
    <header className="savings-dialog-head">
     <div>
      <div className="alert-detail-month">Cloud sync protection</div>
      <h2 id={titleId}>Newer changes detected</h2>
     </div>
     <button type="button" className="account-close" aria-label="Keep editing" onClick={() => run(onKeepEditing)} disabled={busy}>
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
       <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
     </button>
    </header>
    <p className="muted conflict-desc">
     Your electricity records were updated on another device. Review the latest changes before saving to avoid losing data.
    </p>
    <div className="conflict-summary">
     {overlaps.length > 0 ? (
      <p className="conflict-badge conflict-badge-warn">
       {overlaps.length} overlapping {overlaps.length === 1 ? 'change requires' : 'changes require'} manual review.
      </p>
     ) : canMerge ? (
      <p className="conflict-badge conflict-badge-safe">
       All changes affect separate months or settings. You can preview and apply the non-overlapping merge below.
      </p>
     ) : (
      <p className="conflict-badge conflict-badge-info">
       Load the latest records before making further updates.
      </p>
     )}
    </div>
    {showDetails && items.length > 0 && (
     <div className="conflict-details" role="region" aria-label="Comparison of changed months and settings">
      <table className="dup-diff-table">
       <thead>
        <tr>
         <th>Record</th>
         <th>Status</th>
         <th>Changed fields</th>
        </tr>
       </thead>
       <tbody>
        {items.map((item, idx) => {
         const meta = describeItem(item);
         return (
          <tr key={`${item.scope}-${item.month || item.key}-${idx}`}>
           <td><b>{meta.label}</b></td>
           <td className={`conflict-tone-${meta.tone}`}>{meta.detail}</td>
           <td>
            {item.fields?.length
             ? item.fields.slice(0, 6).map(f => (
                <div key={f.key} className="conflict-field-line">
                 <span>{f.key}:</span> {fmtVal(f.from)} → <b>{fmtVal(f.to)}</b>
                </div>
               ))
             : item.scope === 'setting'
              ? `${fmtVal(item.from)} → ${fmtVal(item.to)}`
              : '—'}
           </td>
          </tr>
         );
        })}
       </tbody>
      </table>
     </div>
    )}
    <footer className="conflict-actions">
     {items.length > 0 && (
      <button type="button" className="secondary" onClick={() => setShowDetails(v => !v)} disabled={busy}>
       {showDetails ? 'Hide changes' : 'Review changes'}
      </button>
     )}
     <button type="button" className="outline" onClick={() => run(onLoadLatest)} disabled={busy}>
      Load latest data
     </button>
     {canMerge && (
      <button type="button" onClick={() => run(() => onApplyMerged(conflict.diff.mergedPayload))} disabled={busy}>
       Confirm &amp; merge
      </button>
     )}
     <button type="button" className="outline" onClick={() => run(onKeepEditing)} disabled={busy}>
      Keep editing
     </button>
    </footer>
   </div>
  </dialog>
 );
}
