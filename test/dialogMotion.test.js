import test from 'node:test';
import assert from 'node:assert/strict';
import {
 captureDialogOrigin,
 computeDialogOffset,
 openDialog,
 closeDialog
} from '../src/dialogMotion.js';

function mockDialog({rect = {left: 300, top: 200, width: 400, height: 300}, withWaapi = false} = {}) {
 const animations = [];
 const dialog = {
  open: true,
  inert: false,
  dataset: {},
  calls: 0,
  showModalCalls: 0,
  showModal() { this.open = true; this.showModalCalls++; },
  close() { this.open = false; this.calls++; },
  getBoundingClientRect() { return {...rect, right: rect.left + rect.width, bottom: rect.top + rect.height}; }
 };
 if (withWaapi) {
  dialog.animate = (keyframes, options) => {
   let resolveFinished;
   const finished = new Promise(r => { resolveFinished = r; });
   const anim = {
    keyframes,
    options,
    canceled: false,
    finished,
    cancel() { this.canceled = true; resolveFinished(); },
    finish() { resolveFinished(); }
   };
   animations.push(anim);
   return anim;
  };
 }
 return {dialog, animations};
}

test('animated close keeps dialog modal until exit finishes and coalesces requests', async () => {
 const {dialog: d} = mockDialog();
 const pending = closeDialog(d);
 assert.equal(d.open, true);
 assert.equal(d.inert, true);
 assert.equal(d.dataset.closing, '');
 assert.equal(closeDialog(d), pending);
 await pending;
 assert.equal(d.open, false);
 assert.equal(d.calls, 1);
 assert.equal(d.inert, false);
 assert.equal(d.dataset.closing, undefined);
});

test('reduced motion closes immediately', async () => {
 const prev = globalThis.matchMedia;
 globalThis.matchMedia = () => ({matches: true});
 try {
  const {dialog: d} = mockDialog();
  const result = closeDialog(d);
  assert.equal(d.open, false);
  await result;
  assert.equal(d.calls, 1);
 } finally {
  if (prev) globalThis.matchMedia = prev;
  else delete globalThis.matchMedia;
 }
});

test('missing or closed dialog is a no-op', async () => {
 await closeDialog(null);
 const {dialog: d} = mockDialog();
 d.open = false;
 await closeDialog(d);
 assert.equal(d.calls, 0);
});

test('captureDialogOrigin distinguishes pointer clicks from keyboard activations', () => {
 const button = {
  isConnected: true,
  getBoundingClientRect: () => ({left: 100, top: 80, width: 120, height: 40, right: 220, bottom: 120})
 };
 const pointer = captureDialogOrigin(button, {detail: 1, clientX: 112, clientY: 95});
 assert.deepEqual({x: pointer.x, y: pointer.y, usePoint: pointer.usePoint}, {x: 112, y: 95, usePoint: true});

 const keyboard = captureDialogOrigin(button, {detail: 0, clientX: 0, clientY: 0});
 assert.deepEqual({x: keyboard.x, y: keyboard.y, usePoint: keyboard.usePoint}, {x: 160, y: 100, usePoint: false});

 const missing = captureDialogOrigin(null, null);
 assert.equal(missing.x, null);
 assert.equal(missing.y, null);
});

test('computeDialogOffset uses click point on open, recalculates element center on close, and falls back when removed', () => {
 const dialogRect = {left: 300, top: 200, width: 400, height: 300, right: 700, bottom: 500}; // center (500, 350)
 let buttonRect = {left: 80, top: 60, width: 120, height: 40, right: 200, bottom: 100};
 const button = {isConnected: true, getBoundingClientRect: () => buttonRect};
 const origin = captureDialogOrigin(button, {detail: 1, clientX: 100, clientY: 80});

 const openOffset = computeDialogOffset(dialogRect, origin, {width: 1200, height: 800}, true);
 assert.deepEqual(openOffset, {dx: -400, dy: -270, centered: false});

 // Simulate resize moving button before close
 buttonRect = {left: 700, top: 500, width: 120, height: 40, right: 820, bottom: 540};
 const closeOffset = computeDialogOffset(dialogRect, origin, {width: 1200, height: 800}, false);
 assert.deepEqual(closeOffset, {dx: 260, dy: 170, centered: false});

 // Simulate removed element with offscreen saved point
 const detached = {element: {isConnected: false}, x: -200, y: -200, usePoint: true};
 const fallback = computeDialogOffset(dialogRect, detached, {width: 1200, height: 800}, false);
 assert.deepEqual(fallback, {dx: 0, dy: 0, centered: true});
});

test('two-way WAAPI open and close animations mark data-motion=waapi and cancel cleanly on rapid close', async () => {
 const prevWindow = globalThis.window;
 globalThis.window = {innerWidth: 1200, innerHeight: 800};
 try {
  const {dialog, animations} = mockDialog({withWaapi: true});
  dialog.open = false;
  const button = {
   isConnected: true,
   getBoundingClientRect: () => ({left: 80, top: 60, width: 120, height: 40, right: 200, bottom: 100})
  };
  const origin = captureDialogOrigin(button, {detail: 1, clientX: 100, clientY: 80});
  openDialog(dialog, origin);
  assert.equal(dialog.open, true);
  assert.equal(dialog.showModalCalls, 1);
  assert.equal(dialog.dataset.motion, 'waapi');
  assert.equal(animations.length, 1);
  assert.equal(animations[0].keyframes[0].transform, 'translate(-400px, -270px) scale(0.2)');
  assert.equal(animations[0].keyframes[1].transform, 'translate(0px, 0px) scale(1)');

  const closing = closeDialog(dialog);
  assert.equal(animations[0].canceled, true);
  assert.equal(animations.length, 2);
  assert.equal(animations[1].keyframes[1].transform, 'translate(-360px, -270px) scale(0.2)');
  animations[1].finish();
  await closing;
  assert.equal(dialog.open, false);
  assert.equal(dialog.dataset.motion, undefined);
  assert.equal(dialog.dataset.closing, undefined);
 } finally {
  if (prevWindow) globalThis.window = prevWindow;
  else delete globalThis.window;
 }
});
