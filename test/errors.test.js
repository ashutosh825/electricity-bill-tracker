import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyError } from '../src/errors.js';
import { detectDecimals, easeOutCubic, interpolateCounter } from '../src/numberMotion.js';

test('classifyError separates network, auth, validation, rate limit, and server errors safely', () => {
 assert.equal(classifyError(new TypeError('Failed to fetch')).kind, 'network');
 assert.equal(classifyError({ status: 401, message: 'JWT expired' }).kind, 'auth');
 assert.equal(classifyError({ status: 400, message: 'Invalid numeric field' }).kind, 'validation');
 assert.equal(classifyError({ status: 429, message: 'Too many' }).kind, 'rate_limit');
 assert.equal(classifyError({ status: 503, message: 'Internal server error' }).kind, 'server');
 assert.equal(classifyError(new Error('raw postgres detail')).kind, 'unknown');
 assert.equal(classifyError(new Error('raw postgres detail')).message.includes('postgres'), false);
});

test('counter easing handles negative values and decimal precision cleanly', () => {
 assert.equal(interpolateCounter(100, 0), 0);
 assert.equal(interpolateCounter(100, 1), 100);
 assert.equal(interpolateCounter(-125.5, 1), -125.5);
 assert.ok(interpolateCounter(-100, 0.5) < 0);
 assert.ok(easeOutCubic(0.5) > 0.5);
 assert.equal(detectDecimals(123.45), 2);
 assert.equal(detectDecimals(100), 0);
 assert.equal(detectDecimals(-12.3456), 2);
});
