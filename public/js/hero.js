/**
 * Runs the ring on the front page. The tiles are drawn by ring.js, and a real button rides on top of each one,
 * so pointing, tapping and the keyboard all work the way they do anywhere else.
 */
import { $ } from "./dom.js";
import { Ring, pose, N } from "./ring.js";

const FRAME = 1000 / 30, LAP = 46, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), soft = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };

export function Hero({ names, items, moving, failed }) {
  const canvas = $("orbit"), stage = $("stage"), menu = $("picks"), copy = menu.querySelector(".copy"), pulls = new Array(N).fill(0);
  let ring, W = 0, H = 0, turn = .35, speed = 1, clock = 0, last = 0, going = 0, open = -1, show = 1, goal, hidden = true, mouse, at = [.5, .4], lean = [.5, .4], swing = 0, lamp = [0, 0], still, dead = false, fine = 1, slow = 0;
  const phone = () => innerWidth <= 640, busy = () => pulls.some((p, i) => p !== +(i === open)) || show !== +(open < 0) || goal !== undefined;

  /* the picture gets the room above the words. Measure the ring at every angle, then fit fingertip to lowest tile into that room */
  let fitted; const room = () => {
    const A = phone() ? 1 : clamp(copy.offsetTop / H, .3, 1), a = W / H, key = `${W} ${H} ${A}`; if (fitted?.key === key) return fitted; const radius = clamp(.90 * a / A, 1.42, 1.85); let low = -1, side = 0;
    for (let k = 0; k < 12; k++) for (const t of pose({ aspect: a, turn: k * Math.PI / 48, radius }).tiles) { low = Math.min(low, 1 - 2 * t.y - t.h); side = Math.max(side, Math.abs(2 * t.x - 1) + t.w); }
    const TIP = .84, gap = phone() ? .02 : .055, zoom = Math.min(2 * A * (1 - gap * 1.7) / (TIP - low), .97 / side); return fitted = { key, radius, zoom, shift: [0, 1 - A - (TIP + low) / 2 * zoom + A * gap * .7], fall: phone() ? [.16, 0] : [1 - A * .72, 1 - A * .97] };
  };
  const at_ = (p, extra) => { const r = room(); return pose({ aspect: W / H, turn, sway: .07 * Math.sin(swing * .3) + (lean[0] - .5) * .22, nod: .03 * Math.sin(swing * .23) + (lean[1] - .5) * .08, zoom: r.zoom, radius: r.radius, shift: r.shift, pulls: p, ...extra }); };

  const seat = p => {
    if (phone()) { if (still !== "phone") for (const li of items) { li.removeAttribute("style"); li.classList.remove("flip", "up"); } still = "phone"; return; } still = "";
    const done = open >= 0 ? at_(pulls.map((_, i) => +(i === open))).tiles[open] : undefined;
    p.tiles.forEach((t, i) => {
      const o = i === open ? done : t, w = Math.max(38, o.w * W), h = Math.max(38, o.h * H), s = items[i].style;
      s.setProperty("width", `${w.toFixed(1)}px`); s.setProperty("height", `${h.toFixed(1)}px`); s.setProperty("--tile", `${Math.max(w, h).toFixed(1)}px`); s.setProperty("transform", `translate(${(o.x * W - w / 2).toFixed(2)}px,${(o.y * H - h / 2).toFixed(2)}px)`); s.setProperty("z-index", i === open ? 60 : Math.round(40 - t.far * 3));
    });
  };
  const paint = () => {
    const p = at_(pulls.map(soft)), r = room(); ring.draw(p, { time: clock, lamp, show: soft(show), stars: .8, fall: r.fall }); seat(p); return p;
  };
  const step = now => {
    going = 0; if (hidden || dead || !W) return; const dt = now - last; if (dt < FRAME - 2) return void (going = requestAnimationFrame(step)); last = now; const s = Math.min(.1, dt / 1000), live = moving();
    if (!live) { pulls.forEach((_, i) => { pulls[i] = +(i === open); }); show = +(open < 0); if (goal !== undefined) { turn = goal; goal = undefined; } paint(); return; }
    /* a computer that can't keep up gets a softer picture, not a slower one */
    if (dt > 85) { if (++slow > 9 && fine > .45) { fine *= .7; slow = 0; this.fit(); } } else slow = Math.max(0, slow - 1);
    clock += s; pulls.forEach((v, i) => { pulls[i] = i === open ? Math.min(1, v + s / .30) : Math.max(0, v - s / .24); }); show = open < 0 ? Math.min(1, show + s / .5) : Math.max(0, show - s / .32);
    /* the closer the pointer is to a tile, the slower the ring. It has stopped before you get there */
    let near = 1e9; if (mouse) for (const li of items) { const r = li.getBoundingClientRect(); near = Math.min(near, Math.hypot(Math.max(r.left - mouse[0], 0, mouse[0] - r.right), Math.max(r.top - mouse[1], 0, mouse[1] - r.bottom))); }
    const wish = open >= 0 || goal !== undefined || menu.querySelector(".pick:focus-visible") ? 0 : soft((near - 14) / 130); speed += (wish - speed) * (1 - Math.exp(-s * (wish < speed ? 14 : 2.2)));
    if (speed < .004 && wish === 0) speed = 0; if (goal !== undefined) { const d = goal - turn; if (Math.abs(d) < .002) { turn = goal; goal = undefined; } else turn += d * (1 - Math.exp(-s * 7)); } else turn += s * speed * 2 * Math.PI / LAP;
    /* the hand sways and leans towards the pointer, but only while the ring turns. An open card never moves under your hand */
    swing += s * speed; const e = (1 - Math.exp(-s * 2.5)) * speed; lean = lean.map((v, i) => v + (at[i] - v) * e);
    const k = 1 - Math.exp(-s * 3); lamp = [lamp[0] + ((at[0] - .5) * .9 - lamp[0]) * k, lamp[1] + ((.4 - at[1]) * .5 - lamp[1]) * k];
    paint(); going = requestAnimationFrame(step);
  };
  const tick = () => { if (ring && !dead && !hidden && !going) { last = performance.now() - FRAME; going = requestAnimationFrame(step); } };
  /* turn the ring so this tile is at the front, a little to one side so its card has room */
  const bring = (i, now) => { const want = at_(pulls).front - i / N * 2 * Math.PI - .42; goal = want + 2 * Math.PI * Math.round((turn - want) / (2 * Math.PI)); if (now) { turn = goal; goal = undefined; } };

  this.fit = () => {
    if (!ring || hidden || dead) return; const box = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1) * fine, small = box.width < 700; if (!box.width) return; W = box.width; H = box.height;
    ring.size(Math.round(W * d), Math.round(H * d), Math.max(3, (small ? 5 : 5.5) * d), Math.max(5, (small ? 7.5 : 8) * d)); still = undefined; tick(); if (!moving()) paint();
  };
  /** Which tile is open: its number, or -1. */
  this.open = (i, { bring: b = false } = {}) => {
    if (!ring) { open = i; return; } open = i; if (i >= 0) { if (b) bring(i, pulls.every(p => !p) && clock < .2); const t = at_(pulls.map((_, k) => +(k === i)), b && goal !== undefined ? { turn: goal } : {}).tiles[i]; items[i].classList.toggle("flip", t.x > .5); items[i].classList.toggle("up", t.y > .46); }
    if (W) seat(at_(pulls.map(soft))); tick();
  };
  this.hide = v => { hidden = v; if (!v) this.fit(); };
  this.tick = tick; this.busy = busy;
  stage.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; mouse = [e.clientX, e.clientY]; const r = canvas.getBoundingClientRect(); if (r.width) at = [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; });
  stage.addEventListener("pointerleave", () => { mouse = undefined; at = [.5, .4]; });
  items.forEach((li, i) => li.firstChild.addEventListener("focus", e => { if (e.target.matches(":focus-visible") && open < 0 && !phone()) { bring(i); tick(); } }));

  this.start = async () => {
    try {
      const r = await fetch("models/hand.bin"); if (!r.ok) throw new Error("model"); const model = await r.arrayBuffer(); await document.fonts?.load('500 12px "JetBrains Mono"').catch(() => {});
      ring = new Ring(canvas, model, names); canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); dead = true; failed(); }); if (open >= 0) this.open(open, { bring: true }); this.fit(); stage.classList.add("lit"); return true;
    } catch (e) { console.warn(e); dead = true; failed(); return false; }
  };
}
