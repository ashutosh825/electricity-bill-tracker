#!/usr/bin/env node
/**
 * Deterministic CHANGELOG.md generator & verifier.
 * Reads all releases from src/officialUpdates.js (single source of truth),
 * validates metadata and ordering, verifies package.json version sync,
 * and writes or checks root CHANGELOG.md.
 *
 * Usage:
 *   node scripts/generate-changelog.js          # write CHANGELOG.md if changed
 *   node scripts/generate-changelog.js --check  # exit 1 if out of sync
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
 officialUpdates,
 allOfficialUpdates,
 validateReleaseRegistry
} from '../src/officialUpdates.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const CHANGELOG_PATH = path.join(ROOT, 'CHANGELOG.md');
const PKG_PATH = path.join(ROOT, 'package.json');

export function renderChangelog(updates = officialUpdates) {
 const meta = validateReleaseRegistry(updates);
 const ordered = allOfficialUpdates(updates);

 const lines = [
  '# Electricity Bill Tracker — Changelog',
  '',
  'A complete chronological history of application improvements, features, bug fixes and maintenance releases.',
  '',
  'Historical versions before v1.8.3 were assigned retrospectively.',
  '',
  `Current version: v${meta.latest}`,
  ''
 ];

 for (const entry of ordered) {
  lines.push(`## v${entry.version} — ${entry.date}`);
  lines.push('');
  lines.push(`### ${entry.title}`);
  lines.push('');
  lines.push(`Category: ${entry.category}`);
  lines.push('');
  lines.push(entry.notes.trim());
  if (entry.url && /^https?:\/\//i.test(entry.url)) {
   lines.push('');
   lines.push(`[Learn more](${entry.url})`);
  }
  lines.push('');
 }

 return lines.join('\n').trimEnd() + '\n';
}

function main() {
 const checkMode = process.argv.includes('--check');
 const pkg = JSON.parse(readFileSync(PKG_PATH, 'utf8'));
 const meta = validateReleaseRegistry(officialUpdates);

 if (pkg.version !== meta.latest) {
  console.error(
   `Version mismatch: package.json is "${pkg.version}", but latest release in src/officialUpdates.js is "${meta.latest}".`
  );
  process.exit(1);
 }

 const expected = renderChangelog(officialUpdates);
 const exists = existsSync(CHANGELOG_PATH);
 const current = exists ? readFileSync(CHANGELOG_PATH, 'utf8') : null;

 if (checkMode) {
  if (!exists) {
   console.error('CHANGELOG.md does not exist. Run "npm run changelog" to generate it.');
   process.exit(1);
  }
  if (current.replace(/\r\n/g, "\n") !== expected) {
   console.error('CHANGELOG.md is out of sync with src/officialUpdates.js. Run "npm run changelog" to regenerate it.');
   process.exit(1);
  }
  console.log(`CHANGELOG.md is valid and up to date (v${meta.latest}, ${meta.count} releases).`);
  return;
 }

 if (current === expected) {
  console.log(`CHANGELOG.md is already up to date (v${meta.latest}, ${meta.count} releases).`);
  return;
 }

 writeFileSync(CHANGELOG_PATH, expected, 'utf8');
 console.log(`Generated CHANGELOG.md (v${meta.latest}, ${meta.count} releases).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
 main();
}
