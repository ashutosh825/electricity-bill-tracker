import { useCallback, useEffect, useRef, useState } from 'react';
import {
 checkActiveSession,
 extractJwtSessionId,
 isSameSession,
 registerActiveSession,
 signOutIfReplacedLocal
} from './sessionManager.js';

/**
 * Coordinates server-authoritative single-session enforcement for a signed-in user:
 *  - Registers genuinely new sessions once per (user_id, session_id)
 *  - Skips TOKEN_REFRESHED / repeated events / password recovery flows
 *  - Subscribes to ONE private user-scoped Realtime Broadcast channel (`session:<uid>`)
 *  - Revalidates on tab focus, visibilitychange, network reconnect, and before cloud saves
 *  - Safely clears only local auth storage when replaced (never kicks another tab's newer login)
 *  - Gracefully tolerates offline, transient network errors, and pre-migration Stage-0 RPC absence
 */
export function useActiveSession({ cloud, session, recoveryActive = false, onReplaced }) {
 const uid = session?.user?.id || null;
 const sessionId = extractJwtSessionId(session?.access_token);
 const [status, setStatus] = useState('idle'); // 'idle' | 'checking' | 'active' | 'replaced' | 'unavailable'
 const registeredKeyRef = useRef(null);
 const channelRef = useRef(null);
 const checkInFlightRef = useRef(null);
 const replacedFiredRef = useRef(false);
 const onReplacedRef = useRef(onReplaced);
 onReplacedRef.current = onReplaced;
 const activeSessionIdRef = useRef(sessionId);
 activeSessionIdRef.current = sessionId;

 const handleConfirmedReplacement = useCallback(
  async replacedSid => {
   if (replacedFiredRef.current) return;
   replacedFiredRef.current = true;
   setStatus('replaced');
   if (channelRef.current && cloud?.removeChannel) {
    try {
     cloud.removeChannel(channelRef.current);
    } catch {
     // Best-effort cleanup
    }
    channelRef.current = null;
   }
   if (onReplacedRef.current) onReplacedRef.current(replacedSid);
   await signOutIfReplacedLocal({ client: cloud, replacedSessionId: replacedSid });
  },
  [cloud]
 );

 const revalidate = useCallback(async () => {
  if (!cloud || !uid || !sessionId || recoveryActive || replacedFiredRef.current) {
   return 'active';
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
   return 'offline';
  }
  if (checkInFlightRef.current) return checkInFlightRef.current;

  const task = (async () => {
   const res = await checkActiveSession(cloud, {
    offline: typeof navigator !== 'undefined' && navigator.onLine === false
   });
   // Guard against account/session change while check was in flight
   if (!isSameSession(activeSessionIdRef.current, sessionId) || replacedFiredRef.current) {
    return res.outcome;
   }
   if (res.outcome === 'replaced') {
    await handleConfirmedReplacement(sessionId);
    return 'replaced';
   }
   if (res.outcome === 'unregistered') {
    const reg = await registerActiveSession(cloud);
    if (reg.outcome === 'replaced') {
     await handleConfirmedReplacement(sessionId);
     return 'replaced';
    }
    if (reg.outcome === 'active') setStatus('active');
    return reg.outcome;
   }
   if (res.outcome === 'active') setStatus('active');
   if (res.outcome === 'unavailable') setStatus('unavailable');
   return res.outcome;
  })().finally(() => {
   checkInFlightRef.current = null;
  });

  checkInFlightRef.current = task;
  return task;
 }, [cloud, uid, sessionId, recoveryActive, handleConfirmedReplacement]);

 // 1. Register genuinely new (uid, sessionId) once; skip token refreshes & same-session reloads
 useEffect(() => {
  if (!cloud || !uid || !sessionId || recoveryActive) {
   if (!uid) {
    registeredKeyRef.current = null;
    replacedFiredRef.current = false;
    setStatus('idle');
   }
   return;
  }

  const key = `${uid}:${sessionId}`;
  if (registeredKeyRef.current === key) return;
  registeredKeyRef.current = key;
  replacedFiredRef.current = false;

  let cancelled = false;
  setStatus('checking');

  registerActiveSession(cloud).then(async reg => {
   if (cancelled || !isSameSession(activeSessionIdRef.current, sessionId)) return;
   if (reg.outcome === 'replaced') {
    await handleConfirmedReplacement(sessionId);
    return;
   }
   if (reg.outcome === 'active') {
    setStatus('active');
    return;
   }
   if (reg.outcome === 'unavailable') {
    setStatus('unavailable');
    return;
   }
   // Allow retry on next focus/reconnect for transient network failures
   if (reg.outcome === 'network_error' || reg.outcome === 'offline' || reg.outcome === 'error') {
    registeredKeyRef.current = null;
    setStatus('idle');
   }
  });

  return () => {
   cancelled = true;
  };
 }, [cloud, uid, sessionId, recoveryActive, handleConfirmedReplacement]);

 // 2. Private user-scoped Realtime Broadcast listener (cleaned up on logout/account switch/unmount)
 useEffect(() => {
  if (!cloud || !uid || !sessionId || recoveryActive || replacedFiredRef.current || typeof cloud.channel !== 'function') {
   return;
  }
  const channel = cloud
   .channel(`session:${uid}`, { config: { private: true } })
   .on('broadcast', { event: 'session_changed' }, () => {
    revalidate();
   })
   .subscribe();

  channelRef.current = channel;
  return () => {
   if (channelRef.current === channel && cloud.removeChannel) {
    try {
     cloud.removeChannel(channel);
    } catch {
     // Best-effort cleanup
    }
    channelRef.current = null;
   }
  };
 }, [cloud, uid, sessionId, recoveryActive, revalidate]);

 // 3. Lifecycle revalidation: tab visibility, window focus, network reconnection
 useEffect(() => {
  if (!cloud || !uid || !sessionId || recoveryActive) return;
  const onVisible = () => {
   if (document.visibilityState === 'visible') revalidate();
  };
  const onFocus = () => revalidate();
  const onOnline = () => revalidate();
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', onFocus);
  window.addEventListener('online', onOnline);
  return () => {
   document.removeEventListener('visibilitychange', onVisible);
   window.removeEventListener('focus', onFocus);
   window.removeEventListener('online', onOnline);
  };
 }, [cloud, uid, sessionId, recoveryActive, revalidate]);

 return {
  sessionStatus: status,
  sessionId,
  verifyBeforeSave: revalidate,
  triggerReplacedCheck: revalidate
 };
}
