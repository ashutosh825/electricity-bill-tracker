/**
 * Classify runtime / Supabase / fetch errors into safe, user-friendly categories
 * without exposing raw SQL errors, stack traces, or sensitive tokens.
 */
export function classifyError(error) {
 const msg = String(error?.message || error || '').trim();
 const status = Number(error?.status || error?.statusCode || 0);
 const code = String(error?.code || '');

 if (
  (typeof navigator !== 'undefined' && navigator.onLine === false) ||
  /failed to fetch|networkerror|network request failed|load failed|err_internet_disconnected|timed out|timeout|offline/i.test(msg)
 ) {
  return {
   kind: 'network',
   retryable: true,
   message: 'Unable to reach the server. Please check your connection and try again.'
  };
 }

 if (
  status === 401 ||
  status === 403 ||
  code === 'PGRST301' ||
  /jwt expired|invalid token|not authenticated|session.*expired|auth session missing|sign in/i.test(msg)
 ) {
  return {
   kind: 'auth',
   retryable: false,
   message: 'Your session is no longer active. Please sign in again to save your changes.'
  };
 }

 if (
  status === 400 ||
  status === 422 ||
  /invalid|must be|enter a|cannot|required|duplicate|at least|do not match|not negative|exceed/i.test(msg)
 ) {
  return {
   kind: 'validation',
   retryable: false,
   message: msg.length <= 160 ? msg : 'Please check your entered values and try again.'
  };
 }

 if (status === 429 || /rate limit/i.test(msg)) {
  return {
   kind: 'rate_limit',
   retryable: true,
   message: 'Too many requests right now. Please wait a moment and try again.'
  };
 }

 if (status >= 500 || code.startsWith('5') || /internal server error|bad gateway|service unavailable/i.test(msg)) {
  return {
   kind: 'server',
   retryable: true,
   message: 'The service is temporarily unavailable. Please try again in a moment.'
  };
 }

 return {
  kind: 'unknown',
  retryable: true,
  message: 'Unable to save your changes. Please check your connection and try again.'
 };
}

export function isNetworkError(error) {
 return classifyError(error).kind === 'network';
}
