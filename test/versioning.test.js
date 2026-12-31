import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
 officialUpdates,
 allOfficialUpdates,
 recentOfficialUpdates,
 nextOfficialUpdateLimit,
 latestReleaseVersion,
 compareVersions,
 parseVersion,
 formatVersion,
 isFeatureReleaseVersion,
 isValidIsoDate,
 validateReleaseRegistry
} from '../src/officialUpdates.js';
import { renderChangelog } from '../scripts/generate-changelog.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
const mainJsx = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const updatesJsx = readFileSync(new URL('../src/OfficialUpdates.jsx', import.meta.url), 'utf8');

test('every release passes full registry validation with unique IDs, versions, and valid ISO dates', () => {
 const meta = validateReleaseRegistry(officialUpdates);
 assert.equal(meta.valid, true);
 assert.ok(meta.count >= 37, `Expected at least 37 releases, got ${meta.count}`);
 assert.equal(meta.earliest, '1.0.0');
 assert.ok(compareVersions(meta.latest, '1.8.3') >= 0);

 const ids = new Set();
 const versions = new Set();
 for (const u of officialUpdates) {
  assert.ok(parseVersion(u.version), `Invalid SemVer: ${u.version}`);
  assert.equal(u.version.startsWith('v'), false, `Version must not store leading v: ${u.version}`);
  assert.ok(isValidIsoDate(u.date), `Invalid ISO date: ${u.date}`);
  assert.equal(ids.has(u.id), false, `Duplicate id: ${u.id}`);
  assert.equal(versions.has(u.version), false, `Duplicate version: ${u.version}`);
  ids.add(u.id);
  versions.add(u.version);
 }
});

test('semantic version comparison uses numeric ordering for all three components', () => {
 assert.equal(compareVersions('1.6.10', '1.6.9'), 1);
 assert.equal(compareVersions('1.8.10', '1.8.9'), 1);
 assert.equal(compareVersions('1.10.0', '1.9.12'), 1);
 assert.equal(compareVersions('2.0.0', '1.99.99'), 1);
 assert.equal(compareVersions('1.8.3', '1.8.3'), 0);
 assert.equal(compareVersions('1.0.0', '1.0.1'), -1);
 assert.equal(parseVersion('v1.8.3'), null);
 assert.equal(parseVersion('1.08.3'), null);
 assert.equal(isFeatureReleaseVersion('1.1.0'), true);
 assert.equal(isFeatureReleaseVersion('1.2.0'), true);
 assert.equal(isFeatureReleaseVersion('1.8.0'), true);
 assert.equal(isFeatureReleaseVersion('1.8.3'), false);
});

test('formatVersion prevents duplicate vv prefixes', () => {
 assert.equal(formatVersion('1.8.3'), 'v1.8.3');
 assert.equal(formatVersion('v1.8.3'), 'v1.8.3');
 assert.equal(formatVersion('vv1.8.3'), 'v1.8.3');
 assert.equal(formatVersion(''), '');
});

test('same-date releases preserve strict descending version order', () => {
 const ordered = allOfficialUpdates(officialUpdates);
 for (let i = 1; i < ordered.length; i++) {
  const prev = ordered[i - 1];
  const curr = ordered[i];
  assert.ok(prev.date >= curr.date, `Dates out of order: ${prev.date} before ${curr.date}`);
  assert.equal(compareVersions(prev.version, curr.version), 1, `Expected v${prev.version} > v${curr.version}`);
 }
});

test('minor version increments reset patch to zero in historical assignments', () => {
 const ordered = allOfficialUpdates(officialUpdates).reverse(); // oldest -> newest
 for (let i = 1; i < ordered.length; i++) {
  const [pm, pn, pp] = parseVersion(ordered[i - 1].version);
  const [cm, cn, cp] = parseVersion(ordered[i].version);
  if (cm === pm && cn > pn) {
   assert.equal(cp, 0, `Minor increment ${ordered[i].version} must reset patch to 0`);
  }
  if (cm === pm && cn === pn) {
   assert.ok(cp > pp, `Patch must increase monotonically: ${ordered[i - 1].version} -> ${ordered[i].version}`);
  }
 }
});

