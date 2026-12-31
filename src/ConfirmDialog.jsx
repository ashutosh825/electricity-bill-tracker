import React, { useLayoutEffect, useRef } from 'react';
import { closeDialog, openDialog } from './dialogMotion.js';

/**
 * Reusable confirmation modal built on native <dialog> + shared click-origin WAAPI animations.
 * Avoids window.confirm stacking issues and keeps focus management clean.
 */
export default function ConfirmDialog({
 title,
 message,
 confirmLabel = 'Confirm',
 cancelLabel = 'Cancel',
 confirmTone = 'primary',
 onConfirm,
 onCancel,
 origin = null,
 children = null
}) {
 const ref = useRef(null);
 const titleId = React.useId();

 useLayoutEffect(() => {
  const el = ref.current;
  if (el && !el.open) openDialog(el, origin);
  return () => { if (el?.open) el.close(); };
 }, []);

 async function handleCancel() {
  await closeDialog(ref.current, origin);
  onCancel?.();
 }

 async function handleConfirm() {
  await closeDialog(ref.current, origin);
  onConfirm?.();
 }

 return (
  <dialog
   ref={ref}
   className="account-dialog confirm-dialog"
   aria-labelledby={titleId}
   onCancel={e => { e.preventDefault(); handleCancel(); }}
   onClick={e => { if (e.target === e.currentTarget) handleCancel(); }}
  >
   <div className="confirm-dialog-body">
    <h2 id={titleId}>{title}</h2>
    {message && <p className="muted">{message}</p>}
    {children}
    <div className="confirm-dialog-actions">
     <button type="button" className="outline" autoFocus onClick={handleCancel}>{cancelLabel}</button>
     <button
      type="button"
      className={confirmTone === 'danger' ? 'danger-solid' : ''}
      onClick={handleConfirm}
     >
      {confirmLabel}
     </button>
    </div>
   </div>
  </dialog>
 );
}
