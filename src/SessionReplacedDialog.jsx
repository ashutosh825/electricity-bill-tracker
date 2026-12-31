import React, { useEffect, useId, useRef } from 'react';
import { openDialog } from './dialogMotion.js';

/**
 * Dedicated blocking dialog shown when the current session is confirmed to have
 * been replaced by a newer login. Remains visible until acknowledged and offers
 * only "Return to sign in" (never "Continue session" or "Stay signed in").
 */
export default function SessionReplacedDialog({ onAcknowledge }) {
 const ref = useRef(null);
 const titleId = useId();
 const descId = useId();

 useEffect(() => {
  const el = ref.current;
  if (el && !el.open) openDialog(el, null);
  return () => {
   if (el?.open) el.close();
  };
 }, []);

 return (
  <dialog
   ref={ref}
   className="account-dialog session-replaced-dialog"
   role="alertdialog"
   aria-modal="true"
   aria-labelledby={titleId}
   aria-describedby={descId}
   onCancel={e => {
    e.preventDefault();
    onAcknowledge?.();
   }}
  >
   <div className="session-replaced-body">
    <span className="session-replaced-icon" aria-hidden="true">
     <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path d="M12 3l7 3v5c0 4.8-3 8.9-7 10-4-1.1-7-5.2-7-10V6l7-3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M12 8.5v4.5M12 16h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
     </svg>
    </span>
    <h2 id={titleId}>You&apos;ve been signed out</h2>
    <p id={descId}>
     Your account was signed in from another session. For your security, only one active session is allowed at a time.
    </p>
    <div className="session-replaced-actions">
     <button type="button" autoFocus onClick={() => onAcknowledge?.()}>
      Return to sign in
     </button>
    </div>
   </div>
  </dialog>
 );
}
