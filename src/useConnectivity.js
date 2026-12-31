import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Tracks browser online/offline state separately from actual server reachability.
 * Does not assume navigator.onLine guarantees Supabase availability.
 */
export function useConnectivity({ onReconnect } = {}) {
 const [browserOnline, setBrowserOnline] = useState(
  typeof navigator === 'undefined' ? true : navigator.onLine !== false
 );
 const [serverUnreachable, setServerUnreachable] = useState(false);
 const [justReconnected, setJustReconnected] = useState(false);
 const timerRef = useRef(null);
 const wasOfflineRef = useRef(!browserOnline);

 useEffect(() => {
  const handleOffline = () => {
   wasOfflineRef.current = true;
   setBrowserOnline(false);
   setJustReconnected(false);
   if (timerRef.current) clearTimeout(timerRef.current);
  };
  const handleOnline = () => {
   setBrowserOnline(true);
   if (wasOfflineRef.current) {
    wasOfflineRef.current = false;
    setJustReconnected(true);
    onReconnect?.();
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setJustReconnected(false), 3500);
   }
  };
  window.addEventListener('offline', handleOffline);
  window.addEventListener('online', handleOnline);
  return () => {
   window.removeEventListener('offline', handleOffline);
   window.removeEventListener('online', handleOnline);
   if (timerRef.current) clearTimeout(timerRef.current);
  };
 }, [onReconnect]);

 const reportNetworkFailure = useCallback(() => {
  setServerUnreachable(true);
 }, []);

 const reportServerSuccess = useCallback(() => {
  setServerUnreachable(prev => {
   if (prev) {
    setJustReconnected(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setJustReconnected(false), 3500);
   }
   return false;
  });
 }, []);

 return {
  offline: !browserOnline,
  serverUnreachable: browserOnline && serverUnreachable,
  justReconnected,
  reportNetworkFailure,
  reportServerSuccess
 };
}
