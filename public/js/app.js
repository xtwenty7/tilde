/** The page itself: the scene, the eight wallpapers behind it, and which view is open. */
import { $, el, fill, icon } from "./dom.js";
import { isMac, device, awake, onAwake } from "./env.js";
import { SCENES, HOME, find } from "./scenes.js";
import { Maker } from "./maker.js";
import { setup, desk } from "./setup.js";
import { Hero } from "./hero.js";
import { glass } from "./glass.js";

const stage = $("stage"), plate = $("plate"), still = $("still"), film = $("film"), sharp = $("sharp"), grand = $("grand"), lens = $("lens"), picks = $("picks"), list = $("list"), motion = $("motion"), shut = $("alone");
document.documentElement.classList.toggle("other", !isMac); document.documentElement.classList.toggle("touch", matchMedia("(hover:none)").matches);
for (const e of document.querySelectorAll("[data-device]")) e.textContent = device;

/* ---- the eight, each with a few words waiting. They're shown where the headline was ---- */
const APP = $("take").href, offer = () => el("div", { className: "saves" }, isMac && el("a", { className: "get", href: APP, rel: "noopener noreferrer" }, "Get tilde"), el("button", { className: "get two", type: "button", onclick: () => alone(true) }, icon("expand", 18), "See it big"));
fill(list, SCENES.map(s => el("li", {}, el("button", { className: "pick", type: "button", data: { f: s.slug }, "aria-label": s.name, "aria-expanded": "false" }, icon(s.slug, 34)), el("div", { className: "more" }, el("h2", {}, s.name), el("p", {}, s.blurb), offer()))));

/* ---- the wallpaper behind it all ---- */
let paused = matchMedia("(prefers-reduced-motion:reduce)").matches, now, seen = true, take = 0, leaving = false; const rest = ms => new Promise(r => setTimeout(r, ms));
const moving = () => !paused && seen && awake();
/* three clips can lie on the plate, each over the last: a light one for phones, the full one, and one sharp enough for a whole Mac screen. Only the top one runs */
const layers = [film, sharp, grand], top = () => layers.findLast(v => v.classList.contains("on")) ?? film;
const play = () => { const go = moving() && now !== "make" && !(ringed && now === HOME.slug), lead = top(); for (const v of layers) go && v === lead && v.src ? v.play().catch(() => {}) : v.pause(); };

/* Every wallpaper has pictures of its own: a tiny one that is here almost at once, and the full one over it when it has come.
   They are never shared, so on a slow connection one wallpaper can't be left standing in for another */
const pictures = Object.fromEntries(SCENES.map(s => [s.slug, el("div", {}, el("img", { src: `previews/tiny-${s.slug}.webp`, alt: "" }))]));
/* small letters turn to mush when they're stretched, so how sharp a picture has to be depends on the screen it's for. A slow connection, or one that's asked us to go easy, gets the smaller clip */
const phone = () => innerWidth <= 640, wide = !phone() && innerWidth * (devicePixelRatio || 1) > 1700 && !navigator.connection?.saveData, hevc = !!film.canPlayType('video/mp4; codecs="hvc1.1.6.L153.B0"'); let quick = true, poor = false;
const best = f => wide && hevc && quick && !poor ? "big-" + f : f;
const timed = url => { const t = performance.getEntriesByName(url)[0]; if (t?.transferSize > 1e5) quick = t.encodedBodySize / Math.max(1, t.responseEnd - t.responseStart) > 1000; };         // bytes in a millisecond
const picture = f => { const box = pictures[f]; return box.ready ??= new Promise(done => { const i = el("img", { alt: "" }); i.onload = () => { timed(i.src); i.classList.add("here"); done(); }; i.onerror = () => { i.remove(); delete box.ready; done(); }; i.src = `previews/${wide ? "big-" : ""}${f}.webp`; box.append(i); }); };

/* Safari won't play a video from a host that can't send part of a file, so each clip is fetched whole, then played.
   Look away before it's here and the download stops, so the next one gets the whole connection. The desktop further down keeps the ones it asked for */
