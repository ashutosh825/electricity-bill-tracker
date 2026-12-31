import test from 'node:test';
import assert from 'node:assert/strict';
import {
 RETRY_DELAYS_MS,
 extractJwtSessionId,
 sessionIdentityKey,
 isSameSession,
 isCloudWritePermitted,
 classifySessionCheckResult,
 formatSessionErrorCopy,
 registerActiveSession,
 checkActiveSession,
 signOutCurrentSession,
 signOutIfReplacedLocal
} from '../src/sessionManager.js';

function makeJwt(payload) {
 const enc = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
 return `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc(payload)}.sig`;
}

test('RETRY_DELAYS_MS uses bounded exponential backoff (1s, 2s, 4s, 8s)', () => {
 assert.deepEqual(RETRY_DELAYS_MS, [1000, 2000, 4000, 8000]);
});

test('extractJwtSessionId reads session_id safely and rejects malformed tokens', () => {
 const token = makeJwt({ sub: 'user-1', session_id: '11111111-2222-3333-4444-555555555555' });
 assert.equal(extractJwtSessionId(token), '11111111-2222-3333-4444-555555555555');
 assert.equal(extractJwtSessionId('not-a-jwt'), null);
 assert.equal(extractJwtSessionId(makeJwt({ sub: 'user-1' })), null);
 assert.equal(extractJwtSessionId(makeJwt({ sub: 'user-1', session_id: '   ' })), null);
 assert.equal(extractJwtSessionId(null), null);
});

test('sessionIdentityKey scopes identity by both user ID and session ID', () => {
 assert.equal(sessionIdentityKey('User-A', 'Sess-1'), 'user-a:sess-1');
 assert.notEqual(sessionIdentityKey('User-A', 'Sess-1'), sessionIdentityKey('User-A', 'Sess-2'));
 assert.equal(sessionIdentityKey('User-A', null), null);
 assert.equal(sessionIdentityKey(null, 'Sess-1'), null);
});

test('isSameSession recognises multiple tabs and token refresh sharing one session', () => {
 assert.equal(isSameSession('abc-123', 'ABC-123'), true);
 assert.equal(isSameSession('abc-123', 'xyz-999'), false);
 assert.equal(isSameSession(null, 'abc-123'), false);
});

test('isCloudWritePermitted strictly allows only confirmed active outcome', () => {
 assert.equal(isCloudWritePermitted('active'), true);
 for (const blocked of ['replaced', 'expired', 'unregistered', 'offline', 'network_error', 'unavailable', 'error', 'stale', 'registering', 'checking', 'idle', 'unknown', null, undefined]) {
  assert.equal(isCloudWritePermitted(blocked), false, `Outcome "${blocked}" must block cloud writes`);
 }
});

test('classifySessionCheckResult never turns offline or network outages into replaced popups', () => {
 assert.equal(classifySessionCheckResult({ status: 'replaced' }), 'replaced');
 assert.equal(classifySessionCheckResult({ status: 'active' }), 'active');
 assert.equal(classifySessionCheckResult({ status: 'unregistered' }), 'unregistered');
 assert.equal(classifySessionCheckResult({ status: 'invalid_session' }), 'expired');
 assert.equal(classifySessionCheckResult({ status: 'unauthenticated' }), 'expired');
 assert.equal(classifySessionCheckResult({ status: 'weird_value' }), 'error');
 assert.equal(classifySessionCheckResult({ offline: true }), 'offline');
 assert.equal(classifySessionCheckResult({ error: new TypeError('Failed to fetch') }), 'network_error');
 assert.equal(classifySessionCheckResult({ error: { status: 503, message: 'Service Unavailable' } }), 'network_error');
 assert.equal(classifySessionCheckResult({ error: { code: 'PGRST202', message: 'Could not find the function' } }), 'unavailable');
 assert.equal(classifySessionCheckResult({ error: { code: '42883', message: 'function does not exist' } }), 'unavailable');
 assert.equal(classifySessionCheckResult({ error: { code: '42501', message: 'JWT expired' } }), 'expired');
 assert.equal(classifySessionCheckResult({ error: { message: 'session_not_found' } }), 'expired');
 assert.equal(classifySessionCheckResult({ error: { message: 'unexpected problem' } }), 'error');
});

