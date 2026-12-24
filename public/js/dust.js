/**
 * The dust behind an open card. Ones and zeros pour out of the icon and settle into a small galaxy around it,
 * leaving a quiet patch where the words are. There's one canvas, moved to whichever card is open,
 * and nothing is drawn unless a card is open and the page is moving.
 */
import { el } from "./dom.js";

const COUNT = 1900, FRAME = 1000 / 30, TILT = -.2, FLAT = .5, ARMS = 2, WIND = 1.75, OUT = 1100, BACK = 260;
const INK = ["150,162,188", "205,214,232", "255,255,255", "236,170,118"];          // far, near, bright, and a few warm ones
const cv = el("canvas", { className: "dust", "aria-hidden": "true" }), c = cv.getContext("2d"), haze = el("canvas"), quiet = { step: 6, w: 0, h: 0, a: new Float32Array(0) };
const ease = v => 1 - (1 - v) ** 4, gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
let card, motes, stamps, dpr = 1, W = 0, H = 0, X = 0, Y = 0, reach = 0, beside = true, grown = 0, wanted = 0, clock = 0, last = 0, going = 0, moving = () => false;

/* every glyph is drawn once, glow included, then stamped */
const cut = () => {
  stamps = INK.map((ink, tint) => [7, 9, 11, 14].map(size => ["0", "1"].map(ch => {
    const pad = tint > 1 ? 10 : 3, s = el("canvas", { width: Math.ceil((size + 2 * pad) * dpr), height: Math.ceil((size + 2 * pad) * dpr) }), g = s.getContext("2d");
    g.scale(dpr, dpr); g.font = `500 ${size}px "JetBrains Mono",ui-monospace,monospace`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = `rgb(${ink})`; if (tint > 1) { g.shadowColor = `rgb(${ink})`; g.shadowBlur = 8 * dpr; g.fillText(ch, size / 2 + pad, size / 2 + pad); }
    g.fillText(ch, size / 2 + pad, size / 2 + pad); return s;
  })));
};
const at = (r, turn) => { const x = Math.cos(turn) * r, y = Math.sin(turn) * r * FLAT; return [X + x * Math.cos(TILT) - y * Math.sin(TILT), Y + x * Math.sin(TILT) + y * Math.cos(TILT)]; };

/* where the dust may shine: not over the words, and fading out before the edge of the canvas */
const hush = () => {
  const box = cv.getBoundingClientRect(), rects = [...card.children].filter(e => e !== cv && e.offsetHeight).flatMap(e => e.className === "saves" ? [...e.children] : [e]).map(e => { const r = e.getBoundingClientRect(); return [r.left - box.left, r.top - box.top, r.right - box.left, r.bottom - box.top]; });
  quiet.w = Math.ceil(W / quiet.step) + 1; quiet.h = Math.ceil(H / quiet.step) + 1; quiet.a = new Float32Array(quiet.w * quiet.h); const soft = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
  for (let j = 0; j < quiet.h; j++) for (let i = 0; i < quiet.w; i++) {
    const x = i * quiet.step, y = j * quiet.step; let a = soft(Math.min(x, W - x) / 70) * soft(Math.min(y, H - y) / 46);
    for (const [l, t, r, b] of rects) { const d = Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b)); a *= .06 + .94 * soft(d / 26); }
    quiet.a[j * quiet.w + i] = a;
  }
};
const lit = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : quiet.a[(y / quiet.step | 0) * quiet.w + (x / quiet.step | 0)];

/* the glow under the digits: the same two arms, painted once as soft light */
const glow = () => {
  haze.width = Math.ceil(W / 2); haze.height = Math.ceil(H / 2); const g = haze.getContext("2d"); g.scale(.5, .5); g.globalCompositeOperation = "lighter";
  const puff = (x, y, r, ink, a) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${ink},${a})`); f.addColorStop(.45, `rgba(${ink},${a * .38})`); f.addColorStop(1, `rgba(${ink},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  if (beside) { puff(X, Y, 180, INK[0], .13); puff(X, Y, 96, INK[3], .06); }                 // on a phone the words sit in the middle, so it stays dark there
  for (let arm = 0; arm < ARMS; arm++) for (let r = 46; r < reach * 1.5; r *= 1.09) { const [x, y] = at(r, arm * Math.PI + WIND * Math.log(r / 40)); puff(x, y, 34 + r * .26, INK[0], beside ? .06 : .02); if (beside && r > 80 && r < 230) puff(x, y, 46, INK[3], .022); }
  g.globalCompositeOperation = "destination-in";
  for (const f of [g.createLinearGradient(0, 0, W, 0), g.createLinearGradient(0, 0, 0, H)]) { f.addColorStop(0, "#0000"); f.addColorStop(.2, "#000"); f.addColorStop(.8, "#000"); f.addColorStop(1, "#0000"); g.fillStyle = f; g.fillRect(0, 0, W, H); }
};