const clips = {};
const clip = (f, keep = false) => {
  const c = clips[f] ??= { stop: new AbortController() }; c.keep ||= keep;
  return c.url ??= fetch(`previews/${f}.mp4`, { signal: c.stop.signal }).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { c.here = true; return URL.createObjectURL(b); }).catch(() => { if (clips[f] === c) delete clips[f]; return `previews/${f}.mp4`; });
};
const leave = () => { take++; for (const [f, c] of Object.entries(clips)) if (!c.here && !c.keep) { delete clips[f]; c.stop.abort(); } };
/* a clip that won't play goes away again, and the one under it, or the still, takes over */
const letGo = v => { if (!v.getAttribute("src")) return; if (v === grand) poor = true; v.classList.remove("on"); v.removeAttribute("src"); v.load(); play(); };
for (const v of layers) v.addEventListener("error", () => letGo(v));
/* a browser saving its battery may refuse to start a clip by itself, but not when you've just touched the page */
for (const e of ["click", "touchend", "keydown"]) addEventListener(e, () => { play(); desk.play(); }, { passive: true });
/* lay a clip over the one that's running, joining in at the same moment. The one under it runs until the new one is ready, however long that takes */
const heard = (v, e, ms) => Promise.race([new Promise(r => v.addEventListener(e, () => r(true), { once: true })), rest(ms)]);
const join = async (v, f, over) => {
  const u = await clip(f); if (over()) return; const under = top(), on = under.src && under !== v; v.src = u;
  if (on) { await heard(v, "loadedmetadata", 9000); if (over() || !v.getAttribute("src")) return; const there = heard(v, "seeked", 1500); v.currentTime = under.currentTime + .04; await there; if (over() || !v.getAttribute("src")) return; }
  v.classList.add("on"); play();
  /* it's all here already, so it should start at once. If it hasn't in six seconds, it never will */
  await heard(v, "loadeddata", 6000); if (!over() && v.readyState < 2 && moving() && v.src === u) letGo(v);
};
const big = () => (held || stage.classList.contains("alone")) && !phone() && hevc && !poor;
/* a sharp clip has to be here whole before Safari will play it, and that can take five seconds. If it isn't here in a quarter of one, the light clip is fetched as well and runs until it is, so what you open always moves soon */
const meanwhile = async (f, over) => { await rest(250); if (over() || top().src) return; const u = await clip("light-" + f); if (over() || top().src) return; film.src = u; play(); };
/* the still comes first, then the clip that's as sharp as the screen. A phone starts with the light one, always */
const roll = async f => {
  const mine = ++take, over = () => mine !== take;
  if (wide) { let here = false; await Promise.race([picture(f).then(() => { here = true; }), rest(1500)]); if (over()) return; if (!here) quick = false; }       // the still first: it's what you're looking at, and it shows how fast the line is
  const name = best(f), first = phone() ? "light-" + f : name;
  if (!clips[name]?.here) {
    if (!clips[first]?.here && !held && now !== HOME.slug) { await rest(420); while (leaving && !over()) await rest(60); if (over()) return; }        // a glance costs nothing: a clip is only fetched for someone who stays
    if (phone()) { const u = await clip(first); if (over()) return; film.src = u; play(); if (!stage.classList.contains("alone")) { await rest(900); if (over()) return; } }
    else meanwhile(f, over);
  }
  if (name !== f) { if (!grand.src) await join(grand, name, over); if (over() || grand.getAttribute("src")) return; }        // and if it can't play the sharpest, the next one down
  if (!sharp.src) await join(sharp, f, over); if (over()) return; if (sharp.getAttribute("src")) return grow(f);
  if (!film.src) { const u = await clip("light-" + f); if (!over() && !film.src) { film.src = u; play(); } }
};
const grow = f => { const mine = take; if (big() && !grand.src && top().src) join(grand, "big-" + f, () => mine !== take); };

