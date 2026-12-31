import test from 'node:test';
import assert from 'node:assert/strict';
import {
 COUNTER_DURATION,
 detectDecimals,
 interpolateCounter,
 setCounterScope,
 hasCounterAnimated,
 markCounterAnimated,
 resetAnimatedCounters
} from '../src/numberMotion.js';

test('counter completion tracks first visit per stable key and survives remount checks', () => {
 setCounterScope('user-a');
 resetAnimatedCounters();
 assert.equal(hasCounterAnimated('dashboard:Total import'), false);
 markCounterAnimated('dashboard:Total import');
 assert.equal(hasCounterAnimated('dashboard:Total import'), true);
 assert.equal(hasCounterAnimated('dashboard:Total export'), false);
});

test('changing authenticated account resets completed first-visit counters', () => {
 setCounterScope('user-a');
 markCounterAnimated('dashboard:consumption');
 assert.equal(hasCounterAnimated('dashboard:consumption'), true);

 setCounterScope('user-b');
 assert.equal(hasCounterAnimated('dashboard:consumption'), false);
 markCounterAnimated('dashboard:consumption');
 assert.equal(hasCounterAnimated('dashboard:consumption'), true);

 setCounterScope('local');
 assert.equal(hasCounterAnimated('dashboard:consumption'), false);
});

test('interpolation preserves sign, endpoints, and decimal precision', () => {
 assert.ok(COUNTER_DURATION >= 700 && COUNTER_DURATION <= 1000);
 assert.equal(interpolateCounter(1535.5, 0), 0);
 assert.equal(interpolateCounter(1535.5, 1), 1535.5);
 assert.equal(interpolateCounter(-224.75, 1), -224.75);
 assert.ok(interpolateCounter(-224.75, 0.5) < 0);
 assert.equal(detectDecimals(1535.5), 1);
 assert.equal(detectDecimals(-224.75), 2);
 assert.equal(detectDecimals(310), 0);
});
