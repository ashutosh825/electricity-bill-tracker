export const COUNTER_DURATION = 820;

const completedCounters = new Set();
let activeScope = 'local';

export function easeOutCubic(t) {
 const clamped = Math.max(0, Math.min(1, t));
 return 1 - Math.pow(1 - clamped, 3);
}

/**
 * Compute intermediate animated number from 0 -> target at progress [0, 1].
 * Preserves sign and snaps cleanly to target at completion.
 */
export function interpolateCounter(target, progress) {
 if (!Number.isFinite(target)) return target;
 if (progress >= 1) return target;
 if (progress <= 0) return 0;
 return target * easeOutCubic(progress);
}

/**
 * Match display decimal precision so animated numbers stay smooth and readable.
 */
export function detectDecimals(value, maxDecimals = 2) {
 if (!Number.isFinite(value)) return 0;
 const str = String(Math.abs(value));
 const dot = str.indexOf('.');
 if (dot === -1) return 0;
 return Math.min(maxDecimals, str.length - dot - 1);
}

/**
 * Scope in-memory counter completion state to the active authenticated account.
 * Changing accounts resets completed counters so a newly signed-in user gets
 * their initial first-visit animation. Reloading the page also clears memory.
 */
export function setCounterScope(scope) {
 const next = scope ? String(scope) : 'local';
 if (next !== activeScope) {
  activeScope = next;
  completedCounters.clear();
 }
}

export function getCounterScope() {
 return activeScope;
}

export function hasCounterAnimated(key) {
 if (!key) return false;
 return completedCounters.has(`${activeScope}:${key}`);
}

export function markCounterAnimated(key) {
 if (!key) return;
 completedCounters.add(`${activeScope}:${key}`);
}

export function resetAnimatedCounters() {
 completedCounters.clear();
}
