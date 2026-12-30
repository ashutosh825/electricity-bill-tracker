import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAlertDetail, alertShortTitle} from '../src/alertDetails.js';

test('closing surplus mismatch calculates exact expected balance and signed difference', () => {
 const detail = buildAlertDetail(
  {month: '2026-06', opening: 536.51, import: 406.3, export: 292.73, closing: 430},
  'Closing surplus differs from calculated balance'
 );
 assert.equal(detail.monthLabel, 'June 2026');
 assert.equal(detail.title, 'Closing surplus mismatch');
 assert.equal(detail.uncalculable, false);
 assert.equal(detail.comparison.find(r => r.label === 'Expected closing surplus').value, '422.94 kWh');
 assert.equal(detail.comparison.find(r => r.label === 'Reported closing surplus').value, '430 kWh');
 assert.equal(detail.comparison.find(r => r.label === 'Difference').value, '+7.06 kWh');
 assert.match(detail.substitution, /max\(0, 536\.51 \+ 292\.73 − 406\.3\)/);
 assert.match(detail.reason, /exceeds the calculated closing surplus by 7\.06 kWh/);
});

test('closing surplus mismatch handles lower reported value and preserves zero readings', () => {
 const detail = buildAlertDetail(
  {month: '2026-07', opening: 0, import: 100, export: 150, closing: 40},
  'Closing surplus differs from calculated balance'
 );
 assert.equal(detail.readings.find(r => r.label === 'Opening surplus').value, '0 kWh');
 assert.equal(detail.comparison.find(r => r.label === 'Expected closing surplus').value, '50 kWh');
 assert.equal(detail.comparison.find(r => r.label === 'Difference').value, '-10 kWh');
 assert.match(detail.reason, /lower than the calculated closing surplus by 10 kWh/);
});

test('closing surplus with missing reading never substitutes zero', () => {
 const detail = buildAlertDetail(
  {month: '2026-08', opening: '', import: 200, export: 100, closing: 10},
  'Closing surplus differs from calculated balance'
 );
 assert.equal(detail.uncalculable, true);
 assert.equal(detail.readings.find(r => r.label === 'Opening surplus').value, 'Not recorded');
 assert.equal(detail.comparison.find(r => r.label === 'Expected closing surplus').value, 'Not recorded');
 assert.match(detail.reason, /opening surplus is missing/);
});

test('opening surplus carry-forward mismatch handles previous closing and missing previous month', () => {
 const mismatch = buildAlertDetail(
  {month: '2026-07', opening: 400},
  'Opening surplus differs from previous closing',
  {month: '2026-06', closing: 422.94}
 );
 assert.equal(mismatch.title, 'Opening surplus carry-forward mismatch');
 assert.equal(mismatch.comparison.find(r => r.label === 'Difference').value, '-22.94 kWh');
 assert.match(mismatch.reason, /June 2026’s reported closing surplus by 22\.94 kWh/);

 const missingPrev = buildAlertDetail(
  {month: '2026-07', opening: 400},
  'Opening surplus differs from previous closing',
  null
 );
 assert.equal(missingPrev.uncalculable, true);
 assert.match(missingPrev.reason, /previous month bill is not recorded/);
});

test('solar export exceeding generation reports excess without inventing consumption', () => {
 const detail = buildAlertDetail(
  {month: '2026-05', import: 100, export: 250.5, generation: 200},
  'Solar export exceeds recorded generation; check matching meter periods or battery storage'
 );
 assert.equal(detail.title, 'Solar export exceeds generation');
 assert.equal(detail.comparison.find(r => r.label === 'Export above generation').value, '+50.5 kWh');
 assert.equal(detail.comparison.find(r => r.label === 'Household consumption').value, 'Cannot calculate');
});

test('negative reading alert flags exact negative fields and fallback alert stays safe', () => {
 const neg = buildAlertDetail(
  {month: '2026-04', import: -12.5, export: 50, opening: 0, closing: 62.5},
  'Negative meter or surplus value'
 );
 assert.equal(neg.readings.find(r => r.label === 'Grid import').tone, 'warning');
 assert.equal(neg.comparison.find(r => r.label === 'Flagged entries').value, 'Grid import');

 const fallback = buildAlertDetail(
  {month: '2026-04', import: 100, export: 80},
  'Custom reconciliation note'
 );
 assert.equal(fallback.title, 'Reconciliation alert');
 assert.equal(fallback.uncalculable, true);
 assert.equal(alertShortTitle('Closing surplus differs from calculated balance'), 'Closing surplus mismatch');
});
