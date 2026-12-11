/**
 * No-op stand-ins for the public site's smooth-scroll control.
 *
 * On nsventures.in the portfolio admin shared a page with Lenis, so opening a
 * VR preview had to park it or the modal scrolled the page underneath. The
 * Studio has no smooth scrolling, so there is nothing to park — but the
 * callers are left in place rather than edited out, so the two copies of
 * VrSitePreview stay diffable if the admin ever moves again.
 */
export function pauseSmoothScroll(): void {}
export function resumeSmoothScroll(): void {}
