import {motionDisabled} from './motion.js';

export const OPEN_DURATION = 320;
export const CLOSE_DURATION = 250;
export const OPEN_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const CLOSE_EASING = 'cubic-bezier(0.4, 0, 1, 1)';
export const ORIGIN_SCALE = 0.2;
const FALLBACK_SCALE = 0.92;

// Keep native dialog modality until the exit animation and backdrop finish.
const pendingClosures = new WeakMap();
const activeAnimations = new WeakMap();
const dialogOrigins = new WeakMap();

function validRect(rect) {
 return !!rect && Number.isFinite(rect.width) && Number.isFinite(rect.height) && rect.width > 0 && rect.height > 0;
}

function rectInViewport(rect, viewport) {
 if (!validRect(rect)) return false;
 if (!viewport || !viewport.width || !viewport.height) return true;
 return rect.right > 0 && rect.bottom > 0 && rect.left < viewport.width && rect.top < viewport.height;
}

function currentViewport() {
 return {
  width: globalThis.window?.innerWidth || 0,
  height: globalThis.window?.innerHeight || 0
 };
}

export function captureDialogOrigin(element, event) {
 const el = element?.getBoundingClientRect ? element : (event?.currentTarget?.getBoundingClientRect ? event.currentTarget : null);
 const rect = el ? el.getBoundingClientRect() : null;
 const hasPointer = !!event && Number.isFinite(event.clientX) && Number.isFinite(event.clientY) &&
  (event.detail > 0 || (event.type && event.type.startsWith('pointer'))) &&
  (event.clientX !== 0 || event.clientY !== 0);

 if (hasPointer) {
  return {element: el, x: event.clientX, y: event.clientY, usePoint: true};
 }
 if (validRect(rect)) {
  return {element: el, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, usePoint: false};
 }
 return {element: el, x: null, y: null, usePoint: false};
}

export function rememberDialogOrigin(dialog, origin) {
 if (dialog && origin) dialogOrigins.set(dialog, origin);
}

export function getDialogOrigin(dialog) {
 return dialog ? dialogOrigins.get(dialog) || null : null;
}

export function computeDialogOffset(dialogRect, origin, viewport = currentViewport(), preferPoint = true) {
 if (!validRect(dialogRect) || !origin) return {dx: 0, dy: 0, centered: true};
 let ox = null;
 let oy = null;
 const el = origin.element;
 const connected = el ? (el.isConnected !== false) : false;
 const elRect = connected && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
 const elVisible = rectInViewport(elRect, viewport);

 if (preferPoint && origin.usePoint && Number.isFinite(origin.x) && Number.isFinite(origin.y)) {
  ox = origin.x;
  oy = origin.y;
 } else if (elVisible) {
  ox = elRect.left + elRect.width / 2;
  oy = elRect.top + elRect.height / 2;
 } else if (Number.isFinite(origin.x) && Number.isFinite(origin.y) &&
  (!viewport?.width || (origin.x >= 0 && origin.x <= viewport.width && origin.y >= 0 && origin.y <= viewport.height))) {
  ox = origin.x;
  oy = origin.y;
 }

 if (!Number.isFinite(ox) || !Number.isFinite(oy)) {
  return {dx: 0, dy: 0, centered: true};
 }

 const cx = dialogRect.left + dialogRect.width / 2;
 const cy = dialogRect.top + dialogRect.height / 2;
 return {dx: Math.round((ox - cx) * 100) / 100, dy: Math.round((oy - cy) * 100) / 100, centered: false};
}

function originTransform(offset) {
 const scale = offset.centered ? FALLBACK_SCALE : ORIGIN_SCALE;
 return `translate(${offset.dx}px, ${offset.dy}px) scale(${scale})`;
}

function cancelActive(dialog) {
 const anim = activeAnimations.get(dialog);
 if (anim) {
  try { anim.cancel(); } catch { /* Animation may already be finished. */ }
  activeAnimations.delete(dialog);
 }
}

