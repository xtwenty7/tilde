/**
 * The liquid part of the glass. site.css makes every piece clear, soft and lit along its rim, in any browser.
 * Here the edge bends what's behind it too, like a real drop does. Only Chromium can do that to a page so far, so everyone else keeps the plain glass.
 * And wherever your pointer is on a piece, that's where it's brightest.
 */
import { el } from "./dom.js";

const NS = "http://www.w3.org/2000/svg", s = (tag, a, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };
const PIECES = ".get.two,.bar button,.pane";

/**
 * How far each spot is pushed, as a picture: red is sideways, green is up and down, and mid-grey is not at all.
 * Flat in the middle and curving down over the last `rim` pixels, so light near the edge comes from further in.
 */
export function bend(w, h, round, rim) {
  const px = new Uint8ClampedArray(w * h * 4), r = Math.min(round, w / 2, h / 2);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const dx = x + .5 - w / 2, dy = y + .5 - h / 2, qx = Math.abs(dx) - (w / 2 - r), qy = Math.abs(dy) - (h / 2 - r), ax = Math.max(qx, 0), ay = Math.max(qy, 0), l = Math.hypot(ax, ay);
    const deep = r - l - Math.min(Math.max(qx, qy), 0), t = Math.min(1, Math.max(0, 1 - deep / rim)), k = 1 - Math.sqrt(1 - t * t);
    let nx = 0, ny = 0; if (l > 0) { nx = ax / l; ny = ay / l; } else if (qx > qy) nx = 1; else ny = 1;
    px[i] = 127.5 - 127.5 * k * nx * Math.sign(dx); px[i + 1] = 127.5 - 127.5 * k * ny * Math.sign(dy); px[i + 2] = 128; px[i + 3] = 255;
  }
  return px;
}

const chromium = () => !!navigator.userAgentData?.brands?.some(b => b.brand === "Chromium") && CSS.supports("backdrop-filter", "url(#a) blur(1px)");
const PLAIN = "(prefers-reduced-transparency:reduce),(prefers-contrast:more)";

export function glass() {
  document.addEventListener("pointermove", e => {
    const b = e.target.closest?.(".get,.bar button,.back,.reframe,.remove"); if (!b || e.pointerType !== "mouse") return;
    const r = b.getBoundingClientRect(); b.style.setProperty("--mx", `${Math.round(e.clientX - r.left)}px`); b.style.setProperty("--my", `${Math.round(e.clientY - r.top)}px`);
  }, { passive: true });
  if (!chromium() || matchMedia(PLAIN).matches) return;

  const shelf = s("svg", { width: 0, height: 0, class: "optics", "aria-hidden": "true" }), seen = new WeakMap(); document.body.append(shelf); let n = 0;
  const grind = async e => {
    const w = e.offsetWidth, h = e.offsetHeight, was = seen.get(e); if (!w || !h || was?.w === w && was?.h === h) return;
    const mine = { w, h, id: was?.id ?? `lens-${++n}`, url: was?.url, filter: was?.filter }; seen.set(e, mine);
    const big = e.classList.contains("pane"), round = parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, rim = big ? 26 : h * .42, push = big ? 74 : 34;
    const c = el("canvas", { width: w, height: h }); c.getContext("2d").putImageData(new ImageData(bend(w, h, round, rim), w, h), 0, 0);
    const blob = await new Promise(done => c.toBlob(done)); if (!blob || seen.get(e) !== mine) return; const url = URL.createObjectURL(blob), box = { x: 0, y: 0, width: w, height: h };
    const next = s("filter", { id: mine.id, ...box, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" },
      s("feImage", { href: url, ...box, preserveAspectRatio: "none", result: "bend" }), s("feDisplacementMap", { in: "SourceGraphic", in2: "bend", scale: push, xChannelSelector: "R", yChannelSelector: "G" }),
      /* Chromium's own blur gets thin at the edge of a piece, and what's behind shows through it sharp. So the sheet is blurred in here, and made solid after */
      ...big ? [s("feGaussianBlur", { stdDeviation: 1.6 }), s("feComponentTransfer", {}, s("feFuncA", { type: "linear", slope: 0, intercept: 1 }))] : []);
    mine.filter ? mine.filter.replaceWith(next) : shelf.append(next); if (mine.url) URL.revokeObjectURL(mine.url); mine.filter = next; mine.url = url;
    e.style.backdropFilter = `url(#${mine.id}) ${big ? "saturate(1.2)" : "blur(3px) saturate(1.7) brightness(1.12)"}`;
  };
  const sizes = new ResizeObserver(all => { for (const { target } of all) grind(target); }), find = () => { for (const e of document.querySelectorAll(PIECES)) sizes.observe(e); };
  find(); new MutationObserver(find).observe(document.getElementById("list"), { childList: true, subtree: true });
}
