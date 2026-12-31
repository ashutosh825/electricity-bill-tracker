/**
 * Pure, framework-agnostic single-session helper utilities.
 * Designed for Supabase Free-plan server-authoritative session tracking.
 * Never logs or persists raw JWTs, passwords, or refresh tokens.
 */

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
 * Determine whether two auth state events belong to the exact same session
 * (e.g., multiple tabs, token refresh, focus, reload) versus a genuinely new login.
 */
export function isSameSession(knownSessionId, nextSessionId) {
 if (!knownSessionId || !nextSessionId) return false;
 return String(knownSessionId).trim().toLowerCase() === String(nextSessionId).trim().toLowerCase();
}

/**
 * Distinguish confirmed server-side session replacement from transient network,
 * expired auth, or unrelated errors so temporary outages never show a false
 * "signed in from another session" popup.
 */
export function classifySessionCheckResult({ status, error, offline = false }) {
 if (offline) return 'offline';
 if (error) {
  const msg = String(error?.message || error || '');
  const code = String(error?.code || '');
  if (code === 'PGRST202' || code === '42883' || /could not find the function|does not exist/i.test(msg)) {
   return 'unavailable';
  }
  if (code === '42501' || /jwt expired|auth session missing|session_not_found/i.test(msg)) {
   return 'expired';
  }
  if (/failed to fetch|network|timeout|timed out|offline|load failed|connection/i.test(msg)) {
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
 * Register the current Supabase session with the server-authoritative RPC.
 * Never passes client-supplied user IDs, session IDs, or timestamps.
 */
export async function registerActiveSession(client) {
 const { data, error } = await client.rpc('register_active_session');
 if (error) return { ok: false, outcome: classifySessionCheckResult({ error }) };
 const status = data?.status;
 return {
  ok: status === 'active',
  outcome: status === 'active' ? 'active' : status === 'replaced' ? 'replaced' : 'expired',
  replacedPrevious: !!data?.replaced_previous
 };
}

/**
 * Check whether the current session is still the authoritative active session.
 */
export async function checkActiveSession(client, { offline = false } = {}) {
 if (offline) return { outcome: 'offline' };
 const { data, error } = await client.rpc('check_active_session');
 if (error) return { outcome: classifySessionCheckResult({ error }) };
 return { outcome: classifySessionCheckResult({ status: data }) };
}

/**
 * Safely sign out ONLY the local replaced session, and ONLY if the currently
 * stored browser auth session still matches `replacedSessionId`.
 * Prevents an older tab from accidentally clearing a newer login established
 * in another tab sharing browser storage.
 */
export async function signOutIfReplacedLocal({ client, replacedSessionId }) {
 if (!client?.auth || !replacedSessionId) return { signedOut: false, reason: 'missing_session' };
 try {
  const { data } = await client.auth.getSession();
  const currentStoredSid = extractJwtSessionId(data?.session?.access_token);
  if (currentStoredSid && !isSameSession(currentStoredSid, replacedSessionId)) {
   // Storage was already updated to a newer authorised session in another tab.
   return { signedOut: false, reason: 'newer_session_present' };
  }
  await client.auth.signOut({ scope: 'local' });
  return { signedOut: true, reason: 'replaced_local_cleared' };
 } catch {
  return { signedOut: false, reason: 'signout_error' };
 }
}
