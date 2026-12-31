export const PAGE_TO_TAB = Object.freeze({
 'Dashboard': 'dashboard',
 'Monthly bills': 'bills',
 'Month dashboard': 'bills',
 'Comparison': 'comparison',
 'Alerts': 'alerts',
 'Settings': 'preferences',
 'Utility updates': 'updates'
});

export const TAB_TO_PAGE = Object.freeze({
 dashboard: 'Dashboard',
 bills: 'Monthly bills',
 comparison: 'Comparison',
 alerts: 'Alerts',
 preferences: 'Settings',
 updates: 'Utility updates'
});

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidMonth(value) {
 return typeof value === 'string' && MONTH_RE.test(value);
}

/**
 * Parse URL search string into a validated route { page, month, hasTab }.
 * Invalid or missing parameters fall back safely to Dashboard.
 * Never reads or exposes sensitive parameters.
 */
export function parseRoute(search = '') {
 const params = new URLSearchParams(search || '');
 const rawTab = (params.get('tab') || '').trim().toLowerCase();
 const rawMonth = (params.get('month') || '').trim();
 const rawHistory = (params.get('history') || '').trim().toLowerCase();
 if (!rawTab || !Object.prototype.hasOwnProperty.call(TAB_TO_PAGE, rawTab)) {
  return { page: 'Dashboard', month: null, hasTab: !!rawTab, valid: !rawTab };
 }
 if (rawTab === 'bills' && isValidMonth(rawMonth)) {
  return { page: 'Month dashboard', month: rawMonth, hasTab: true, valid: true };
 }
 if (rawTab === 'updates' && rawHistory === 'all') {
  return { page: TAB_TO_PAGE[rawTab], month: null, history: 'all', hasTab: true, valid: true };
 }
 return { page: TAB_TO_PAGE[rawTab], month: null, hasTab: true, valid: true };
}

/**
 * Build a clean query string containing only tab, (for Month dashboard) month,
 * and (for Official updates full history) history=all.
 * Preserves Supabase auth=recovery only if explicitly active.
 */
export function buildRouteSearch(page, month = null, currentSearch = '', options = {}) {
 const tab = PAGE_TO_TAB[page] || 'dashboard';
 const next = new URLSearchParams();
 next.set('tab', tab);
 if (page === 'Month dashboard' && isValidMonth(month)) {
  next.set('month', month);
 }
 if (page === 'Utility updates' && options?.history === 'all') {
  next.set('history', 'all');
 }
 if (currentSearch) {
  const existing = new URLSearchParams(currentSearch);
  if (existing.get('auth') === 'recovery') next.set('auth', 'recovery');
 }
 return '?' + next.toString();
}

/**
 * Determine whether the URL currently contains an active OAuth, verification,
 * or password-recovery callback parameter that must not be overwritten.
 */
export function isAuthCallbackUrl(search = '', hash = '') {
 const s = new URLSearchParams(search || '');
 if (s.get('auth') === 'recovery' || s.has('code') || s.has('token_hash') || s.has('error_description')) {
  return true;
 }
 const h = new URLSearchParams((hash || '').replace(/^#/, ''));
 return h.has('access_token') || h.has('refresh_token') || h.get('type') === 'recovery' || h.get('type') === 'signup' || h.get('type') === 'magiclink';
}

/**
 * Compute the annual cycle starting year that contains a given YYYY-MM month.
 */
export function cycleYearForMonth(month, startMonth = 4) {
 if (!isValidMonth(month)) return null;
 const y = Number(month.slice(0, 4));
 const m = Number(month.slice(5, 7));
 const s = Number.isInteger(startMonth) && startMonth >= 1 && startMonth <= 12 ? startMonth : 4;
 return m < s ? y - 1 : y;
}
