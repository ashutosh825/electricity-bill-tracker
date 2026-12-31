import { useCallback, useEffect, useRef, useState } from 'react';
import {
 RETRY_DELAYS_MS,
 checkActiveSession,
 extractJwtSessionId,
 isSameSession,
 registerActiveSession,
 sessionIdentityKey,
 signOutIfReplacedLocal
} from './sessionManager.js';

const RETRYABLE_REG_OUTCOMES = new Set(['network_error', 'unavailable', 'error']);

/**
 * Server-authoritative single-session coordinator for Supabase Free plan:
 *  - Registers genuinely new (user_id, session_id) once BEFORE Ledger mounts
 *  - Shares a single-flight registration Promise across StrictMode double-mounts
 *  - Automatically retries transient failures with bounded exponential backoff (1s, 2s, 4s, 8s)
 *  - Pauses retries while offline and resumes cleanly on browser `online` event
 *  - Subscribes to ONE private user-scoped Realtime Broadcast channel (`session:<uid>`)
 *    and revalidates whenever the channel reconnects after an error/timeout/close
 *  - Never treats unknown, offline, error, unregistered, or unavailable states as active
 *  - Exposes strict `verifyBeforeSave()` returning outcome scoped to the current session key
 */
export function useActiveSession({ cloud, session, recoveryActive = false, onReplaced, onExpired }) {
 const uid = session?.user?.id || null;
 const sessionId = extractJwtSessionId(session?.access_token);
 const sessionKey = sessionIdentityKey(uid, sessionId);

 // Explicitly start Cloud sessions with a session gate bound to sessionKey
 // so switching sessions/accounts can NEVER flash 'active' for even one frame.
 const [state, setState] = useState(() => ({
  key: sessionKey,
  status: !cloud || !uid ? 'idle' : sessionId ? 'registering' : 'expired'
 }));
 const setStatus = useCallback(
  nextStatus => {
   setState({ key: activeKeyRef.current, status: nextStatus });
  },
  []
 );
 const status = !cloud || !uid ? 'idle' : !sessionId ? 'expired' : state.key === sessionKey ? state.status : 'registering';
 const [retryExhausted, setRetryExhausted] = useState(false);

 const activeKeyRef = useRef(sessionKey);
 activeKeyRef.current = sessionKey;
 const activeSessionIdRef = useRef(sessionId);
 activeSessionIdRef.current = sessionId;
 const statusRef = useRef(status);
 statusRef.current = status;

 const registeredKeyRef = useRef(null);
 const regInFlightRef = useRef({ key: null, promise: null });
 const checkInFlightRef = useRef({ key: null, promise: null });
 const retryTimerRef = useRef(null);
 const retryAttemptRef = useRef(0);
 const channelRef = useRef(null);
 const channelWasSubscribedRef = useRef(false);
 const channelNeedsRevalidateRef = useRef(false);
 const replacedFiredKeyRef = useRef(null);
 const expiredFiredKeyRef = useRef(null);

 const onReplacedRef = useRef(onReplaced);
 onReplacedRef.current = onReplaced;
 const onExpiredRef = useRef(onExpired);
 onExpiredRef.current = onExpired;

 const clearRetryTimer = useCallback(() => {
  if (retryTimerRef.current) {
   clearTimeout(retryTimerRef.current);
   retryTimerRef.current = null;
  }
 }, []);

 const teardownChannel = useCallback(() => {
  channelWasSubscribedRef.current = false;
  channelNeedsRevalidateRef.current = false;
  if (channelRef.current && cloud?.removeChannel) {
   try {
    cloud.removeChannel(channelRef.current);
   } catch {
    // Best-effort cleanup
   }
  }
  channelRef.current = null;
 }, [cloud]);

 const handleConfirmedReplacement = useCallback(
  async (targetKey, replacedSid) => {
   if (replacedFiredKeyRef.current === targetKey) return;
   replacedFiredKeyRef.current = targetKey;
   clearRetryTimer();
   teardownChannel();
   setRetryExhausted(false);
   setStatus('replaced');
   if (onReplacedRef.current) onReplacedRef.current(replacedSid);
   await signOutIfReplacedLocal({ client: cloud, replacedSessionId: replacedSid });
  },
  [cloud, clearRetryTimer, teardownChannel]
 );

 const handleConfirmedExpired = useCallback(
  async (targetKey, expiredSid) => {
   if (expiredFiredKeyRef.current === targetKey) return;
   expiredFiredKeyRef.current = targetKey;
   clearRetryTimer();
   teardownChannel();
   setRetryExhausted(false);
   setStatus('expired');
   if (onExpiredRef.current) onExpiredRef.current(expiredSid);
  },
  [clearRetryTimer, teardownChannel]
 );

 const isBrowserOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

 const runRegistration = useCallback(
  async (options = {}) => {
   const { manual = false } = options;
   if (!cloud || !uid || recoveryActive) return 'idle';
   if (!sessionId || !sessionKey) {
    setStatus('expired');
    return 'expired';
   }
   if (replacedFiredKeyRef.current === sessionKey) return 'replaced';
   if (expiredFiredKeyRef.current === sessionKey) return 'expired';
   if (registeredKeyRef.current === sessionKey && statusRef.current === 'active') return 'active';

   if (isBrowserOffline()) {
    clearRetryTimer();
    setStatus('offline');
    return 'offline';
   }

   if (manual) {
    clearRetryTimer();
    retryAttemptRef.current = 0;
    setRetryExhausted(false);
   }

   if (regInFlightRef.current.key === sessionKey && regInFlightRef.current.promise) {
    return regInFlightRef.current.promise;
   }

   const requestKey = sessionKey;
   const requestSid = sessionId;
   setStatus('registering');

   const task = (async () => {
    const reg = await registerActiveSession(cloud, { offline: isBrowserOffline() });
    // Discard stale responses if user/session changed while registration was in flight
    if (activeKeyRef.current !== requestKey) return 'stale';
    if (replacedFiredKeyRef.current === requestKey) return 'replaced';

    if (reg.outcome === 'active') {
     clearRetryTimer();
     retryAttemptRef.current = 0;
     setRetryExhausted(false);
     registeredKeyRef.current = requestKey;
     setStatus('active');
     return 'active';
    }
    if (reg.outcome === 'replaced') {
     await handleConfirmedReplacement(requestKey, requestSid);
     return 'replaced';
    }
    if (reg.outcome === 'expired') {
     await handleConfirmedExpired(requestKey, requestSid);
     return 'expired';
    }
    if (reg.outcome === 'offline') {
     clearRetryTimer();
     setStatus('offline');
     return 'offline';
    }

    // Transient failure (network_error, unavailable, error): bounded exponential backoff
    setStatus(reg.outcome);
    if (RETRYABLE_REG_OUTCOMES.has(reg.outcome)) {
     const attempt = retryAttemptRef.current;
     if (attempt < RETRY_DELAYS_MS.length) {
      retryAttemptRef.current = attempt + 1;
      const delay = RETRY_DELAYS_MS[attempt];
      clearRetryTimer();
      retryTimerRef.current = setTimeout(() => {
       retryTimerRef.current = null;
       if (activeKeyRef.current === requestKey && !isBrowserOffline() && registeredKeyRef.current !== requestKey) {
        runRegistration();
       }
      }, delay);
     } else {
      setRetryExhausted(true);
     }
    }
    return reg.outcome;
   })().finally(() => {
    if (regInFlightRef.current.key === requestKey) {
     regInFlightRef.current = { key: null, promise: null };
    }
   });

   regInFlightRef.current = { key: requestKey, promise: task };
   return task;
  },
  [cloud, uid, sessionId, sessionKey, recoveryActive, clearRetryTimer, handleConfirmedReplacement, handleConfirmedExpired]
 );

 const revalidate = useCallback(async () => {
  if (!cloud || !uid || recoveryActive) return 'idle';
  if (!sessionId || !sessionKey) return 'expired';
  if (replacedFiredKeyRef.current === sessionKey) return 'replaced';
  if (expiredFiredKeyRef.current === sessionKey) return 'expired';

  if (isBrowserOffline()) {
   if (registeredKeyRef.current !== sessionKey) setStatus('offline');
   return 'offline';
  }

  // If this session has never finished registering yet, retry registration instead of check RPC.
  if (registeredKeyRef.current !== sessionKey) {
   return runRegistration();
  }

  if (checkInFlightRef.current.key === sessionKey && checkInFlightRef.current.promise) {
   return checkInFlightRef.current.promise;
  }

  const requestKey = sessionKey;
  const requestSid = sessionId;

  const task = (async () => {
   const res = await checkActiveSession(cloud, { offline: isBrowserOffline() });
   if (activeKeyRef.current !== requestKey) return 'stale';
   if (replacedFiredKeyRef.current === requestKey) return 'replaced';

   if (res.outcome === 'replaced') {
    await handleConfirmedReplacement(requestKey, requestSid);
    return 'replaced';
   }
   if (res.outcome === 'expired') {
    await handleConfirmedExpired(requestKey, requestSid);
    return 'expired';
   }
   if (res.outcome === 'unregistered') {
    registeredKeyRef.current = null;
    return runRegistration();
   }
   if (res.outcome === 'active') {
    clearRetryTimer();
    retryAttemptRef.current = 0;
    setRetryExhausted(false);
    setStatus('active');
    return 'active';
   }
   return res.outcome;
  })().finally(() => {
   if (checkInFlightRef.current.key === requestKey) {
    checkInFlightRef.current = { key: null, promise: null };
   }
  });

  checkInFlightRef.current = { key: requestKey, promise: task };
  return task;
 }, [cloud, uid, sessionId, sessionKey, recoveryActive, runRegistration, clearRetryTimer, handleConfirmedReplacement, handleConfirmedExpired]);

 // 1. Initial registration gate whenever authenticated (uid, sessionId) changes.
 useEffect(() => {
  if (!cloud || !uid) {
   clearRetryTimer();
   teardownChannel();
   registeredKeyRef.current = null;
   replacedFiredKeyRef.current = null;
   expiredFiredKeyRef.current = null;
   retryAttemptRef.current = 0;
   setRetryExhausted(false);
   setStatus('idle');
   return;
  }
  if (recoveryActive) {
   clearRetryTimer();
   return;
  }
  if (!sessionId || !sessionKey) {
   clearRetryTimer();
   teardownChannel();
   setStatus('expired');
   return;
  }
  if (registeredKeyRef.current === sessionKey && statusRef.current === 'active') {
   return;
  }
  if (replacedFiredKeyRef.current === sessionKey) {
   setStatus('replaced');
   return;
  }
  if (expiredFiredKeyRef.current === sessionKey) {
   setStatus('expired');
   return;
  }

  // New session identity: reset per-session retry state and start registration.
  clearRetryTimer();
  retryAttemptRef.current = 0;
  setRetryExhausted(false);
  runRegistration();

  return () => {
   clearRetryTimer();
  };
 }, [cloud, uid, sessionId, sessionKey, recoveryActive, clearRetryTimer, teardownChannel, runRegistration]);

 // 2. Private user-scoped Realtime Broadcast listener (revalidates on reconnect/resubscribe)
 useEffect(() => {
  if (
   !cloud ||
   !uid ||
   !sessionId ||
   !sessionKey ||
   recoveryActive ||
   replacedFiredKeyRef.current === sessionKey ||
   expiredFiredKeyRef.current === sessionKey ||
   typeof cloud.channel !== 'function'
  ) {
   return;
  }

  channelWasSubscribedRef.current = false;
  channelNeedsRevalidateRef.current = false;

  const channel = cloud
   .channel(`session:${uid}`, { config: { private: true } })
   .on('broadcast', { event: 'session_changed' }, () => {
    revalidate();
   })
   .subscribe(subStatus => {
    if (activeKeyRef.current !== sessionKey) return;
    if (subStatus === 'SUBSCRIBED') {
     if (channelWasSubscribedRef.current || channelNeedsRevalidateRef.current) {
      channelNeedsRevalidateRef.current = false;
      revalidate();
     }
     channelWasSubscribedRef.current = true;
    } else if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT' || subStatus === 'CLOSED') {
     channelNeedsRevalidateRef.current = true;
    }
   });

  channelRef.current = channel;
  return () => {
   if (channelRef.current === channel) {
    teardownChannel();
   }
  };
 }, [cloud, uid, sessionId, sessionKey, recoveryActive, revalidate, teardownChannel]);

 // 3. Lifecycle revalidation: tab visibility, window focus, network reconnection
 useEffect(() => {
  if (!cloud || !uid || !sessionId || !sessionKey || recoveryActive) return;
  const onVisible = () => {
   if (document.visibilityState === 'visible') revalidate();
  };
  const onFocus = () => revalidate();
  const onOnline = () => {
   retryAttemptRef.current = 0;
   setRetryExhausted(false);
   revalidate();
  };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', onFocus);
  window.addEventListener('online', onOnline);
  return () => {
   document.removeEventListener('visibilitychange', onVisible);
   window.removeEventListener('focus', onFocus);
   window.removeEventListener('online', onOnline);
  };
 }, [cloud, uid, sessionId, sessionKey, recoveryActive, revalidate]);

 const retryRegistration = useCallback(() => runRegistration({ manual: true }), [runRegistration]);

 return {
  sessionStatus: !cloud ? 'idle' : sessionStatusWithFallback(uid, sessionId, status),
  sessionId,
  sessionKey,
  retryExhausted,
  retryRegistration,
  verifyBeforeSave: revalidate,
  triggerReplacedCheck: revalidate
 };
}

function sessionStatusWithFallback(uid, sessionId, status) {
 if (!uid) return 'idle';
 if (!sessionId) return 'expired';
 return status || 'checking';
}
