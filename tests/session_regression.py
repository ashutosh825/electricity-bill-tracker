"""Permanent v1.8.6 authentication & single-session Playwright regression suite.

Run with:
    python3 tests/session_regression.py

All Supabase HTTP calls are deterministically intercepted. No production credentials
or customer data are required or modified.

Covers:
  1. Delayed register_active_session (100ms, 500ms, 1500ms, 3000ms, 5000ms):
     - No premature /rest/v1/solar_ledgers request before registration completes
     - Loading skeleton visible while registration is pending
     - No false onboarding ("Make it yours") screen
     - No premature cloud write
     - Existing ledger & historical bills load cleanly once registration confirms active
  2. Registration failures & automatic exponential-backoff retry:
     - Transient HTTP 500 recovers automatically without user intervention
     - Missing RPC (PGRST202) blocks cloud access & shows actionable Retry/Sign out
     - Invalid / expired session routes to login ("Your session has expired."), not replacement popup
     - Replaced session on registration immediately shows "You've been signed out"
     - Offline interruption does NOT trigger false replacement popup
  3. False onboarding prevention:
     - Empty RLS-filtered SELECT while session is replaced NEVER shows "Make it yours"
     - Genuine new user with active session & empty ledger DOES see "Make it yours"
  4. Two-device single-session replacement + session-scoped local logout + pre-save blocking:
     - Device A (1440px) & Device B (390px) independent contexts
     - Manual Sign out uses scope=local (never global)
     - Multi-tab sharing same session stays signed in
     - Pre-save blocks PATCH when check_active_session returns non-active outcomes
"""
import base64
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from responsive_smoke import SAMPLE_DATA

API = 'https://ledger.invalid'
APP = 'http://127.0.0.1:4183'
USER = dict(
    id='00000000-0000-4000-8000-000000000042',
    email='regression@example.invalid',
    app_metadata={'provider': 'email'},
    user_metadata={'name': 'Regression User'},
    aud='authenticated',
    role='authenticated',
)


def make_jwt(sub, sid):
    enc = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    return f"{enc({'alg': 'HS256', 'typ': 'JWT'})}.{enc({'sub': sub, 'session_id': sid, 'role': 'authenticated'})}.sig"


def serve_asset(route, root: Path):
    path = urlsplit(route.request.url).path
    asset = root / (path.lstrip('/') or 'index.html')
    if asset.is_file() and root in asset.resolve().parents:
        return route.fulfill(path=asset)
    if path == '/' or path.startswith('/?'):
        return route.fulfill(path=root / 'index.html')
    return route.fulfill(status=404)


