import React from 'react';

function Illustration({ kind }) {
 if (kind === 'dashboard') {
  return (
   <svg className="empty-art empty-art-float" width="76" height="64" viewBox="0 0 76 64" fill="none" aria-hidden="true">
    <rect x="6" y="14" width="64" height="42" rx="8" fill="#eef5ee" stroke="#c3d9c6" strokeWidth="1.8" />
    <path d="M18 44v-9M30 44V26M42 44V32M54 44V22" stroke="#2f7d5e" strokeWidth="4.5" strokeLinecap="round" />
    <circle cx="58" cy="14" r="9" fill="#faefd2" stroke="#e2c26b" strokeWidth="1.6" />
    <path d="M58 9v10M53 14h10" stroke="#c89228" strokeWidth="1.6" strokeLinecap="round" />
   </svg>
  );
 }
 if (kind === 'bills') {
  return (
   <svg className="empty-art empty-art-float" width="70" height="64" viewBox="0 0 70 64" fill="none" aria-hidden="true">
    <rect x="14" y="8" width="42" height="48" rx="7" fill="#eef5ee" stroke="#c3d9c6" strokeWidth="1.8" />
    <path d="M23 21h24M23 30h18M23 39h14" stroke="#7ea68c" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="48" cy="46" r="10" fill="#155b43" />
    <path d="M48 41.5v9M43.5 46h9" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
   </svg>
  );
 }
 if (kind === 'compare') {
  return (
   <svg className="empty-art empty-art-float" width="74" height="64" viewBox="0 0 74 64" fill="none" aria-hidden="true">
    <rect x="8" y="16" width="24" height="36" rx="5" fill="#e6f2e8" stroke="#377d60" strokeWidth="1.7" />
    <rect x="42" y="10" width="24" height="42" rx="5" fill="#fbf3dc" stroke="#dfb14e" strokeWidth="1.7" />
    <path d="M26 32h22M44 28l4 4-4 4" stroke="#155b43" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
   </svg>
  );
 }
 if (kind === 'alerts') {
  return (
   <svg className="empty-art empty-art-pulse" width="66" height="64" viewBox="0 0 66 64" fill="none" aria-hidden="true">
    <circle cx="33" cy="32" r="24" fill="#e8f4ea" stroke="#b9d8be" strokeWidth="1.8" />
    <path d="m22.5 32.5 7 7 14-14.5" stroke="#155b43" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
   </svg>
  );
 }
 if (kind === 'filter') {
  return (
   <svg className="empty-art empty-art-float" width="68" height="60" viewBox="0 0 68 60" fill="none" aria-hidden="true">
    <circle cx="30" cy="27" r="16" fill="#eef5ee" stroke="#7ea68c" strokeWidth="2.2" />
    <path d="m42 39 11 11" stroke="#155b43" strokeWidth="3" strokeLinecap="round" />
    <path d="M24 27h12" stroke="#7ea68c" strokeWidth="2.2" strokeLinecap="round" />
   </svg>
  );
 }
 if (kind === 'updates') {
  return (
   <svg className="empty-art empty-art-float" width="68" height="60" viewBox="0 0 68 60" fill="none" aria-hidden="true">
    <path d="M12 14h20a6 6 0 0 1 6 6v28a5 5 0 0 0-5-5H12V14Z" fill="#eef5ee" stroke="#7ea68c" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M56 14H36a6 6 0 0 0-6 6v28a5 5 0 0 1 5-5h21V14Z" fill="#f7faf7" stroke="#c3d9c6" strokeWidth="1.8" strokeLinejoin="round" />
   </svg>
  );
 }
 // chart
 return (
  <svg className="empty-art empty-art-float" width="64" height="44" viewBox="0 0 64 44" fill="none" aria-hidden="true">
   <path d="M8 36h48" stroke="#c3d9c6" strokeWidth="2" strokeLinecap="round" />
   <rect x="14" y="24" width="8" height="12" rx="2" fill="#d8e8da" />
   <rect x="28" y="14" width="8" height="22" rx="2" fill="#b7d5bc" />
   <rect x="42" y="20" width="8" height="16" rx="2" fill="#f0dfa8" />
  </svg>
 );
}

export default function EmptyState({
 kind = 'bills',
 title,
 description,
 actionLabel,
 onAction,
 actionVariant = 'outline',
 compact = false
}) {
 return (
  <div className={'empty-state' + (compact ? ' is-compact' : '')} role="status">
   <Illustration kind={kind} />
   <h3>{title}</h3>
   {description && <p className="muted">{description}</p>}
   {actionLabel && onAction && (
    <button
     type="button"
     className={actionVariant === 'primary' ? '' : 'outline'}
     onClick={onAction}
    >
     {actionLabel}
    </button>
   )}
  </div>
 );
}
