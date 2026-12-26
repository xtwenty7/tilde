/**
 * The only way this site puts anything on the page. The browser is never handed a string to read as HTML:
 * text goes in as text, so a file name or typed words can never become markup. The site's headers enforce this too (Trusted Types).
 */
export const $ = id => document.getElementById(id);

const PROPS = new Set(["className", "type", "hidden", "href", "download", "src", "alt", "htmlFor", "onclick", "disabled", "width", "height", "loading"]);
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null) continue;
    if (k === "data") Object.assign(e.dataset, v);
    else if (PROPS.has(k)) e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
  return e;
}
/** Swap an element's contents for new text or elements. */
export const fill = (e, ...kids) => e.replaceChildren(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));

const NS = "http://www.w3.org/2000/svg", s = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
const p = d => ["path", { d }], c = (cx, cy, r) => ["circle", { cx, cy, r }], r = (x, y, width, height, rx) => ["rect", { x, y, width, height, rx }];
const ICONS = {
  "tree-run": [p("M12 2.8 7.6 8.8h2.1l-4 5.2h2.7l-4 5.4h15.2l-4-5.4h2.7l-4-5.2h2.1zM12 19.4v2.2")],
  "slow-ride": [p("M7.4 20.6C5.2 17.6 4 14.6 4 11.5 4 6.7 7.3 3.3 12 3.3s8 3.4 8 8.2c0 3.1-1.2 6.1-3.4 9.1h-3c1.9-3 2.9-5.9 2.9-8.7 0-3.1-1.7-5.2-4.5-5.2s-4.5 2.1-4.5 5.2c0 2.8 1 5.7 2.9 8.7z")],
  "deep-pulse": [p("M4 11.5a8 8 0 0 1 16 0c-1.3 1.2-2.7 1.2-4 0-1.3 1.2-2.7 1.2-4 0-1.3 1.2-2.7 1.2-4 0-1.3 1.2-2.7 1.2-4 0zM7.8 15c0 2.2-1.4 2.8-1.4 5M12 15v6M16.2 15c0 2.2 1.4 2.8 1.4 5")],
  "fully-charged": [r(2.4, 7.2, 16.6, 9.6, 2.6), p("M21.8 10.4v3.2M6.2 10.4v3.2M9.2 10.4v3.2M12.2 10.4v3.2M15.2 10.4v3.2")],
  "rich-soil": [p("M6.6 20V9.4a5.4 5.4 0 0 1 10.8 0V20M3.6 20.2h16.8M14.1 10c-.4-.8-1.1-1.1-2.1-1.1-1.2 0-2.1.6-2.1 1.5 0 2.1 4.3 1.1 4.3 3.3 0 1-.9 1.6-2.2 1.6-1.1 0-1.9-.4-2.3-1.2M12 7.7v8.8")],
  "look-closer": [p("M2.2 12S5.8 5.6 12 5.6 21.8 12 21.8 12 18.2 18.4 12 18.4 2.2 12 2.2 12z"), c(12, 12, 3.2)],
  "last-light": [c(12, 12, 2.5), p("M7.9 14.2C6.8 13.2 6.2 11.5 6.6 9.7C6.9 8 8.3 6.2 10.4 5.4C12.5 4.6 15.3 4.7 17.6 6C19.8 7.4 21.5 9.9 21.7 12.8M16.1 9.8C17.2 10.8 17.8 12.5 17.4 14.3C17.1 16 15.7 17.8 13.6 18.6C11.5 19.4 8.7 19.3 6.4 18C4.2 16.6 2.5 14.1 2.3 11.2")],
  "no-stops": [r(5, 3, 14, 14, 3.2), p("M5 10.5h14M12 3v7.5M8.6 13.8h.01M15.4 13.8h.01M8.2 17 6 21M15.8 17l2.2 4")],
  down: [p("M12 4v10.5M7.5 10.5 12 15l4.5-4.5M5 19.5h14")],
  play: [p("M8 5.5v13l10.5-6.5z")],
  pause: [p("M9 5.5v13M15 5.5v13")],
  power: [p("M12 3.8v7.4M7.4 6.6a7.6 7.6 0 1 0 9.2 0")],
  lock: [p("M6.6 11h10.8a1.4 1.4 0 0 1 1.4 1.4v5.8a1.4 1.4 0 0 1-1.4 1.4H6.6a1.4 1.4 0 0 1-1.4-1.4v-5.8A1.4 1.4 0 0 1 6.6 11z"), p("M8.2 11V8a3.8 3.8 0 0 1 7.6 0v3")],
  eject: [p("M12 5.2 5.6 13.4h12.8z"), p("M5.6 18.2h12.8")],
  expand: [p("M4.5 9V4.5H9M19.5 9V4.5H15M4.5 15v4.5H9M19.5 15v4.5H15")],
  close: [p("m6 6 12 12M18 6 6 18")],
  picture: [r(3.5, 4.5, 17, 15, 3), c(9, 10, 1.6), p("m4.5 17 4.8-4.2 3.2 2.8 3-3.4 4.5 4.6")],
};
export const icon = (name, size) => { const g = s("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true" }); for (const [tag, a] of ICONS[name]) g.append(s(tag, a)); return g; };
/** The same icon as one shape for a canvas. */
export const shape = name => {
  const o = new Path2D(); for (const [tag, a] of ICONS[name]) if (tag === "path") o.addPath(new Path2D(a.d)); else if (tag === "circle") { o.moveTo(a.cx + a.r, a.cy); o.arc(a.cx, a.cy, a.r, 0, 7); } else o.roundRect(a.x, a.y, a.width, a.height, a.rx); return o;
};