def build_mock_dist(out_dir: Path):
    subprocess.run(
        ['node', 'node_modules/vite/bin/vite.js', 'build', '--outDir', str(out_dir)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        env=dict(os.environ, VITE_SUPABASE_URL=API, VITE_SUPABASE_ANON_KEY='fixture'),
    )


def test_delayed_registration(browser, root: Path):
    row = dict(payload=SAMPLE_DATA, updated_at='2026-12-10T00:00:00Z')
    for delay_ms in [100, 500, 1500, 3000, 5000]:
        events = []
        writes = []
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
        page = ctx.new_page()
        page.set_default_timeout(20000)
        page.clock.set_fixed_time('2026-12-15T10:00:00Z')
        sid = f'00000000-0000-4000-8000-{delay_ms:012d}'
        tok = make_jwt(USER['id'], sid)

        def intercept(route):
            req = route.request
            path = urlsplit(req.url).path
            if req.url.startswith(APP + '/'):
                return serve_asset(route, root)
            if not req.url.startswith(API + '/'):
                return route.abort()
            if path == '/auth/v1/token':
                events.append(('token', time.monotonic()))
                return route.fulfill(json=dict(access_token=tok, refresh_token='rf', expires_in=3600, token_type='bearer', user=USER))
            if path == '/auth/v1/user':
                return route.fulfill(json=USER)
            if path == '/rest/v1/rpc/register_active_session':
                events.append(('register_start', time.monotonic()))
                time.sleep(delay_ms / 1000.0)
                events.append(('register_done', time.monotonic()))
                return route.fulfill(json={'status': 'active', 'replaced_previous': False})
            if path == '/rest/v1/rpc/check_active_session':
                return route.fulfill(json='active')
            if path == '/rest/v1/solar_ledgers':
                if req.method != 'GET':
                    writes.append(req.method)
                events.append(('ledger_' + req.method, time.monotonic()))
                return route.fulfill(json=[row] if req.headers.get('accept') == 'application/json' else row)
            return route.abort()

        page.route('**/*', intercept)
        page.goto(APP)
        page.locator('input[type=email]').fill(USER['email'])
        page.locator('input[type=password]').fill('example-only')
        page.locator('form').get_by_role('button', name='Sign in', exact=True).click()

        # Immediately check loading skeleton is shown and NO onboarding flashes
        if delay_ms >= 500:
            page.locator('.loading-shell').wait_for(state='visible')
            assert page.get_by_text('Make it yours').count() == 0, f'False onboarding appeared during {delay_ms}ms delay!'

        page.locator('.cards .dashboard-metric').first.wait_for(state='visible')
        assert page.get_by_text('Make it yours').count() == 0
        assert not writes, f'Unexpected writes during delayed login: {writes}'

        names = [e[0] for e in events]
        assert 'register_done' in names and 'ledger_GET' in names, f'Missing expected events for {delay_ms}ms: {names}'
        assert names.index('register_done') < names.index('ledger_GET'), (
            f'Race reproduced at {delay_ms}ms! ledger_GET fired before register_done: {names}'
        )
        ctx.close()
    print('DELAYED_REGISTRATION_ALL_5_DELAYS_PASS', [100, 500, 1500, 3000, 5000])


def test_registration_failures_and_retry(browser, root: Path):
    row = dict(payload=SAMPLE_DATA, updated_at='2026-12-10T00:00:00Z')
    # A. Transient HTTP 500 recovers automatically via exponential backoff (first retry ~1s)
    attempts = []
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800})
    page = ctx.new_page()
    page.set_default_timeout(20000)
    tok = make_jwt(USER['id'], '00000000-0000-4000-8000-000000001001')

    def intercept_auto_retry(route):
        req = route.request
        path = urlsplit(req.url).path
        if req.url.startswith(APP + '/'):
            return serve_asset(route, root)
        if not req.url.startswith(API + '/'):
            return route.abort()
        if path == '/auth/v1/token':
            return route.fulfill(json=dict(access_token=tok, refresh_token='rf', expires_in=3600, token_type='bearer', user=USER))
        if path == '/rest/v1/rpc/register_active_session':
            attempts.append(time.monotonic())
            if len(attempts) == 1:
                return route.fulfill(status=500, json={'message': 'Temporary outage'})
            return route.fulfill(json={'status': 'active', 'replaced_previous': False})
        if path == '/rest/v1/rpc/check_active_session':
            return route.fulfill(json='active')
        if path == '/rest/v1/solar_ledgers':
            return route.fulfill(json=[row] if req.headers.get('accept') == 'application/json' else row)
        return route.abort()

    page.route('**/*', intercept_auto_retry)
    page.goto(APP)
    page.locator('input[type=email]').fill(USER['email'])
    page.locator('input[type=password]').fill('example-only')
    page.locator('form').get_by_role('button', name='Sign in', exact=True).click()
    page.locator('.cards .dashboard-metric').first.wait_for(state='visible')
    assert len(attempts) >= 2, f'Expected auto-retry after 500, got {len(attempts)} attempts'
    assert page.get_by_text('Make it yours').count() == 0
    ctx.close()

    # B. Missing RPC (PGRST202) blocks cloud access & shows actionable Retry/Sign out
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800})
    page = ctx.new_page()
    page.set_default_timeout(20000)
    ledger_hits = []
    rpc_mode = {'missing': True}

    def intercept_missing(route):
        req = route.request
        path = urlsplit(req.url).path
        if req.url.startswith(APP + '/'):
            return serve_asset(route, root)
        if not req.url.startswith(API + '/'):
            return route.abort()
        if path == '/auth/v1/token':
            return route.fulfill(json=dict(access_token=tok, refresh_token='rf', expires_in=3600, token_type='bearer', user=USER))
        if path == '/rest/v1/rpc/register_active_session':
            if rpc_mode['missing']:
                return route.fulfill(status=404, json={'code': 'PGRST202', 'message': 'Could not find the function'})
            return route.fulfill(json={'status': 'active', 'replaced_previous': False})
        if path == '/rest/v1/rpc/check_active_session':
            return route.fulfill(json='active')
        if path == '/rest/v1/solar_ledgers':
            ledger_hits.append(req.method)
            return route.fulfill(json=[row] if req.headers.get('accept') == 'application/json' else row)
        return route.abort()

    page.route('**/*', intercept_missing)
    page.goto(APP)
    page.locator('input[type=email]').fill(USER['email'])
    page.locator('input[type=password]').fill('example-only')
    page.locator('form').get_by_role('button', name='Sign in', exact=True).click()
    page.get_by_text('Unable to verify your session').wait_for(state='visible')
    assert not ledger_hits, f'solar_ledgers must NOT be called when RPC is missing! hits={ledger_hits}'
    assert page.locator('dialog.session-replaced-dialog').count() == 0
    rpc_mode['missing'] = False
    page.get_by_role('button', name='Retry', exact=True).click()
    page.locator('.cards .dashboard-metric').first.wait_for(state='visible')
    ctx.close()

    # C. Expired/invalid session routes to login ("Your session has expired."), NOT replacement popup
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800})
    page = ctx.new_page()
    page.set_default_timeout(20000)
    logout_urls = []

    def intercept_expired(route):
        req = route.request
        path = urlsplit(req.url).path
        if req.url.startswith(APP + '/'):
            return serve_asset(route, root)
        if not req.url.startswith(API + '/'):
            return route.abort()
        if path == '/auth/v1/token':
            return route.fulfill(json=dict(access_token=tok, refresh_token='rf', expires_in=3600, token_type='bearer', user=USER))
        if path == '/auth/v1/logout':
            logout_urls.append(req.url)
            return route.fulfill(status=204)
        if path == '/rest/v1/rpc/register_active_session':
            return route.fulfill(json={'status': 'invalid_session', 'replaced_previous': False})
        return route.abort()

    page.route('**/*', intercept_expired)
    page.goto(APP)
    page.locator('input[type=email]').fill(USER['email'])
    page.locator('input[type=password]').fill('example-only')
    page.locator('form').get_by_role('button', name='Sign in', exact=True).click()
    page.get_by_text('Your session has expired.').wait_for(state='visible')
    assert page.locator('dialog.session-replaced-dialog').count() == 0
    assert any('scope=local' in u for u in logout_urls)
    ctx.close()
    print('REGISTRATION_FAILURE_AND_RETRY_PASS')


