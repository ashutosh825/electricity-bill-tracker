import React, { useEffect, useId, useRef, useState } from 'react';
import { motionDisabled } from './motion.js';
import { useViewportMotion } from './useViewportMotion.js';
import {
 COUNTER_DURATION,
 detectDecimals,
 hasCounterAnimated,
 interpolateCounter,
 markCounterAnimated
} from './numberMotion.js';

/**
 * Animates a numeric KPI smoothly from 0 to target ONLY on its first visit
 * within the current page-load / authenticated session lifecycle.
 *
 * Subsequent scrolls, tab switches, annual cycle changes, dialog opens/closes,
 * background syncs, or token refreshes render the latest value directly without
 * restarting the count-up. Respects data-motion="off" and prefers-reduced-motion.
 */
export default function AnimatedNumber({
 value,
 format,
 metricKey,
 duration = COUNTER_DURATION,
 prefix = '',
 suffix = '',
 className = ''
}) {
 const fallbackKey = useId();
 const resolvedKey = metricKey || fallbackKey;
 const numeric = value === null || value === undefined || !Number.isFinite(Number(value)) ? null : Number(value);
 const alreadyDone = hasCounterAnimated(resolvedKey);
 const [ref, active] = useViewportMotion(numeric !== null && !alreadyDone);
 const [display, setDisplay] = useState(numeric);
 const rafRef = useRef(0);
 const animatingRef = useRef(false);
 const targetRef = useRef(numeric);
 targetRef.current = numeric;

 useEffect(() => {
  if (numeric === null) {
   if (rafRef.current) cancelAnimationFrame(rafRef.current);
   animatingRef.current = false;
   setDisplay(null);
   return;
  }

  // Already completed earlier in this page load / session, or animations disabled:
  // display the latest value immediately without starting a counter loop.
  if (motionDisabled() || hasCounterAnimated(resolvedKey)) {
   if (rafRef.current) cancelAnimationFrame(rafRef.current);
   animatingRef.current = false;
   setDisplay(numeric);
   return;
  }

  // If the value updates while an initial animation is in flight, jump cleanly
  // to the new target and mark complete so numbers are never stale or re-looped.
  if (animatingRef.current) {
   if (rafRef.current) cancelAnimationFrame(rafRef.current);
   animatingRef.current = false;
   markCounterAnimated(resolvedKey);
   setDisplay(numeric);
   return;
  }

  if (!active) {
   setDisplay(numeric);
   return;
  }

  animatingRef.current = true;
  const start = performance.now();
  const target = numeric;
  const decimals = detectDecimals(target);

  function tick(now) {
   if (motionDisabled()) {
    animatingRef.current = false;
    markCounterAnimated(resolvedKey);
    setDisplay(targetRef.current);
    return;
   }
   const elapsed = now - start;
   const progress = Math.min(1, elapsed / duration);
   const raw = interpolateCounter(target, progress);
   if (progress >= 1) {
    animatingRef.current = false;
    markCounterAnimated(resolvedKey);
    setDisplay(targetRef.current);
    return;
   }
   const rounded = Number(raw.toFixed(decimals));
   setDisplay(Object.is(rounded, -0) ? 0 : rounded);
   rafRef.current = requestAnimationFrame(tick);
  }

  setDisplay(0);
  rafRef.current = requestAnimationFrame(tick);

  return () => {
   if (rafRef.current) cancelAnimationFrame(rafRef.current);
   animatingRef.current = false;
  };
 }, [numeric, active, duration, resolvedKey]);

 if (numeric === null) {
  return <span ref={ref} className={className}>—</span>;
 }

 const shown = display === null ? numeric : display;
 const text = format ? format(shown) : shown.toLocaleString('en-IN', { maximumFractionDigits: 2 });

 return (
  <span ref={ref} className={('animated-number ' + className).trim()}>
   {prefix}{text}{suffix}
  </span>
 );
}
