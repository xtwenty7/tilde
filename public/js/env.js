/** What the visitor is using, and whether they're looking. */

/* iPads also call themselves Macs, so check for touch */
const platform = navigator.userAgentData?.platform || navigator.platform || "", touch = navigator.maxTouchPoints > 1;
export const isMac = /mac/i.test(platform) && !touch;
export const device = isMac ? "mac" : /android/i.test(navigator.userAgent) ? "Android device" : /iphone|ipod/i.test(platform) ? "iPhone" : /ipad/i.test(platform) || (/mac/i.test(platform) && touch) ? "iPad" : /win/i.test(platform) ? "Windows PC" : "device";
/** Phones get the tall still, everything else the wide one. */
export const tall = !isMac && Math.min(screen.width, screen.height) < 600;

/**
 * Battery: the page is "awake" only while its tab is showing and its window has focus.
 * A phone or a tablet shows one page at a time, so there it's enough to be showing. Safari on an iPhone says a page has no focus until you've touched it, and sometimes after.
 * Everything that moves asks awake() first and is told when it changes. Saving a video doesn't: it carries on.
 */
const told = new Set(); let was = false;
const handheld = /iPhone|iPad|Android/.test(device);
export const awake = () => document.visibilityState === "visible" && (handheld || document.hasFocus());
export const onAwake = f => { told.add(f); };
const check = () => { const is = awake(); if (is !== was) { was = is; for (const f of told) f(is); } };
was = awake();
for (const e of ["focus", "blur", "pageshow", "pagehide"]) addEventListener(e, () => setTimeout(check));
document.addEventListener("visibilitychange", check);
