"""Run with python tests/maintenance.py after npm install and pip install playwright pymupdf openpyxl
and playwright install chromium. All requests are intercepted. No production credentials needed.
"""
import os
import subprocess
import tempfile
import warnings
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from responsive_smoke import SAMPLE_DATA
import fitz
import openpyxl

API = 'https://ledger.invalid'
APP = 'http://127.0.0.1:4179'
user = dict(id='00000000-0000-4000-8000-000000000001', email='tester@example.invalid',
            app_metadata={'provider':'email'}, user_metadata={}, aud='authenticated', role='authenticated')


def run(page, root):
    data = SAMPLE_DATA.copy()
    data['settings'] = dict(data['settings'], distributor='पूर्वांचल विद्युत वितरण निगम')
    failures = [500]
    calls = []
    writes = []
    row = dict(payload=data, updated_at='2026-12-01T00:00:00Z')
    import base64, json as _json
    def _mock_jwt(uid, sid):
        enc = lambda o: base64.urlsafe_b64encode(_json.dumps(o).encode()).decode().rstrip('=')
        return f"{enc({'alg':'HS256','typ':'JWT'})}.{enc({'sub':uid,'session_id':sid,'role':'authenticated'})}.sig"
    mock_sid = '00000000-0000-4000-8000-0000000000aa'
    mock_token = _mock_jwt(user['id'], mock_sid)
    logout_urls = []
    def intercept(route):
        req = route.request
        path = urlsplit(req.url).path
        if req.url.startswith(APP+'/'):
            asset = root / (path.lstrip('/') or 'index.html')
            if asset.is_file() and root in asset.resolve().parents:
                return route.fulfill(path=asset)
            return route.fulfill(status=404)
        if not req.url.startswith(API+'/'):
            return route.abort()
        calls.append(path)
        if path == '/auth/v1/token':
            return route.fulfill(json=dict(access_token=mock_token, refresh_token='mock-refresh',
                                           expires_in=3600, token_type='bearer', user=user))
        if path == '/auth/v1/user':
            return route.fulfill(json=user)
        if path == '/auth/v1/logout':
            logout_urls.append(req.url)
            return route.fulfill(status=204)
        if path == '/rest/v1/rpc/register_active_session':
            return route.fulfill(json={'status': 'active', 'replaced_previous': False})
        if path == '/rest/v1/rpc/check_active_session':
            return route.fulfill(json='active')
        if path == '/rest/v1/solar_ledgers' and req.method == 'GET':
            assert user['id'] in req.url
            if failures:
                return route.fulfill(status=failures.pop(), json={'message':'Unavailable'})

            return route.fulfill(json=[row] if req.headers.get('accept')=='application/json' else row)
        if path == '/rest/v1/solar_ledgers' and req.method == 'PATCH':
            from urllib.parse import unquote
            assert row['updated_at'] in unquote(req.url)
            row.update(req.post_data_json)
            writes.append(next(b['amount'] for b in row['payload']['bills'] if b['month']=='2026-03'))
            if len(writes)==1:
                return route.abort('failed')
            return route.fulfill(json=[{'updated_at':row['updated_at']}])
        route.abort()

    page.route('**/*',intercept)
    page.clock.set_fixed_time('2026-12-15T10:00:00Z')
    page.set_default_timeout(20000)
    page.on('pageerror',lambda err: print(err))
    page.goto(APP)
    page.locator('input[type=email]').fill(user['email'])
    page.locator('input[type=password]').fill('example-only')
    page.locator('form').get_by_role('button',name='Sign in',exact=True).click()
    page.get_by_role('button',name='Retry').first.click()
    page.locator('.shell').wait_for()
    assert calls.index('/rest/v1/rpc/register_active_session') < calls.index('/rest/v1/solar_ledgers'), f'Registration must precede solar_ledgers! calls={calls}'
    page.reload()
    page.locator('.shell').wait_for()
    assert calls.count('/auth/v1/token') == 1
    assert calls.count('/rest/v1/solar_ledgers') >= 3
    page.context.set_offline(True)
    page.locator('.is-offline').wait_for()
    page.context.set_offline(False)
    page.locator('.is-offline').wait_for(state='hidden')
    page.get_by_role('button',name='Monthly bills',exact=True).first.click()
    for label in ['PDF','Excel']:
        page.locator('.export-trigger').click()
        with page.expect_download() as download:
            page.get_by_role('menuitem',name='Download '+label).click()
        file = download.value
        if label == 'PDF':
            assert file.suggested_filename.endswith('.pdf')
            with fitz.open(file.path()) as pdf:
                assert '342.50' in pdf[0].get_text()
                assert pdf[0].get_images()
                if os.getenv('LABEL_PREVIEW'):
                    pdf[0].get_pixmap(clip=fitz.Rect(430,49,810,81),dpi=160).save(os.environ['LABEL_PREVIEW'])
        else:
            assert file.suggested_filename.endswith('.xlsx')
            with open(file.path(),'rb') as stream:
                with warnings.catch_warnings():
                    warnings.filterwarnings("error", message="Workbook contains no default style.*")
                    sheet = openpyxl.load_workbook(stream).active
                assert any(342.5 in row for row in sheet.values)
    # Server accepted the first amount but the browser never received confirmation.
    page.locator('tr[data-month="2026-03"] .records-edit').click()
    for amount, action in [('450','Save bill'),('475','Retry')]:
        page.get_by_label('Actual bill amount').fill(amount)
        page.locator('.bill-dialog-fieldset').get_by_role('button',name=action,exact=True).click()
        page.get_by_role('button',name='Replace bill',exact=True).click()
        if amount == '450':
            page.locator('.bill-dialog-fieldset .retry-banner').wait_for()
    page.locator('.bill-dialog-fieldset').wait_for(state='hidden')
    assert writes == [450,475], writes
    page.locator('.signout').click()
    page.locator('input[type=email]').wait_for()
    assert '/auth/v1/logout' in calls
    assert any('scope=local' in u for u in logout_urls), f'Expected local logout scope, got {logout_urls}'
    page.reload()
    page.locator('input[type=email]').wait_for()
    assert not page.locator('.shell').count()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        subprocess.run(['node', 'node_modules/vite/bin/vite.js', 'build', '--outDir', tmp],check=True,
                       env=dict(os.environ,VITE_SUPABASE_URL=API,VITE_SUPABASE_ANON_KEY='fixture'))
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        run(browser.new_page(viewport={'width':1440,'height':900}),Path(tmp).resolve())
        browser.close()
        print('Session, network and download checks passed')
