/**
 * Runs the scene on the front page: the hand, the sun and the ring of cubes. They're drawn by ring.js, and a real button rides on top of each cube,
 * so pointing, tapping and the keyboard all work the way they do anywhere else.
 * It also snaps the fingers: the digits fly out, land as the black sun on the next screen, and that's where your picture goes.
 */
import { $ } from "./dom.js";
import { Ring, pose, N, GROUND, RISE } from "./ring.js";
import { hold, lines, snapping } from "./fingers.js";

const FRAME = 1000 / 30, LAP = 46, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), soft = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };

export function Hero({ names, items, moving, failed }) {
  const canvas = $("orbit"), stage = $("stage"), menu = $("picks"), copy = menu.querySelector(".copy"), pulls = new Array(N).fill(0);
  let ring, W = 0, H = 0, turn = .35, speed = 1, clock = 0, last = 0, going = 0, open = -1, show = 1, goal, hidden = true, mouse, at = [.5, .4], lean = [.5, .4], swing = 0, lamp = [0, 0], still, dead = false, born = 0, fine = 1, slow = 0, press = 0, cell = [7, 10], over = false, eager = false, fly;
  const phone = () => innerWidth <= 640, busy = () => pulls.some((p, i) => p !== +(i === open)) || show !== +(open < 0) || goal !== undefined;

  /* everything has to fit between the bar at the top and the words at the bottom. Measure the ring at every angle, spread it as wide as the window allows,
     then make fingertip to lowest cube as tall as that room */
  const SPAN = 9.2 * Math.tan(.155), up_ = y => (y - GROUND - RISE) / SPAN, TIP = up_(1.61), MIDDLE = up_(.52); let fitted; const room = () => {
    if (fly) return fly.room;
    const small = phone(), a = W / H, words = small ? H * .90 : copy.offsetTop, key = `${W} ${H} ${words}`; if (fitted?.key === key) return fitted; const top = small ? .165 : Math.min(.10, 84 / H), upper = 1 - 2 * top, lower = 1 - 2 * clamp((words - 22) / H, .62, .96); let radius = 3, zoom, low, high;
    for (let n = 0; n < 4; n++) {
      low = 0; high = -9; for (let k = 0; k < 6; k++) for (const t of pose({ aspect: a, turn: k * Math.PI / 24, radius, zoom: 1 }).tiles) { low = Math.min(low, 1 - 2 * t.y - t.h); high = Math.max(high, 1 - 2 * t.y + t.h); }
      zoom = (upper - lower) / (TIP - low); radius = clamp((small ? 1.02 : .86) * a * SPAN / zoom - .24, 1.4, 3.5);
    }
    zoom = Math.min(zoom, 1.06 * a * SPAN / (radius + .24)); const lift = (upper + lower) / 2 - (TIP + low) / 2 * zoom; return fitted = { key, radius, zoom, ceiling: (1 - high * zoom - lift) / 2 * H, shift: [0, lift], fall: small ? [.10, 0] : [-1, -2] };
  };
  /* the sun stands behind the fingers. It comes up once, when the page opens */
  const sun = (r, scale = 1) => { const up = soft(born / 1.9), R = Math.min(r.zoom * .5, .43 * W / H) * scale; return [.5 + r.shift[0] / 2, .5 + (r.shift[1] + r.zoom * MIDDLE) / 2 - (1 - up) ** 2 * R * 1.5, R, .12 + .88 * up]; };
  const at_ = (p, extra) => { const r = room(); return pose({ aspect: W / H, turn, drift: swing, sway: .045 * Math.sin(swing * .3) + (lean[0] - .5) * .16, nod: .02 * Math.sin(swing * .23) + (lean[1] - .5) * .05, zoom: r.zoom, radius: r.radius, shift: r.shift, pulls: p, ...extra }); };

  const seat = p => {
    if (phone()) { if (still !== "phone") for (const li of items) li.firstChild.removeAttribute("style"); still = "phone"; return; } still = "";
    const done = open >= 0 ? at_(pulls.map((_, i) => +(i === open))).tiles[open] : undefined;
    p.tiles.forEach((t, i) => {
      const o = i === open ? done : t, w = Math.max(38, o.w * W), h = Math.max(38, o.h * H), s = items[i].firstChild.style;
      s.setProperty("width", `${w.toFixed(1)}px`); s.setProperty("height", `${h.toFixed(1)}px`); s.setProperty("transform", `translate(${(o.x * W - w / 2).toFixed(2)}px,${(o.y * H - h / 2).toFixed(2)}px)`); s.setProperty("z-index", i === open ? 60 : Math.round(40 - t.far * 3));
    });
  };
  /* with a wallpaper open, the cubes step back into the dark and the open one stays lit. On a phone they go altogether, because the same eight are right underneath */
  const paint = () => {
    const p = at_(pulls.map(soft)), r = room(), back = 1 - show; for (const t of p.tiles) { if (phone()) t.fade = 1 - back; else if (t.i !== open) t.dark = back * .5; } ring.draw(p, { time: clock, lamp, show, fall: r.fall, sun: sun(r), hand: { press, life: clock * .7 } }); seat(p); return p;
  };
  /* is this spot of the window on the hand? Held still, it's a statue, and there's nothing to press */
  const on = (x, y) => {
    if (!ring || dead || hidden || fly || open >= 0 || !W || !moving()) return false; const p = at_(pulls), box = canvas.getBoundingClientRect(), px = x - box.left, py = y - box.top; if (px < 0 || py < 0 || px > W || py > H) return false;
    return lines(hold({ press })).some(([a, b, thick]) => { const [ax, ay] = p.onScreen(a), [bx, by] = p.onScreen(b), u = (bx - ax) * W, v = (by - ay) * H, qx = px - ax * W, qy = py - ay * H, t = clamp((qx * u + qy * v) / (u * u + v * v || 1), 0, 1); return Math.hypot(qx - u * t, qy - v * t) < thick * p.unit * H; });
  };
  /* the snap, frame by frame. It goes by the clock, so a slow computer drops frames and still arrives on time */
  const soar = dt => {
    fly.t += dt / 1000; const s = snapping(fly.t), gone = fly.t - .20; if (gone >= 0 && !fly.into) arrive(); if (gone > 1.12) return finish(); clock += dt / 1000;
    const out = clamp((gone - .06) / .56, 0, 1), away = 1 - (1 - out) ** 3, p = at_(pulls, { radius: fly.room.radius * (1 + .55 * away), turn: turn + .5 * away }); for (const t of p.tiles) t.heat = s.flash;
    ring.draw(p, { time: clock, lamp, show: 1 - clamp((gone - .22) / .52, 0, 1), zap: gone >= 0 ? gone * 2.1 : undefined, sparks: gone, fall: fly.room.fall, sun: sun(fly.room), tiles: (1 - out) ** 2, hand: { press: Math.max(press, s.press), snap: s.snap, life: clock * .7 }, flash: s.flash * .9, burst: fly.into && { on: 1 - soft((gone - .76) / .34), trail: 1 - soft((gone - .55) / .5), wave: 1 - (1 - s.wave) ** 2.2, into: fly.into, corner: fly.corner } });
  };
  /* the fingers have let go. Open the next screen underneath, see where its window is, and stretch the canvas over everything without moving the hand */
  const arrive = () => {
    const from = canvas.getBoundingClientRect(), k = canvas.width / from.width, { zoom, shift, fall, radius } = fly.room; fly.into = [0, 0, 1, 1]; canvas.classList.add("fly"); fly.land(); if (!fly) return;
    const ring_ = $("eclipse").getBoundingClientRect(), to = ring_.width ? ring_ : canvas.parentNode.getBoundingClientRect(), w = document.documentElement.clientWidth, h = innerHeight, below = h - from.bottom; canvas.style.setProperty("width", w + "px"); canvas.style.setProperty("height", h + "px"); ring.size(Math.round(w * k), Math.round(h * k), ...cell);
    fly.room = { radius, zoom: zoom * from.height / h, shift: [(shift[0] * from.width + 2 * (from.left + from.width / 2) - w) / w, (shift[1] * from.height + h - 2 * (from.top + from.height / 2)) / h], fall: fall.map(v => (v * from.height + below) / h) }; W = w; H = h;
    fly.into = [(to.left + to.width / 2) * k, (to.top + to.height / 2) * k, to.width / 2 * k - 2, to.height / 2 * k - 2]; fly.corner = ring_.width ? to.width / 2 * k : 0;
  };
  const finish = () => { if (!fly) return; const { away } = fly; fly = undefined; press = 0; show = 1; canvas.classList.remove("fly"); canvas.removeAttribute("style"); stage.classList.remove("snapping"); hidden = away; if (!away) this.fit(); };
  const step = now => {
    going = 0; if (hidden || dead || !W) return; const dt = now - last; if (dt < FRAME - 2) return void (going = requestAnimationFrame(step)); last = now; const s = Math.min(.1, dt / 1000), live = moving();
    if (fly) { soar(dt); if (fly) going = requestAnimationFrame(step); return; }        // a snap that has begun always lands, even if you hold everything still half-way
    if (!live) { born = 1.9; pulls.forEach((_, i) => { pulls[i] = +(i === open); }); show = +(open < 0); if (goal !== undefined) { turn = goal; goal = undefined; } press = 0; over = false; stage.classList.remove("ready"); paint(); return; }
    /* a computer that can't keep up gets a softer picture, not a slower one */
    if (dt > 55) { if (++slow > 12 && fine > .45) { fine *= .7; slow = 0; this.fit(); } } else slow = Math.max(0, slow - 1);
    clock += s; born = Math.min(1.9, born + s); pulls.forEach((v, i) => { pulls[i] = i === open ? Math.min(1, v + s / .30) : Math.max(0, v - s / .24); }); show = open < 0 ? Math.min(1, show + s / .7) : Math.max(0, show - s / .55);
    /* the closer the pointer is to a tile, the slower the ring. It has stopped before you get there */
    let near = 1e9; if (mouse) for (const li of items) { const r = li.firstChild.getBoundingClientRect(); near = Math.min(near, Math.hypot(Math.max(r.left - mouse[0], 0, mouse[0] - r.right), Math.max(r.top - mouse[1], 0, mouse[1] - r.bottom))); }
    over = !!mouse && near > 4 && on(...mouse); stage.classList.toggle("ready", over);
    /* over the hand, or its button, the fingers tighten and the ring holds its breath. Now and then they tighten by themselves */
    const idle = open < 0 ? .45 * soft(1 - Math.abs(clock % 9 - 7) / .7) : 0; press += ((over || eager ? .85 : idle) - press) * (1 - Math.exp(-s * 9));
    const wish = over || open >= 0 || goal !== undefined || menu.querySelector(".pick:focus-visible") ? 0 : soft((near - 14) / 130); speed += (wish - speed) * (1 - Math.exp(-s * (wish < speed ? 14 : 2.2)));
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
    if (!ring || hidden || dead || fly) return; const box = canvas.getBoundingClientRect(), small = box.width < 700, d = Math.min(small ? 3 : 2, devicePixelRatio || 1) * fine; if (!box.width) return; W = box.width; H = box.height;
    cell = [Math.max(3, (small ? 3.8 : 4.6) * d), Math.max(5, (small ? 5.7 : 6.9) * d)]; ring.size(Math.round(W * d), Math.round(H * d), ...cell); still = undefined; tick(); if (!moving()) paint();
  };
  /** Which tile is open: its number, or -1. */
  this.open = (i, { bring: b = false } = {}) => {
    if (!ring) { open = i; return; } open = i; if (i >= 0) { if (b) bring(i, pulls.every(p => !p) && clock < .2); }
    if (W) seat(at_(pulls.map(soft))); tick();
  };
  this.hide = v => { if (fly) { fly.away = v; if (v) return; finish(); } hidden = v; if (!v) this.fit(); };
  /** Snap the fingers, then call land(), which should open the next screen. False if there's nothing to snap, so the caller can just go. */
  this.snap = land => { if (fly) return true; if (!ring || dead || hidden || open >= 0 || !W || !moving()) return false; fly = { t: 0, land, room: room(), away: false }; stage.classList.remove("ready"); stage.classList.add("snapping"); tick(); return true; };
  this.on = on;
  /** How far down the window the highest cube ever gets, in pixels. An open wallpaper stops there, so nothing crosses it. Undefined on a phone, where the cubes are gone by then. */
  this.ceiling = () => { if (dead || phone()) return; if (!ring) { const box = canvas.getBoundingClientRect(); W = box.width; H = box.height; } if (W) return room().ceiling; };
  for (const [type, v] of [["pointerenter", true], ["pointerleave", false], ["focus", true], ["blur", false]]) $("own").addEventListener(type, () => { eager = v; tick(); });
  this.tick = tick; this.busy = busy;
  stage.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; mouse = [e.clientX, e.clientY]; const r = canvas.getBoundingClientRect(); if (r.width) at = [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; });
  stage.addEventListener("pointerleave", () => { mouse = undefined; over = false; stage.classList.remove("ready"); at = [.5, .4]; });
  items.forEach((li, i) => li.firstChild.addEventListener("focus", e => { if (e.target.matches(":focus-visible") && open < 0 && !phone()) { bring(i); tick(); } }));

  this.start = async () => {
    try {
      const r = await fetch("models/hand.bin"); if (!r.ok) throw new Error("model"); const model = await r.arrayBuffer(); await document.fonts?.load('500 12px "JetBrains Mono"').catch(() => {});
      ring = new Ring(canvas, model, names); canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); dead = true; failed(); }); if (open >= 0) this.open(open, { bring: true }); this.fit(); stage.classList.add("lit"); return true;
    } catch (e) { console.warn(e); dead = true; failed(); return false; }
  };
}
