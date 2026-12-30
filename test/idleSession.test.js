import test from 'node:test';
import assert from 'node:assert/strict';
import {watchIdleSession} from '../src/idleSession.js';

const limit = 900000;
function session(session_id = 'a', version = 1) {
  return {user:{id:'user'}, access_token:`header.${btoa(JSON.stringify({session_id,version}))}.signature`};
}

function setup(t) {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const storage = new Map();
  function tab() {
    const listeners = new Map(), changes = [], calls = [];
    let notify, timer;
    const target = {
      addEventListener:(name, fn) => listeners.set(name, fn),
      removeEventListener:name => listeners.delete(name)
    };
    const browser = {
      ...target, document:target,
      localStorage:{getItem:key => storage.get(key), setItem:(key,value) => storage.set(key,value)},
      setTimeout(fn, delay) { timer = {fn, delay}; return timer; },
      clearTimeout() { timer = null; }
    };
    const auth = {
      onAuthStateChange(fn) { notify = fn; return {data:{subscription:{unsubscribe(){notify = null;}}}}; },
      signOut(options) { calls.push(options); return {error:Error('offline')}; }
    };
    const stop = watchIdleSession(auth, (...args) => changes.push(args), browser);
    return {changes, calls, stop, listeners, browser,
      send:(event='INITIAL_SESSION', value=session()) => notify(event, value),
      fire:(type,isTrusted=true) => listeners.get(type)({type,isTrusted}),
      delay:() => timer?.delay, run:() => timer.fn()};
  }
  return {tab, advance:ms => {now += ms;}};
}

test('activity extends the shared deadline across tabs even with a delayed storage event', t => {
  const {tab,advance} = setup(t), a = tab(), b = tab();
  a.send(); b.send();
  advance(limit-1000);
  a.fire('keydown');
  advance(1000);
  b.run();
  assert.equal(b.delay(), limit-1000);
  advance(limit-1000);
  b.run();
  a.fire('storage');
  for (const page of [a,b]) assert.deepEqual(page.changes.at(-1), ['SIGNED_OUT',null,true]);
  b.run();
  assert.deepEqual(b.calls,[{scope:'local'}]);
  assert.equal(a.delay(),undefined);
});

test('reload, token refresh and repeated sign-in events cannot renew idle sessions', t => {
  const {tab,advance} = setup(t), a = tab();
  a.send(); advance(limit-10); a.stop();
  assert.equal(a.listeners.size,0);
  assert.equal(a.delay(),undefined);
  const b = tab(); b.send();
  b.send('TOKEN_REFRESHED',session('a',2)); b.send('SIGNED_IN');
  assert.equal(b.delay(),10);
  b.stop(); advance(10);
  const c = tab(); c.send();
  assert.deepEqual(c.changes,[['SIGNED_OUT',null,true]]);
  c.run(); c.send('TOKEN_REFRESHED');
  assert.equal(c.changes.length,1);
  const recovery = session('b');
  c.send('PASSWORD_RECOVERY',recovery);
  assert.deepEqual(c.changes.at(-1),['PASSWORD_RECOVERY',recovery,false]);
  c.send('SIGNED_OUT',null);
  assert.deepEqual(c.changes.at(-1),['SIGNED_OUT',null,false]);
});

for (const event of ['pageshow','focus','visibilitychange','pointerdown']) {
  test(`${event} checks expiry before accepting input after sleep`, t => {
    const {tab,advance} = setup(t), page = tab();
    page.send(); advance(limit-1);
    page.fire('focus'); page.fire('click',false);
    advance(2); page.fire(event);
    assert.deepEqual(page.changes.at(-1),['SIGNED_OUT',null,true]);
  });
}

test('blocked storage still enforces a deadline in memory', t => {
  const {tab,advance} = setup(t), page = tab();
  page.browser.localStorage = null;
  page.send(); advance(limit); page.run();
  assert.deepEqual(page.changes.at(-1),['SIGNED_OUT',null,true]);
});
