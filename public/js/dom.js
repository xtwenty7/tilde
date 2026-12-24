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
  "walk-home": [c(12.9, 4.3, 1.9), p("M12.3 8.6 10.7 14l3.3 2.7.9 4.6M10.7 14l-.9 3.4-3 3.7M12.3 8.6 8.6 10.7l-.7 3M12.3 8.6l2.4 3.3 3 .9")],
  "dead-stare": [p("M4.2 3.6 8 6.2a9.6 9.6 0 0 1 8 0l3.8-2.6v9.6a7.8 7.8 0 0 1-15.6 0z"), c(8.6, 11.8, 2.1), c(15.4, 11.8, 2.1), p("m11.2 14.8.8 1.6.8-1.6")],
  "night-train": [r(5, 3, 14, 14, 3.2), p("M5 10.5h14M12 3v7.5M8.6 13.8h.01M15.4 13.8h.01M8.2 17 6 21M15.8 17l2.2 4")],
  "one-window": [r(4.5, 3.5, 15, 17, 2), p("M12 3.5v17M4.5 11.5h15")],
  "drift": [p("M4 11.5a8 8 0 0 1 16 0c-1.3 1.2-2.7 1.2-4 0-1.3 1.2-2.7 1.2-4 0-1.3 1.2-2.7 1.2-4 0-1.3 1.2-2.7 1.2-4 0zM7.8 15c0 2.2-1.4 2.8-1.4 5M12 15v6M16.2 15c0 2.2 1.4 2.8 1.4 5")],
  "lantern-boat": [p("M11.2 3v11.5H4.8zM14 7.2l4.8 7.3H14zM3.2 17.4h17.6l-2.4 3.4H5.6z")],
  "quicksilver": [p("M12 3c3.7 4.3 6.2 7.4 6.2 10.8a6.2 6.2 0 0 1-12.4 0C5.8 10.4 8.3 7.3 12 3z"), p("M9 14.2a3 3 0 0 0 2.8 2.9")],
  "every-sea": [p("M2.5 7.5c2.4-2 4.3-2 6.3 0s4.3 2 6.4 0 3.9-2 6.3 0M2.5 12.7c2.4-2 4.3-2 6.3 0s4.3 2 6.4 0 3.9-2 6.3 0M2.5 17.9c2.4-2 4.3-2 6.3 0s4.3 2 6.4 0 3.9-2 6.3 0")],
  down: [p("M12 4v10.5M7.5 10.5 12 15l4.5-4.5M5 19.5h14")],
  play: [p("M8 5.5v13l10.5-6.5z")],
  pause: [p("M9 5.5v13M15 5.5v13")],
  expand: [p("M4.5 9V4.5H9M19.5 9V4.5H15M4.5 15v4.5H9M19.5 15v4.5H15")],
  close: [p("m6 6 12 12M18 6 6 18")],
  picture: [r(3.5, 4.5, 17, 15, 3), c(9, 10, 1.6), p("m4.5 17 4.8-4.2 3.2 2.8 3-3.4 4.5 4.6")],
};
export const icon = (name, size) => { const g = s("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true" }); for (const [tag, a] of ICONS[name]) g.append(s(tag, a)); return g; };
/** The same icon as one shape for a canvas. */
export const shape = name => {
  const o = new Path2D(); for (const [tag, a] of ICONS[name]) if (tag === "path") o.addPath(new Path2D(a.d)); else if (tag === "circle") { o.moveTo(a.cx + a.r, a.cy); o.arc(a.cx, a.cy, a.r, 0, 7); } else o.roundRect(a.x, a.y, a.width, a.height, a.rx); return o;
};