const scatter = () => {
  motes = Array.from({ length: COUNT }, (_, i) => {
    const arm = i % ARMS, loose = Math.random() < .3, r = 46 - Math.log(1 - Math.random() * .97) * reach * .5, near = Math.random() ** 2.4, dot = Math.random() < .42, roll = Math.random();
    return { r, turn: arm * Math.PI + WIND * Math.log(r / 40) + gauss() * (loose ? 1.5 : .36), spin: .055 * Math.sqrt(90 / r), size: Math.min(3, near * 4.2 | 0), tint: roll < .035 ? 3 : roll < .09 ? 2 : near > .3 ? 1 : 0, shine: (.2 + .56 * near) * Math.min(1, .55 + (r - 46) / 90) + (roll < .09 ? .25 : 0), dot: dot ? .7 + Math.random() * .8 : 0, phase: Math.random() * 60, flip: .15 + Math.random() * .7, late: Math.random() * .22 };
  });
};

const draw = () => {
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.globalCompositeOperation = "lighter"; const p = Math.min(1, grown);
  c.globalAlpha = Math.min(1, ease(p) * 1.05); c.drawImage(haze, 0, 0, W, H);
  for (const m of motes) {
    const q = ease(Math.min(1, Math.max(0, (p - m.late) / (1 - m.late)))); if (q <= .01) continue;
    const [x, y] = at(m.r * (.12 + .88 * q), m.turn + clock * m.spin - (1 - q) * 1.9), a = lit(x, y) * m.shine * (.72 + .28 * Math.sin(clock * 1.3 + m.phase)) * Math.min(1, q * 2); if (a < .012) continue; c.globalAlpha = Math.min(1, a);
    if (m.dot) { c.fillStyle = `rgb(${INK[m.tint]})`; c.fillRect(x, y, m.dot, m.dot); continue; }
    const s = stamps[m.tint][m.size][(m.phase + clock * m.flip | 0) & 1]; c.drawImage(s, x - s.width / dpr / 2, y - s.height / dpr / 2, s.width / dpr, s.height / dpr);
  }
  c.globalAlpha = 1;
};

const lay = () => {
  const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; if (!W) return false; if (!stamps || d !== dpr) { dpr = d; cut(); } cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const box = cv.getBoundingClientRect(), icon = card.previousElementSibling.getBoundingClientRect(); beside = getComputedStyle(card).position === "absolute";
  X = beside ? icon.left + icon.width / 2 - box.left : W / 2; Y = beside ? icon.top + icon.height / 2 - box.top : H / 2; reach = beside ? card.offsetWidth : W * .7; hush(); glow(); return true;
};
const step = now => {
  going = 0; if (!card) return; const dt = Math.min(250, now - last); if (dt < FRAME - 2) return void (going = requestAnimationFrame(step)); last = now;
  if (!moving()) { grown = wanted; draw(); return; }
  clock += dt / 1000; grown = wanted ? Math.min(1, grown + dt / OUT) : Math.max(0, grown - dt / BACK); draw(); if (wanted || grown > 0) going = requestAnimationFrame(step);
};

export const dust = {
  init(f) { moving = f; document.fonts?.load('500 12px "JetBrains Mono"').then(() => { if (stamps) cut(); }).catch(() => {}); },
  /** Open around this card, or fold away with nothing. */
  open(next) {
    if (!next) { wanted = 0; return dust.tick(); }
    if (next !== card) { card = next; card.prepend(cv); grown = 0; } wanted = 1; if (lay()) { scatter(); dust.tick(); }
  },
  fit() { if (card && wanted && motes && lay()) draw(); },
  tick() { if (card && !going && (wanted || grown)) { last = performance.now() - FRAME; going = requestAnimationFrame(step); } },
};
