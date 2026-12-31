const timeout = 15 * 60 * 1000;
const warningLead = 2 * 60 * 1000;
const key = 'electricity-bill-tracker:idle';

// Only for grouping activity, never for authorizing access. Supabase rotates
// access tokens on refresh but keeps session_id until the next login.
function sessionId(session) {
  try {
    const payload = session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const {session_id} = JSON.parse(atob(payload));
    if (session_id) return session_id;
  } catch { /* Older sessions may not carry a session claim. */ }
  return `${session.user.id}:${session.user.last_sign_in_at || ''}`;
}

export function watchIdleSession(auth, onChange, browser = window, options = {}) {
  const onWarning = typeof options?.onWarning === 'function' ? options.onWarning : null;
  let current, id, last, expired = false, warned = false, timer, warnTimer, stopped = false;
  function read() {
    try { return JSON.parse(browser.localStorage.getItem(key)); }
    catch { return null; }
  }
  function save() {
    try { browser.localStorage.setItem(key, JSON.stringify({id, last, expired})); }
    catch { /* Keep enforcing the in-memory deadline when storage is blocked. */ }
  }
  function clearWarning() {
    browser.clearTimeout(warnTimer);
    if (warned) {
      warned = false;
      onWarning?.(false, 0);
    }
  }

  function check(event) {
    if (!current || expired || stopped) return;
    const now = Date.now();
    if (event?.type === 'pointermove' && now >= last && now - last < 250) return;
    const shared = read();
    if (shared && shared.id !== id) {
      // Another login replaced this session. Never sign out its owner.
      current = null;
      browser.clearTimeout(timer);
      clearWarning();
      onChange('SIGNED_OUT', null, false);
      return;
    }
    if (Number.isSafeInteger(shared?.last)) last = Math.max(last, shared.last);
    browser.clearTimeout(timer);
    browser.clearTimeout(warnTimer);
    if (shared?.expired || last > now || now - last >= timeout) {
      expired = true;
      if (!shared?.expired) save();
      current = null;
      clearWarning();
      onChange('SIGNED_OUT', null, true);
      // Leave the auth callback before calling Supabase. Keep the UI locked
      // even if revocation fails offline, including across reloads.
      if (!shared?.expired || !event) timer = browser.setTimeout(async () => {
        const record = read();
        if (stopped || !expired || (record && record.id !== id)) return;
        try { await auth.signOut({scope: 'local'}); }
        catch { /* The persisted deadline still blocks this session. */ }
      }, 0);
      return;
    }
    if (event?.isTrusted && activity.includes(event.type) && !browser.document.hidden) {
      last = now;
      save();
      clearWarning();
    }
    const remaining = timeout - (now - last);
    if (onWarning) {
      if (remaining <= warningLead) {
        if (!warned) {
          warned = true;
          onWarning(true, remaining);
        }
      } else {
        clearWarning();
        warnTimer = browser.setTimeout(() => {
          if (stopped || !current || expired) return;
          const r = timeout - (Date.now() - last);
          if (r <= warningLead && r > 0) {
            warned = true;
            onWarning(true, r);
          }
        }, remaining - warningLead);
      }
    }
    timer = browser.setTimeout(check, remaining);
  }

  function continueSession() {
    if (!current || expired || stopped) return;
    last = Date.now();
    save();
    clearWarning();
    check();
  }

  const activity = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel', 'input', 'click'];
  const events = [...activity, 'focus', 'pageshow', 'storage'];
  for (const type of events) browser.addEventListener(type, check, {capture:true, passive:true});
  browser.document.addEventListener('visibilitychange', check);
  const {data:{subscription}} = auth.onAuthStateChange((event, session) => {
    if (stopped) return;
    if (!session) {
      browser.clearTimeout(timer);
      clearWarning();
      current = null;
      const shared = read();
      if (shared?.id === id && shared?.expired) expired = true;
      onChange(event, null, expired);
      return;
    }
    const next = sessionId(session);
    if (next !== id) {
      id = next;
      expired = false;
      const shared = read();
      if (shared?.id === id && Number.isSafeInteger(shared.last)) last = shared.last;
      else { last = Date.now(); save(); }
    }
    if (expired) return;
    current = session;
    check();
    if (current) onChange(event, session, false);
  });
  const stop = () => {
    stopped = true;
    browser.clearTimeout(timer);
    browser.clearTimeout(warnTimer);
    subscription.unsubscribe();
    for (const type of events) browser.removeEventListener(type, check, true);
    browser.document.removeEventListener('visibilitychange', check);
  };
  stop.continueSession = continueSession;
  return stop;
}