/* with a wallpaper open, its subject gets the top of the window, whole, and the picture goes dark below that, where the cubes begin. "See it big" is for all of it */
const above = (s, W, H) => {
  const small = W < 700, [x, top, end] = s.subject, from = small ? 58 : Math.max(64, H * .075), edge = small ? undefined : hero.ceiling(), to = small ? H * .80 : (edge ?? H * .60) - H * .03, k = Math.max((small ? 1.35 : .56) * W / 3456, Math.min(Math.max(W / 3456, H / 2234), (to - from) / (end - top) / 2234)), w = k * 3456, h = k * 2234;
  if (edge) lens.style.setProperty("--edge", edge.toFixed(0) + "px"); else lens.style.removeProperty("--edge");
  plate.classList.toggle("inset", w < W - 1); return [w, h, w < W ? (W - w) / 2 : Math.min(0, Math.max(W - w, W / 2 - x * w)), Math.min(0, from - top * h)];
};
/* otherwise the picture fills the window, and its subject stays in it */
const frame = () => {
  if (now === "make") return maker.fit(); const s = find(now) ?? HOME, W = lens.clientWidth, H = lens.clientHeight, put = (w, h, l, t) => { for (const [n, v] of [["width", w], ["height", h], ["left", l], ["top", t]]) plate.style.setProperty(n, v.toFixed(1) + "px"); };
  if (s.subject && now !== HOME.slug && !stage.classList.contains("alone")) return put(...above(s, W, H)); plate.classList.remove("inset"); const [x, y, part] = s.lens, near = W < 700 && !stage.classList.contains("alone"), k = Math.max(H / 2234 / (near ? part : 1), W / 3456), w = k * 3456, h = k * 2234, keep = (v, box, full) => Math.min(0, Math.max(box - full, v));
  put(w, h, keep(W / 2 - x * w, W, w), keep(H / 2 - y * h, H, h));
};

/* the hand and its ring. If this browser can't draw it, there's a wallpaper there instead, and a row of glass tiles */
let ringed = true; stage.classList.add("ringed");
const hero = new Hero({ names: SCENES.map(s => s.slug), items: [...list.children], moving, failed: () => { ringed = false; stage.classList.remove("ringed", "lit"); for (const b of list.querySelectorAll(".pick")) b.removeAttribute("style"); if (now === HOME.slug) show(""); } });

const calm = matchMedia("(prefers-reduced-motion:reduce)");
const maker = new Maker({ go: f => { route(f === "make" ? "#make" : ""); return show(f); }, open: () => now === "make", moving });

/* snap: the fingers let go and the next screen opens */
const arrive = () => {
  try { history.pushState(null, "", "#make"); } catch { } show("make"); scrollTo(0, 0);
  for (const [id, frames, delay] of [["maker", { opacity: [0, 1] }, 460], ["drop", { opacity: [0, 1] }, 560], ["view", { opacity: [0, 1] }, 560], ["room", { opacity: [0, 1] }, 560]]) $(id).animate(frames, { duration: 380, delay, easing: "ease-out", fill: "backwards" });
  lens.parentNode.animate({ borderColor: ["#0000", "#0000", "#ffffff4d"], offset: [0, .7, 1] }, { duration: 1000 });
};
/* no snap without motion. Held still, only the button works, and it opens the next screen quietly */
const snap = () => {
  if (hero.snap(arrive)) return; try { history.pushState(null, "", "#make"); } catch { } show("make"); scrollTo(0, 0);
  if (!calm.matches) stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" });
};
/* the download starts, and the page moves to what happens next */
for (const a of document.querySelectorAll(".stage a.get[href$='.dmg']")) a.addEventListener("click", () => setTimeout(() => $("steps").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "center" }), 500));
if (!isMac) $("own").classList.remove("two");
$("own").onclick = e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); snap(); };
stage.addEventListener("click", e => { if (now === HOME.slug && !e.target.closest("a, button, .more, .copy *, .bar") && hero.on(e.clientX, e.clientY)) snap(); });

function show(f) {
  const mine = f === "make"; if (f !== now) clearTimeout(soon); stage.classList.toggle("making", mine); picks.hidden = lens.hidden = mine; hero.hide(mine || stage.classList.contains("alone")); maker.reveal(mine); if (mine) alone(false);
  if (mine) { now = f; held = false; leave(); play(); return maker.start(); }
  const s = find(f) ?? HOME, first = !now; f = now = s.slug; if (s === HOME) held = false;
  stage.classList.toggle("open", s !== HOME); for (const b of list.querySelectorAll(".pick")) b.setAttribute("aria-expanded", b.dataset.f === f);
  hero.open(SCENES.indexOf(s), { bring: first }); leave(); if (ringed && s === HOME) return play();
  const reel = s.clip ?? f; for (const v of layers) { v.classList.remove("on"); v.removeAttribute("src"); v.load(); }
  fill(still, pictures[reel]); picture(reel); frame(); film.setAttribute("aria-label", s.alt); if (!first && !calm.matches) plate.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" });
  if (!paused) roll(reel);
}
const route = hash => { try { history.replaceState(null, "", hash || location.pathname); } catch { } };