export function openDialog(dialog, origin) {
 if (!dialog) return;
 if (origin) dialogOrigins.set(dialog, origin);
 const resolvedOrigin = origin || dialogOrigins.get(dialog) || null;
 cancelActive(dialog);
 if (!dialog.open && typeof dialog.showModal === 'function') dialog.showModal();
 if (dialog.dataset) delete dialog.dataset.closing;

 if (motionDisabled() || typeof dialog.animate !== 'function') {
  if (dialog.dataset) delete dialog.dataset.motion;
  return;
 }

 const rect = dialog.getBoundingClientRect ? dialog.getBoundingClientRect() : null;
 const offset = computeDialogOffset(rect, resolvedOrigin, currentViewport(), true);
 if (dialog.dataset) dialog.dataset.motion = 'waapi';
 const animation = dialog.animate(
  [
   {opacity: 0, transform: originTransform(offset)},
   {opacity: 1, transform: 'translate(0px, 0px) scale(1)'}
  ],
  {duration: OPEN_DURATION, easing: OPEN_EASING, fill: 'backwards'}
 );
 activeAnimations.set(dialog, animation);
 animation.finished?.then(() => {
  if (activeAnimations.get(dialog) === animation) activeAnimations.delete(dialog);
 }, () => {
  if (activeAnimations.get(dialog) === animation) activeAnimations.delete(dialog);
 });
}

export function closeDialog(dialog, explicitOrigin) {
 if (!dialog?.open) return Promise.resolve();
 if (pendingClosures.has(dialog)) return pendingClosures.get(dialog);
 if (explicitOrigin) dialogOrigins.set(dialog, explicitOrigin);
 if (motionDisabled()) {
  cancelActive(dialog);
  if (dialog.dataset) {
   delete dialog.dataset.closing;
   delete dialog.dataset.motion;
  }
  dialog.close();
  return Promise.resolve();
 }

 const previousInert = dialog.inert;
 const hadWaapi = typeof dialog.animate === 'function';
 let startOpacity = 1;
 let startTransform = 'translate(0px, 0px) scale(1)';

 if (hadWaapi && activeAnimations.has(dialog) && typeof globalThis.getComputedStyle === 'function') {
  const computed = globalThis.getComputedStyle(dialog);
  const parsedOpacity = Number(computed.opacity);
  if (Number.isFinite(parsedOpacity)) startOpacity = parsedOpacity;
  if (computed.transform && computed.transform !== 'none') startTransform = computed.transform;
 }
 cancelActive(dialog);

 if (dialog.dataset) {
  dialog.dataset.closing = '';
  if (hadWaapi) dialog.dataset.motion = 'waapi';
 }
 dialog.inert = true;

 const finish = (resolve, animation) => {
  try {
   if (animation && activeAnimations.get(dialog) === animation) {
    try { animation.cancel(); } catch { /* Already cleaned up. */ }
    activeAnimations.delete(dialog);
   }
   if (dialog.open) dialog.close();
  } finally {
   dialog.inert = previousInert;
   if (dialog.dataset) {
    delete dialog.dataset.closing;
    delete dialog.dataset.motion;
   }
   pendingClosures.delete(dialog);
   resolve();
  }
 };

 const pending = new Promise(resolve => {
  if (!hadWaapi) {
   setTimeout(() => finish(resolve, null), CLOSE_DURATION);
   return;
  }
  const rect = dialog.getBoundingClientRect ? dialog.getBoundingClientRect() : null;
  const offset = computeDialogOffset(rect, dialogOrigins.get(dialog) || null, currentViewport(), false);
  const animation = dialog.animate(
   [
    {opacity: startOpacity, transform: startTransform},
    {opacity: 0, transform: originTransform(offset)}
   ],
   {duration: CLOSE_DURATION, easing: CLOSE_EASING, fill: 'forwards'}
  );
  activeAnimations.set(dialog, animation);
  let settled = false;
  const done = () => {
   if (settled) return;
   settled = true;
   clearTimeout(guard);
   finish(resolve, animation);
  };
  const guard = setTimeout(done, CLOSE_DURATION + 80);
  animation.finished?.then(done, done);
 });
 pendingClosures.set(dialog, pending);
 return pending;
}
