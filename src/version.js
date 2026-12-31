// Single runtime source for the displayed application version.
// Injected from package.json at build time by vite.config.js so the initial
// bundle does not pull in the full historical release registry.
/* global __APP_VERSION__ */
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : null;

export function formatAppVersion(version = APP_VERSION) {
 if (!version || typeof version !== 'string') return '';
 const clean = version.trim().replace(/^v+/i, '');
 return clean ? `v${clean}` : '';
}