test('formatSessionErrorCopy returns safe user-facing messages with retry flags', () => {
 const net = formatSessionErrorCopy('network_error');
 assert.equal(net.title, 'Unable to verify your session');
 assert.equal(net.canRetry, true);

 const unavail = formatSessionErrorCopy('unavailable');
 assert.equal(unavail.canRetry, true);

 const off = formatSessionErrorCopy('offline');
 assert.match(off.message, /offline/i);
 assert.equal(off.canRetry, true);

 const exp = formatSessionErrorCopy('expired');
 assert.equal(exp.title, 'Your session has expired');
 assert.equal(exp.canRetry, false);
});

test('registerActiveSession and checkActiveSession pass no client-spoofed args and handle thrown errors', async () => {
 const calls = [];
 const client = {
  async rpc(fn, args) {
   calls.push({ fn, args });
   if (fn === 'register_active_session') return { data: { status: 'active', replaced_previous: true }, error: null };
   return { data: 'replaced', error: null };
  }
 };
 const reg = await registerActiveSession(client);
 assert.deepEqual(reg, { ok: true, outcome: 'active', replacedPrevious: true });
 const chk = await checkActiveSession(client);
 assert.deepEqual(chk, { outcome: 'replaced' });
 assert.equal(calls[0].args, undefined);
 assert.equal(calls[1].args, undefined);

 const offlineReg = await registerActiveSession(client, { offline: true });
 assert.equal(offlineReg.outcome, 'offline');
 assert.equal(offlineReg.ok, false);

 const throwingClient = {
  async rpc() {
   throw new TypeError('Failed to fetch');
  }
 };
 assert.equal((await registerActiveSession(throwingClient)).outcome, 'network_error');
 assert.equal((await checkActiveSession(throwingClient)).outcome, 'network_error');
});

test('signOutCurrentSession uses local scope and refuses to clear a newer session in shared storage', async () => {
 const scopes = [];
 const newerJwt = makeJwt({ sub: 'u1', session_id: 'session-new' });
 const oldClient = {
  auth: {
   async getSession() {
    return { data: { session: { access_token: newerJwt } } };
   },
   async signOut(opts) {
    scopes.push(opts);
   }
  }
 };
 const blocked = await signOutCurrentSession({ client: oldClient, expectedSessionId: 'session-old' });
 assert.deepEqual(blocked, { signedOut: false, reason: 'newer_session_present' });
 assert.equal(scopes.length, 0);

 const matchClient = {
  auth: {
   async getSession() {
    return { data: { session: { access_token: newerJwt } } };
   },
   async signOut(opts) {
    scopes.push(opts);
   }
  }
 };
 const ok = await signOutCurrentSession({ client: matchClient, expectedSessionId: 'session-new' });
 assert.deepEqual(ok, { signedOut: true, reason: 'local_cleared' });
 assert.deepEqual(scopes, [{ scope: 'local' }]);

 assert.deepEqual(await signOutCurrentSession({ client: null }), { signedOut: false, reason: 'missing_client' });
});

test('signOutIfReplacedLocal clears only local scope when stored session is still the replaced one', async () => {
 const scopes = [];
 const oldJwt = makeJwt({ sub: 'u1', session_id: 'session-old' });
 const client = {
  auth: {
   async getSession() {
    return { data: { session: { access_token: oldJwt } } };
   },
   async signOut(opts) {
    scopes.push(opts?.scope);
   }
  }
 };
 const res = await signOutIfReplacedLocal({ client, replacedSessionId: 'session-old' });
 assert.deepEqual(res, { signedOut: true, reason: 'replaced_local_cleared' });
 assert.deepEqual(scopes, ['local']);

 const blocked = await signOutIfReplacedLocal({
  client: {
   auth: {
    async getSession() {
     return { data: { session: { access_token: makeJwt({ sub: 'u1', session_id: 'session-newer' }) } } };
    },
    async signOut() {
     throw new Error('should not be called');
    }
   }
  },
  replacedSessionId: 'session-old'
 });
 assert.deepEqual(blocked, { signedOut: false, reason: 'newer_session_present' });
});