test('package.json, release registry, footer source, and CHANGELOG.md are synchronised', () => {
 const latest = latestReleaseVersion(officialUpdates);
 assert.equal(pkg.version, latest);
 assert.ok(changelog.includes(`Current version: v${latest}`), 'CHANGELOG.md missing current version line');
 assert.ok(mainJsx.includes('formatAppVersion(APP_VERSION)'), 'Footer must read version from APP_VERSION');
 assert.equal(/<footer>[^<]*\bv\d+\.\d+\.\d+\b/.test(mainJsx), false, 'Footer must not hardcode a version literal');
});

test('CHANGELOG.md generation is deterministic, synchronised, and contains every release', () => {
 const first = renderChangelog(officialUpdates);
 const second = renderChangelog(officialUpdates);
 assert.equal(first, second);
 assert.equal(changelog.replace(/\r\n/g, "\n"), first);
 for (const u of allOfficialUpdates(officialUpdates)) {
  assert.ok(changelog.includes(`## v${u.version} — ${u.date}`), `Missing heading for v${u.version}`);
  assert.ok(changelog.includes(`### ${u.title}`), `Missing title for v${u.version}`);
 }
});

test('historical anchor announcements retain exact IDs, versions, and titles', () => {
 const byVersion = new Map(officialUpdates.map(u => [u.version, u]));
 assert.equal(byVersion.get('1.0.0')?.id, 'authentication');
 assert.equal(byVersion.get('1.0.0')?.title, 'New login methods');
 assert.equal(byVersion.get('1.6.10')?.id, 'dashboard-shortcuts-energy-flow-scale');
 assert.equal(byVersion.get('1.7.0')?.id, 'electricity-bill-tracker-branding');
 assert.equal(byVersion.get('1.8.0')?.id, 'smarter-insights-annual-reports-reliability-2026-12-31');
 assert.equal(byVersion.get('1.8.1')?.id, 'safer-sync-reports-monthly-projections-2026-12-31');
 assert.equal(byVersion.get('1.8.2')?.id, 'save-recovery-hindi-2026-12-31');
 assert.equal(byVersion.get('1.8.3')?.title, 'Version numbers and complete release history');
 assert.ok(byVersion.get('1.0.0')?.notes.includes('Email and password authentication'));
 assert.ok(byVersion.get('1.7.0')?.notes.includes('Solar Ledger has been renamed'));
});

test('recent updates cap at 10 (3 -> 6 -> 10 -> 3) while full history returns every release', () => {
 const all = allOfficialUpdates(officialUpdates);
 const recent = recentOfficialUpdates(officialUpdates);
 assert.equal(recent.length, 10);
 assert.equal(all.length, officialUpdates.length);
 assert.ok(all.length >= recent.length);
 assert.equal(nextOfficialUpdateLimit(3, recent.length), 6);
 assert.equal(nextOfficialUpdateLimit(6, recent.length), 10);
 assert.equal(nextOfficialUpdateLimit(10, recent.length), 3);
});

test('OfficialUpdates component shows Latest badge only on newest item and exposes history toggle', () => {
 assert.ok(updatesJsx.includes("i === 0 && <span className=\"official-latest\">Latest</span>"));
 assert.ok(updatesJsx.includes("'View release history'"));
 assert.ok(updatesJsx.includes("'Back to recent updates'"));
});

test('public release registry contains no sensitive credentials or personal identifiers', () => {
 const serialized = JSON.stringify(officialUpdates);
 assert.equal(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(serialized), false, 'Email found in officialUpdates');
 assert.equal(/\beyJ[A-Za-z0-9_-]{10,}\./.test(serialized), false, 'JWT-like token found in officialUpdates');
 assert.equal(/service_role|sb_secret_|sk_live_/i.test(serialized), false, 'Secret key marker found in officialUpdates');
});