/* point at a cube and the wind takes the desert: its wallpaper was behind it. Click, tap or press Enter and it stays until you close it.
   Letting go takes a moment, so there's time to get from the cube down to its button */
let soon, held = false, spot, aim; const HOLD = 130, LET_GO = 620;
/* the ring turns, so cubes also pass under a mouse that's lying still. That isn't pointing: it would swap a wallpaper you've only just opened, and throw away its clip half-way */
const pointing = e => { const real = spot ? spot[0] !== e.clientX || spot[1] !== e.clientY : !held; spot = [e.clientX, e.clientY]; return real; };
const later = (f, ms) => { clearTimeout(soon); soon = setTimeout(() => { if (now === "make" || now === (f || HOME.slug) || stage.classList.contains("alone")) return; if (held) { held = false; route(""); } show(f); }, ms); };
const close = () => { clearTimeout(soon); held = false; route(""); show(""); };
for (const li of list.children) {
  const point = e => { if (e.pointerType !== "mouse" || aim === li || !pointing(e)) return; aim = li; leaving = false; later(li.firstChild.dataset.f, HOLD); };
  li.addEventListener("pointerenter", point); li.addEventListener("pointermove", point);
  li.addEventListener("pointerleave", e => { if (e.pointerType !== "mouse") return; if (aim === li) aim = undefined; clearTimeout(soon); if (!held) { leaving = true; later("", LET_GO); } });
}
list.addEventListener("click", e => { const b = e.target.closest(".pick"); if (!b) return; const f = b.dataset.f; clearTimeout(soon); if (now === f && held) return close(); held = true; if (now !== f) show(f); else grow(f); route("#" + f); desk.scene(find(f)); });
document.addEventListener("click", e => { if (held && now !== "make" && !stage.classList.contains("alone") && e.target.closest(".stage") && !e.target.closest(".tiles li, .bar, a")) close(); });

/* ---- the picture by itself ---- */
function alone(on) {
  if (on === stage.classList.contains("alone")) return; if (on) { held = true; route("#" + now); } stage.classList.toggle("alone", on); shut.hidden = !on; document.documentElement.classList.toggle("full", on); hero.hide(on); frame(); grow((find(now) ?? HOME).clip ?? now);
  if (on) { scrollTo(0, 0); shut.focus(); } else list.querySelector("[aria-expanded=true]")?.focus({ preventScroll: true });
}
fill(shut, icon("close", 18), "Back to the wall"); shut.onclick = () => alone(false);
stage.addEventListener("pointermove", e => { if (e.pointerType === "mouse") spot = [e.clientX, e.clientY]; });
addEventListener("keydown", e => { if (e.key !== "Escape") return; if (stage.classList.contains("alone")) alone(false); else if (now !== "make" && now !== HOME.slug) close(); });

/* ---- the one button at the top ---- */
const label = () => fill(motion, icon(paused ? "play" : "pause", 18), paused ? "Carry on" : "Hold still");
motion.onclick = () => { paused = !paused; label(); settle(); if (now !== "make" && !top().src) show(now); }; label();

/* ---- stop drawing when nobody is looking ---- */
const settle = () => { stage.classList.toggle("still", !moving()); play(); maker.tick(); desk.play(); hero.tick(); };
onAwake(settle);
new IntersectionObserver(([e]) => { seen = e.isIntersecting; settle(); }).observe(stage);
new ResizeObserver(() => { if (now) { hero.fit(); frame(); } }).observe(lens.parentNode);
hero.start(); glass();

setup({ clip: f => clip(best(f), true), still: f => `previews/${wide ? "big-" : ""}${f}.webp`, calm: () => paused || !awake() });
const go = () => { const h = location.hash.slice(1); if (!h || h === "make" || find(h)) { held = !!find(h); show(h); if (held) desk.scene(find(h)); } };
const at = location.hash.slice(1); at === "make" || find(at) ? go() : show(""); settle(); addEventListener("hashchange", go);

/* bring the full pictures in before anyone picks. One at a time, and never while someone is waiting for a clip */
addEventListener("load", async () => { for (const s of SCENES) { do await rest(600); while (now !== HOME.slug); await picture(s.slug); } });
