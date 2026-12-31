export const COUNTER_DURATION = 820;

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
