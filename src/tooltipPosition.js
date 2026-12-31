/**
 * Compute responsive, boundary-safe tooltip coordinates anchored close to the
 * hovered/tapped/focused Energy Flow bar group.
 *
 * Placement preference:
 *  1. Above the highest bar in the group
 *  2. To the left or right when vertical space above is insufficient
 *  3. Below the anchor when needed to avoid clipping
 *
 * All coordinates are relative to the `.flow-wrap` container.
 */
export function computeTooltipPosition({
 anchor,
 barTop,
 container,
 tooltip,
 gap = 10,
 pad = 6
}) {
 const cw = Math.max(0, Number(container?.width) || 0);
 const ch = Math.max(0, Number(container?.height) || 0);
 const tw = Math.max(0, Number(tooltip?.width) || 184);
 const th = Math.max(0, Number(tooltip?.height) || 94);
 const centerX = Number(anchor?.centerX) || 0;
 const barLeft = Number(anchor?.barLeft ?? anchor?.left ?? centerX);
 const barRight = Number(anchor?.barRight ?? anchor?.right ?? centerX);
 const anchorTop = Number.isFinite(barTop) ? barTop : Number(anchor?.top) || 0;
 const anchorBottom = Number(anchor?.bottom) || ch;

 const clampX = x => Math.round(Math.max(pad, Math.min(x, Math.max(pad, cw - tw - pad))));
 const clampY = y => Math.round(Math.max(pad, Math.min(y, Math.max(pad, ch - th - pad))));

 // Optional viewport clearance check so tooltip isn't pushed above the visible viewport
 const containerVpTop = Number.isFinite(container?.viewportTop) ? container.viewportTop : null;
 const vpTopLimit = containerVpTop !== null ? Math.max(0, 8 - containerVpTop) : -12;

 // 1. Preferred: immediately above the highest bar
 const aboveTop = anchorTop - th - gap;
 if (aboveTop >= vpTopLimit) {
  return {
   left: clampX(centerX - tw / 2),
   top: Math.round(aboveTop),
   placement: 'top'
  };
 }

 // 2. Side placement (whichever side has more space)
 const spaceRight = cw - barRight - gap - pad;
 const spaceLeft = barLeft - gap - pad;
 const barMidY = (anchorTop + anchorBottom) / 2;

 if (spaceRight >= tw || spaceLeft >= tw) {
  const preferRight = spaceRight >= spaceLeft;
  const sideLeft = preferRight ? barRight + gap : barLeft - gap - tw;
  const maxY = Math.max(pad, ch - th - pad);
  const sideTop = Math.round(Math.max(pad, Math.min(barMidY - th / 2, maxY)));
  return {
   left: clampX(sideLeft),
   top: sideTop,
   placement: preferRight ? 'right' : 'left'
  };
 }

 // 3. Fallback: below the bar anchor (or clamped inside container if very tight)
 const belowTop = anchorBottom + gap;
 if (ch >= th + pad * 2) {
  return {
   left: clampX(centerX - tw / 2),
   top: clampY(belowTop),
   placement: 'bottom'
  };
 }

 return {
  left: clampX(centerX - tw / 2),
  top: Math.max(-th - 4, Math.round(aboveTop)),
  placement: 'top'
 };
}