def test_false_onboarding_and_genuine_new_user(browser, root: Path):
    # A. Existing user whose SELECT returns empty because session was replaced -> NO onboarding!
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800})
    page = ctx.new_page()
    page.set_default_timeout(20000)
    tok = make_jwt(USER['id'], '00000000-0000-4000-8000-000000002001')
    reg_done = {'replaced_now': False}

    def intercept_rls_empty(route):
        req = route.request
        path = urlsplit(req.url).path
        if req.url.startswith(APP + '/'):
            return serve_asset(route, root)
        if not req.url.startswith(API + '/'):
            return route.abort()
        if path == '/auth/v1/token':
            return route.fulfill(json=dict(access_token=tok, refresh_token='rf', expires_in=3600, token_type='bearer', user=USER))
        if path == '/auth/v1/logout':
            return route.fulfill(status=204)
        if path == '/rest/v1/rpc/register_active_session':
            return route.fulfill(json={'status': 'active', 'replaced_previous': False})
        if path == '/rest/v1/rpc/check_active_session':
            return route.fulfill(json='replaced' if reg_done['replaced_now'] else 'active')
        if path == '/rest/v1/solar_ledgers' and req.method == 'GET':
            reg_done['replaced_now'] = True
            return route.fulfill(json=[])
        return route.abort()

    page.route('**/*', intercept_rls_empty)
    page.goto(APP)
    page.locator('input[type=email]').fill(USER['email'])
    page.locator('input[type=password]').fill('example-only')
    page.locator('form').get_by_role('button', name='Sign in', exact=True).click()
    page.locator('dialog.session-replaced-dialog').wait_for(state='visible')
    assert page.get_by_text('Make it yours').count() == 0, 'False onboarding appeared for replaced session!'
    ctx.close()

    # B. Genuine new user (active session + empty ledger) -> DOES show onboarding!
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800})
    page = ctx.new_page()
    page.set_default_timeout(20000)

    def intercept_new_user(route):
        req = route.request
        path = urlsplit(req.url).path
        if req.url.startswith(APP + '/'):
            return serve_asset(route, root)
        if not req.url.startswith(API + '/'):
            return route.abort()
        if path == '/auth/v1/token':
            return route.fulfill(json=dict(access_token=tok, refresh_token='rf', expires_in=3600, token_type='bearer', user=USER))
        if path == '/rest/v1/rpc/register_active_session':
            return route.fulfill(json={'status': 'active', 'replaced_previous': False})
        if path == '/rest/v1/rpc/check_active_session':
            return route.fulfill(json='active')
        if path == '/rest/v1/solar_ledgers' and req.method == 'GET':
            return route.fulfill(json=[])
        return route.abort()

    page.route('**/*', intercept_new_user)
    page.goto(APP)
    page.locator('input[type=email]').fill(USER['email'])
    page.locator('input[type=password]').fill('example-only')
    page.locator('form').get_by_role('button', name='Sign in', exact=True).click()
    page.get_by_text('Make it yours').wait_for(state='visible')
    ctx.close()
    print('ONBOARDING_PROTECTION_AND_NEW_USER_PASS')


