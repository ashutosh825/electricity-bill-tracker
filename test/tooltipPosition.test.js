import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTooltipPosition } from '../src/tooltipPosition.js';

const baseContainer = { width: 620, height: 190, viewportTop: 220 };
const baseTooltip = { width: 176, height: 96 };

test('places tooltip immediately above short bars centered on the month group', () => {
 const pos = computeTooltipPosition({
  anchor: { left: 260, right: 310, barLeft: 270, barRight: 300, centerX: 285, top: 20, bottom: 156 },
  barTop: 120,
  container: baseContainer,
  tooltip: baseTooltip
 });
 assert.equal(pos.placement, 'top');
 assert.equal(pos.top, 120 - 96 - 10);
 assert.equal(pos.left, 285 - 88);
});

test('places tooltip to the right or left for tall bars without vertical room above', () => {
 const pos = computeTooltipPosition({
  anchor: { left: 180, right: 230, barLeft: 190, barRight: 220, centerX: 205, top: 20, bottom: 156 },
  barTop: 25,
  container: baseContainer,
  tooltip: baseTooltip
 });
 assert.equal(pos.placement, 'right');
 assert.equal(pos.left, 230);
 assert.ok(pos.top >= 6 && pos.top + 96 <= baseContainer.height);

 const rightSide = computeTooltipPosition({
  anchor: { left: 530, right: 580, barLeft: 540, barRight: 570, centerX: 555, top: 20, bottom: 156 },
  barTop: 25,
  container: baseContainer,
  tooltip: baseTooltip
 });
 assert.equal(rightSide.placement, 'left');
 assert.equal(rightSide.left, 540 - 10 - 176);
});

test('clamps first and last months inside container bounds on narrow screens', () => {
 const first = computeTooltipPosition({
  anchor: { left: 10, right: 40, barLeft: 15, barRight: 35, centerX: 25, top: 20, bottom: 150 },
  barTop: 120,
  container: { width: 320, height: 180, viewportTop: 200 },
  tooltip: { width: 170, height: 92 }
 });
 assert.ok(first.left >= 6);
 assert.ok(first.left + 170 <= 320 - 6);

 const last = computeTooltipPosition({
  anchor: { left: 280, right: 315, barLeft: 285, barRight: 310, centerX: 298, top: 20, bottom: 150 },
  barTop: 120,
  container: { width: 320, height: 180, viewportTop: 200 },
  tooltip: { width: 170, height: 92 }
 });
 assert.ok(last.left >= 6);
 assert.ok(last.left + 170 <= 320 - 6);
});

test('falls back below when neither above nor sides have enough room', () => {
 const pos = computeTooltipPosition({
  anchor: { left: 90, right: 130, barLeft: 95, barRight: 125, centerX: 110, top: 10, bottom: 100 },
  barTop: 15,
  container: { width: 220, height: 220, viewportTop: 200 },
  tooltip: { width: 170, height: 90 }
 });
 assert.equal(pos.placement, 'bottom');
 assert.ok(pos.top >= 100);
});
