/**
 * Pure, framework-agnostic single-session helper utilities.
 * Designed for Supabase Free-plan server-authoritative session tracking.
 * Never logs or persists raw JWTs, passwords, or refresh tokens.
 */

export const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000];

const ACTIVE_WRITE_OUTCOMES = new Set(['active']);

function base64UrlDecode(segment) {
 if (!segment || typeof segment !== 'string') return null;
 try {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(segment.length / 4) * 4, '=');
  if (typeof atob === 'function') {
   return atob(padded);
  }
  return Buffer.from(padded, 'base64').toString('utf8');
 } catch {
  return null;
 }
}

/**
 * Extract the verified session_id claim from a Supabase access token JWT
 * purely for client-side tab/session comparison (server RLS ALWAYS re-verifies).
 */
export function extractJwtSessionId(accessToken) {
 if (!accessToken || typeof accessToken !== 'string') return null;
 const parts = accessToken.split('.');
 if (parts.length !== 3) return null;
 const decoded = base64UrlDecode(parts[1]);
 if (!decoded) return null;
 try {
  const payload = JSON.parse(decoded);
  return typeof payload?.session_id === 'string' && payload.session_id.trim()
   ? payload.session_id.trim()
   : null;
 } catch {
  return null;
 }
}

/**
 * Stable composite identity for an authenticated session (user + session ID).
 */
export function sessionIdentityKey(uid, sessionId) {
 if (!uid || !sessionId) return null;
 return `${String(uid).trim().toLowerCase()}:${String(sessionId).trim().toLowerCase()}`;
}

/**
 * Determine whether two auth state events belong to the exact same session
 * (e.g., multiple tabs, token refresh, focus, reload) versus a genuinely new login.
 */
export function isSameSession(knownSessionId, nextSessionId) {
 if (!knownSessionId || !nextSessionId) return false;
 return String(knownSessionId).trim().toLowerCase() === String(nextSessionId).trim().toLowerCase();
}

/**
 * Strictly decide whether a protected cloud write is permitted.
 * Only a confirmed 'active' outcome allows writes.
 */
export function isCloudWritePermitted(outcome) {
 return ACTIVE_WRITE_OUTCOMES.has(outcome);
}

/**
 * Distinguish confirmed server-side session replacement from transient network,
 * expired auth, unavailable RPC, or unrelated errors so temporary outages never
 * show a false "signed in from another session" popup.
 */
export function classifySessionCheckResult({ status, error, offline = false }) {
 if (offline) return 'offline';
 if (error) {
  const msg = String(error?.message || error || '');
  const code = String(error?.code || '');
  if (code === 'PGRST202' || code === '42883' || /could not find the function|does not exist/i.test(msg)) {
   return 'unavailable';
  }
  if (code === '42501' || /jwt expired|auth session missing|session_not_found|invalid token/i.test(msg)) {
   return 'expired';
  }
  if (/failed to fetch|network|timeout|timed out|offline|load failed|connection|aborted/i.test(msg)) {
   return 'network_error';
  }
  if (Number(error?.status || error?.statusCode) >= 500 || code.startsWith('5')) {
   return 'network_error';
  }
  return 'error';
 }
 if (status === 'active') return 'active';
 if (status === 'replaced') return 'replaced';
 if (status === 'unregistered') return 'unregistered';
 if (status === 'invalid_session' || status === 'unauthenticated') return 'expired';
 return 'error';
}

/**
 * User-friendly copy for non-active session verification states.
 * Never leaks raw database error text, tokens, or stack traces.
 */
export function formatSessionErrorCopy(outcome) {
 if (outcome === 'unavailable') {
  return {
   title: 'Unable to verify your session',
   message: 'The session verification service is temporarily unavailable. Please try again in a moment.',
   canRetry: true
  };
 }
 if (outcome === 'expired') {
  return {
   title: 'Your session has expired',
   message: 'Please sign in again to continue managing your electricity records.',
   canRetry: false
  };
 }
 if (outcome === 'offline') {
  return {
   title: 'Unable to verify your session',
   message: "You're offline. We couldn't connect to the server to verify your session. Please check your internet connection and try again.",
   canRetry: true
  };
 }
 return {
  title: 'Unable to verify your session',
  message: "We couldn't connect to the server to verify your session. Please check your internet connection and try again.",
  canRetry: true
 };
}

/**
 * Register the current Supabase session with the server-authoritative RPC.
 * Never passes client-supplied user IDs, session IDs, or timestamps.
 */
export async function registerActiveSession(client, { offline = false } = {}) {
 if (offline) return { ok: false, outcome: 'offline', replacedPrevious: false };
 try {
  const { data, error } = await client.rpc('register_active_session');
  if (error) return { ok: false, outcome: classifySessionCheckResult({ error }), replacedPrevious: false };
  const status = data?.status;
  const outcome = classifySessionCheckResult({ status });
  return {
   ok: outcome === 'active',
   outcome,
   replacedPrevious: !!data?.replaced_previous
  };
 } catch (error) {
  return { ok: false, outcome: classifySessionCheckResult({ error }), replacedPrevious: false };
 }
}

/**
 * Check whether the current session is still the authoritative active session.
 */
export async function checkActiveSession(client, { offline = false } = {}) {
 if (offline) return { outcome: 'offline' };
 try {
  const { data, error } = await client.rpc('check_active_session');
  if (error) return { outcome: classifySessionCheckResult({ error }) };
  return { outcome: classifySessionCheckResult({ status: data }) };
 } catch (error) {
  return { outcome: classifySessionCheckResult({ error }) };
 }
}

/**
 * Safely sign out ONLY the local session identified by `expectedSessionId`.
 * Prevents an older tab or session from ever terminating a newer authorised
 * session that has already replaced it in shared browser storage.
 */
export async function signOutCurrentSession({ client, expectedSessionId } = {}) {
 if (!client?.auth) return { signedOut: false, reason: 'missing_client' };
 try {
  if (expectedSessionId) {
   const { data } = await client.auth.getSession();
   const currentStoredSid = extractJwtSessionId(data?.session?.access_token);
   if (currentStoredSid && !isSameSession(currentStoredSid, expectedSessionId)) {
    return { signedOut: false, reason: 'newer_session_present' };
   }
  }
  await client.auth.signOut({ scope: 'local' });
  return { signedOut: true, reason: 'local_cleared' };
 } catch {
  return { signedOut: false, reason: 'signout_error' };
 }
}

/**
 * Backward-compatible wrapper used when a session is confirmed replaced.
 */
export async function signOutIfReplacedLocal({ client, replacedSessionId }) {
 if (!replacedSessionId) return { signedOut: false, reason: 'missing_session' };
 const res = await signOutCurrentSession({ client, expectedSessionId: replacedSessionId });
 if (res.signedOut) return { signedOut: true, reason: 'replaced_local_cleared' };
 return res;
}