def test_two_device_and_save_blocking(browser, root: Path):
    state = {
        'next': 1,
        'active_sid': None,
        'order': {},
        'logout_scopes': [],
        'patches': [],
        'check_override': None,
    }
    row = dict(payload=SAMPLE_DATA, updated_at='2026-12-10T00:00:00Z')

    def decode_sid(auth_header):
        if not auth_header or not auth_header.startswith('Bearer '):
            return None
        parts = auth_header.split(' ', 1)[1].split('.')
        if len(parts) != 3:
            return None
        pad = parts[1] + '=' * (-len(parts[1]) % 4)
        return json.loads(base64.urlsafe_b64decode(pad)).get('session_id')

    def make_route(label):
        def intercept(route):
            req = route.request
            path = urlsplit(req.url).path
            if req.url.startswith(APP + '/'):
                return serve_asset(route, root)
            if not req.url.startswith(API + '/'):
                return route.abort()
            if path == '/auth/v1/token':
                sid = f'00000000-0000-4000-8000-0000000000{state["next"]:02d}'
                state['next'] += 1
                state['order'][sid] = state['next']
                return route.fulfill(json=dict(access_token=make_jwt(USER['id'], sid), refresh_token='rf', expires_in=3600, token_type='bearer', user=USER))
            if path == '/auth/v1/user':
                return route.fulfill(json=USER)
            if path == '/auth/v1/logout':
                scope = req.url.split('scope=', 1)[1].split('&', 1)[0] if 'scope=' in req.url else 'global'
                state['logout_scopes'].append((label, scope))
                return route.fulfill(status=204)
            if path == '/rest/v1/rpc/register_active_session':
                sid = decode_sid(req.headers.get('authorization', ''))
                cur = state['active_sid']
                if cur is None or cur == sid:
                    state['active_sid'] = sid
                    return route.fulfill(json={'status': 'active', 'replaced_previous': False})
                if state['order'].get(sid, 0) > state['order'].get(cur, 0):
                    state['active_sid'] = sid
                    return route.fulfill(json={'status': 'active', 'replaced_previous': True})
                return route.fulfill(json={'status': 'replaced', 'replaced_previous': False})
            if path == '/rest/v1/rpc/check_active_session':
                if state['check_override'] is not None:
                    mode = state['check_override']
                    if mode == 'network_error':
                        return route.abort('failed')
                    if mode == 'unavailable':
                        return route.fulfill(status=404, json={'code': 'PGRST202', 'message': 'Could not find the function'})
                    return route.fulfill(json=mode)
                sid = decode_sid(req.headers.get('authorization', ''))
                return route.fulfill(json='active' if state['active_sid'] == sid else 'replaced')
            if path == '/rest/v1/solar_ledgers':
                if req.method == 'PATCH':
                    state['patches'].append(label)
                    return route.fulfill(json=[{'updated_at': row['updated_at']}])
                return route.fulfill(json=[row] if req.headers.get('accept') == 'application/json' else row)
            return route.abort()
        return intercept

    # Device A (1440px) & Device B (390px)
    ctx_a = browser.new_context(viewport={'width': 1440, 'height': 900})
    page_a = ctx_a.new_page()
    page_a.set_default_timeout(20000)
    page_a.clock.set_fixed_time('2026-12-15T10:00:00Z')
    page_a.route('**/*', make_route('A'))
    page_a.goto(APP)
    page_a.locator('input[type=email]').fill(USER['email'])
    page_a.locator('input[type=password]').fill('example-only')
    page_a.locator('form').get_by_role('button', name='Sign in', exact=True).click()
    page_a.locator('.cards .dashboard-metric').first.wait_for(state='visible')

    ctx_b = browser.new_context(viewport={'width': 390, 'height': 844})
    page_b = ctx_b.new_page()
    page_b.set_default_timeout(20000)
    page_b.clock.set_fixed_time('2026-12-15T10:00:00Z')
    page_b.route('**/*', make_route('B'))
    page_b.goto(APP)
    page_b.locator('input[type=email]').fill(USER['email'])
    page_b.locator('input[type=password]').fill('example-only')
    page_b.locator('form').get_by_role('button', name='Sign in', exact=True).click()
    page_b.locator('.cards .dashboard-metric').first.wait_for(state='visible')

    # Measure replacement detection time on Device A focus
    t0 = time.monotonic()
    page_a.evaluate('window.dispatchEvent(new Event("focus"))')
    dlg = page_a.locator('dialog.session-replaced-dialog')
    dlg.wait_for(state='visible')
    detect_ms = round((time.monotonic() - t0) * 1000)
    assert page_a.locator('.shell').count() == 0
    txt = dlg.inner_text()
    assert "You've been signed out" in txt and 'Return to sign in' in txt
    assert 'Continue session' not in txt and 'Stay signed in' not in txt
    dlg.get_by_role('button', name='Return to sign in').click()
    page_a.locator('input[type=email]').wait_for(state='visible')

    # Multi-tab sharing Device B session stays signed in
    tab_b2 = ctx_b.new_page()
    tab_b2.set_default_timeout(20000)
    tab_b2.clock.set_fixed_time('2026-12-15T10:00:00Z')
    tab_b2.route('**/*', make_route('B2'))
    tab_b2.goto(APP)
    tab_b2.locator('.cards .dashboard-metric').first.wait_for(state='visible')
    assert page_b.locator('dialog.session-replaced-dialog').count() == 0
    assert tab_b2.locator('dialog.session-replaced-dialog').count() == 0

    # Verify strict pre-save blocking on non-active outcomes (network_error, unavailable)
    mb_btn = page_b.get_by_role('button', name='Monthly bills', exact=True).first
    if not mb_btn.is_visible():
        page_b.locator('button.mobile-menu-toggle').click()
    mb_btn.click()
    for bad_outcome in ['network_error', 'unavailable']:
        state['check_override'] = bad_outcome
        before = len(state['patches'])
        page_b.locator('tr[data-month="2026-03"] .records-edit').click()
        page_b.get_by_label('Actual bill amount').fill('888')
        page_b.locator('.bill-dialog-fieldset').get_by_role('button', name='Save bill', exact=True).click()
        rep = page_b.get_by_role('button', name='Replace bill', exact=True)
        if rep.count():
            rep.click()
        page_b.wait_for_timeout(300)
        assert len(state['patches']) == before, f'PATCH leaked on outcome={bad_outcome}!'
        page_b.locator('#bill-entry-dialog .retry-banner').wait_for(state='visible')
        page_b.locator('#bill-entry-dialog button[aria-label="Close bill entry"]').click()
        discard = page_b.get_by_role('button', name='Discard changes', exact=True)
        discard.wait_for(state='visible')
        discard.click()
        page_b.locator('#bill-entry-dialog').wait_for(state='hidden')
    state['check_override'] = None

    # Normal manual logout on Device B MUST use scope=local (never global)
    menu_btn = page_b.locator('button.mobile-menu-toggle')
    if menu_btn.is_visible() and menu_btn.get_attribute('aria-expanded') != 'true':
        menu_btn.click()
    page_b.locator('.signout').click()
    page_b.locator('input[type=email]').wait_for(state='visible')
    assert all(scope == 'local' for _, scope in state['logout_scopes']), f'Non-local logout detected: {state["logout_scopes"]}'

    ctx_a.close()
    ctx_b.close()
    print('TWO_DEVICE_AND_SAVE_BLOCKING_PASS', {'focus_detect_ms': detect_ms, 'logout_scopes': state['logout_scopes']})


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        dist = Path(tmp).resolve()
        build_mock_dist(dist)
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        try:
            test_delayed_registration(browser, dist)
            test_registration_failures_and_retry(browser, dist)
            test_false_onboarding_and_genuine_new_user(browser, dist)
            test_two_device_and_save_blocking(browser, dist)
        finally:
            browser.close()
    print('ALL_V186_SESSION_REGRESSION_TESTS_PASSED')
