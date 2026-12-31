import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { motionDisabled } from './motion.js';

const ToastContext = createContext(null);

const DURATIONS = {
 success: 3000,
 info: 4000,
 warning: 6000,
 error: 8500
};

let seq = 0;

function ToastIcon({ type }) {
 if (type === 'success') {
  return (
   <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <circle cx="10" cy="10" r="8.5" stroke="currentColor" strokeWidth="1.7" />
    <path d="m6.5 10.2 2.3 2.3 4.7-4.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
   </svg>
  );
 }
 if (type === 'error') {
  return (
   <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <circle cx="10" cy="10" r="8.5" stroke="currentColor" strokeWidth="1.7" />
    <path d="M10 6.2v4.6M10 13.5v.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
   </svg>
  );
 }
 if (type === 'warning') {
  return (
   <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M10 2.8 18 16.5H2L10 2.8Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M10 8.2v3.7M10 14.1v.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
   </svg>
  );
 }
 return (
  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
   <circle cx="10" cy="10" r="8.5" stroke="currentColor" strokeWidth="1.7" />
   <path d="M10 9.2v4.4M10 6.4v.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
 );
}

export function ToastProvider({ children }) {
 const [items, setItems] = useState([]);
 const timersRef = useRef(new Map());
 const dismissRef = useRef(null);

 const remove = useCallback(id => {
  const timer = timersRef.current.get(id);
  if (timer) {
   clearTimeout(timer);
   timersRef.current.delete(id);
  }
  setItems(prev => prev.filter(t => t.id !== id));
 }, []);

 const dismiss = useCallback(id => {
  if (motionDisabled()) {
   remove(id);
   return;
  }
  setItems(prev => prev.map(t => (t.id === id ? { ...t, leaving: true } : t)));
  const exitTimer = setTimeout(() => remove(id), 210);
  timersRef.current.set('exit-' + id, exitTimer);
 }, [remove]);

 dismissRef.current = dismiss;

 const notify = useCallback((message, type = 'success', options = {}) => {
  const clean = String(message || '').trim();
  if (!clean) return null;
  const duration = options.duration ?? DURATIONS[type] ?? 3500;
  let newId = null;

  setItems(prev => {
   // Avoid duplicate active notifications with the same text and type
   const duplicate = prev.find(t => !t.leaving && t.message === clean && t.type === type);
   if (duplicate) return prev;
   newId = ++seq;
   const next = [...prev, { id: newId, message: clean, type, leaving: false }];
   return next.length > 3 ? next.slice(next.length - 3) : next;
  });

  if (newId !== null && duration > 0) {
   const timer = setTimeout(() => dismissRef.current?.(newId), duration);
   timersRef.current.set(newId, timer);
  }
  return newId;
 }, []);

 useEffect(() => {
  const map = timersRef.current;
  return () => {
   for (const t of map.values()) clearTimeout(t);
   map.clear();
  };
 }, []);

 useEffect(() => {
  const hasVisible = items.some(t => !t.leaving);
  document.documentElement.dataset.hasToast = hasVisible ? 'true' : 'false';
  return () => { delete document.documentElement.dataset.hasToast; };
 }, [items]);

 const value = React.useMemo(() => ({
  notify,
  dismiss,
  success: (msg, opts) => notify(msg, 'success', opts),
  error: (msg, opts) => notify(msg, 'error', opts),
  warning: (msg, opts) => notify(msg, 'warning', opts),
  info: (msg, opts) => notify(msg, 'info', opts)
 }), [notify, dismiss]);

 const polite = items.filter(t => t.type !== 'error');
 const assertive = items.filter(t => t.type === 'error');

 return (
  <ToastContext.Provider value={value}>
   {children}
   <div className="toast-viewport" aria-label="Notifications">
    <div aria-live="polite" aria-atomic="false" className="toast-stack">
     {polite.map(t => (
      <div key={t.id} className={`ebt-toast toast-${t.type}${t.leaving ? ' is-leaving' : ''}`} role="status">
       <span className="ebt-toast-icon"><ToastIcon type={t.type} /></span>
       <span className="ebt-toast-text">{t.message}</span>
       <button type="button" className="ebt-toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss notification">
        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
         <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
       </button>
      </div>
     ))}
    </div>
    <div aria-live="assertive" aria-atomic="false" className="toast-stack">
     {assertive.map(t => (
      <div key={t.id} className={`ebt-toast toast-error${t.leaving ? ' is-leaving' : ''}`} role="alert">
       <span className="ebt-toast-icon"><ToastIcon type="error" /></span>
       <span className="ebt-toast-text">{t.message}</span>
       <button type="button" className="ebt-toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss notification">
        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
         <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
       </button>
      </div>
     ))}
    </div>
   </div>
  </ToastContext.Provider>
 );
}

export function useToast() {
 return useContext(ToastContext) || {
  notify: () => {},
  dismiss: () => {},
  success: () => {},
  error: () => {},
  warning: () => {},
  info: () => {}
 };
}
