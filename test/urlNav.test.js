import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRouteSearch, cycleYearForMonth, isAuthCallbackUrl, parseRoute } from '../src/urlNav.js';

test('parseRoute handles valid tabs and bookmarked monthly dashboards', () => {
 assert.deepEqual(parseRoute('?tab=dashboard'), { page: 'Dashboard', month: null, hasTab: true, valid: true });
 assert.deepEqual(parseRoute('?tab=bills'), { page: 'Monthly bills', month: null, hasTab: true, valid: true });
 assert.deepEqual(parseRoute('?tab=comparison'), { page: 'Comparison', month: null, hasTab: true, valid: true });
 assert.deepEqual(parseRoute('?tab=alerts'), { page: 'Alerts', month: null, hasTab: true, valid: true });
 assert.deepEqual(parseRoute('?tab=preferences'), { page: 'Settings', month: null, hasTab: true, valid: true });
 assert.deepEqual(parseRoute('?tab=updates'), { page: 'Utility updates', month: null, hasTab: true, valid: true });
 assert.deepEqual(parseRoute('?tab=updates&history=all'), { page: 'Utility updates', month: null, history: 'all', hasTab: true, valid: true });
 assert.deepEqual(parseRoute('?tab=bills&month=2026-11'), { page: 'Month dashboard', month: '2026-11', hasTab: true, valid: true });
});

test('parseRoute falls back safely on invalid routes or malformed months', () => {
 assert.equal(parseRoute('?tab=unknown').page, 'Dashboard');
 assert.equal(parseRoute('?tab=unknown').valid, false);
 assert.equal(parseRoute('?tab=bills&month=2026-13').page, 'Monthly bills');
 assert.equal(parseRoute('?tab=bills&month=invalid').month, null);
 assert.equal(parseRoute('?tab=updates&history=nope').history, undefined);
 assert.equal(parseRoute('').page, 'Dashboard');
});

test('buildRouteSearch strips sensitive parameters and builds clean bookmark URLs', () => {
 assert.equal(buildRouteSearch('Month dashboard', '2026-11', '?token=secret&amount=999'), '?tab=bills&month=2026-11');
 assert.equal(buildRouteSearch('Alerts', null, '?user_id=abc'), '?tab=alerts');
 assert.equal(buildRouteSearch('Settings', null, '?auth=recovery'), '?tab=preferences&auth=recovery');
 assert.equal(buildRouteSearch('Utility updates', null, '', { history: 'all' }), '?tab=updates&history=all');
 assert.equal(buildRouteSearch('Utility updates', null, '?tab=updates&history=all', { history: null }), '?tab=updates');
});

test('isAuthCallbackUrl detects Supabase recovery, OAuth, and verification URLs', () => {
 assert.equal(isAuthCallbackUrl('?auth=recovery', ''), true);
 assert.equal(isAuthCallbackUrl('?code=oauth-code', ''), true);
 assert.equal(isAuthCallbackUrl('', '#access_token=abc&type=recovery'), true);
 assert.equal(isAuthCallbackUrl('?tab=bills&month=2026-11', ''), false);
});

test('cycleYearForMonth resolves the correct annual cycle start year', () => {
 assert.equal(cycleYearForMonth('2026-11', 4), 2026);
 assert.equal(cycleYearForMonth('2027-02', 4), 2026);
 assert.equal(cycleYearForMonth('2026-03', 4), 2025);
 assert.equal(cycleYearForMonth('2026-02', 3), 2025);
 assert.equal(cycleYearForMonth('2026-03', 3), 2026);
 assert.equal(cycleYearForMonth('bad', 4), null);
});
