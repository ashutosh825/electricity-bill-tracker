import React, { useEffect, useRef, useState } from 'react';
import { motionDisabled } from './motion.js';
import { useViewportMotion } from './useViewportMotion.js';
import { COUNTER_DURATION, detectDecimals, interpolateCounter } from './numberMotion.js';

/**
 * Animates a numeric KPI smoothly from 0 to target whenever entering the viewport
 * after fully leaving it. Respects data-motion="off" and prefers-reduced-motion.
 */
export default function AnimatedNumber({
 value,
 format,
 duration = COUNTER_DURATION,
 prefix = '',
 suffix = '',
 className = ''
}) {
 const numeric = value === null || value === undefined || !Number.isFinite(Number(value)) ? null : Number(value);
 const [ref, active] = useViewportMotion(numeric !== null);
 const [display, setDisplay] = useState(numeric);
 const lastAnimatedCycle = useRef(0);
 const rafRef = useRef(0);
 const cycleRef = useRef(0);
 const wasActiveRef = useRef(false);

 useEffect(() => {
  if (active && !wasActiveRef.current) {
   cycleRef.current += 1;
  }
  wasActiveRef.current = active;
 }, [active]);

 useEffect(() => {
  if (numeric === null) {
   setDisplay(null);
   return;
  }
  if (motionDisabled() || !active) {
   if (rafRef.current) cancelAnimationFrame(rafRef.current);
   setDisplay(numeric);
   return;
  }
  // Avoid restarting mid-view during ordinary rerenders unless value actually changed or viewport re-entered
  const animKey = `${cycleRef.current}:${numeric}`;
  if (lastAnimatedCycle.current === animKey) return;
  lastAnimatedCycle.current = animKey;

  if (rafRef.current) cancelAnimationFrame(rafRef.current);
  const start = performance.now();
  const decimals = detectDecimals(numeric);

  function tick(now) {
   if (motionDisabled()) {
    setDisplay(numeric);
    return;
   }
   const elapsed = now - start;
   const progress = Math.min(1, elapsed / duration);
   const raw = interpolateCounter(numeric, progress);
   const rounded = progress >= 1 ? numeric : Number(raw.toFixed(decimals));
   setDisplay(Object.is(rounded, -0) ? 0 : rounded);
   if (progress < 1) {
    rafRef.current = requestAnimationFrame(tick);
   }
  }

  setDisplay(0);
  rafRef.current = requestAnimationFrame(tick);
  return () => {
   if (rafRef.current) cancelAnimationFrame(rafRef.current);
  };
 }, [numeric, active, duration]);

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
