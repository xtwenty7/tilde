/** The page itself: the picture in the middle, the eight icons floating around it, and which view is open. */
import { $, el, fill, icon } from "./dom.js";
import { isMac, device, tall, awake, onAwake } from "./env.js";
import { SCENES, HOME, find } from "./scenes.js";
import { FILES } from "./manifest.js";
import { mb, hand } from "./files.js";
import { Maker } from "./maker.js";
import { setup, desk } from "./setup.js";
import { dust } from "./dust.js";
import { Hero } from "./hero.js";

const stage = $("stage"), film = $("film"), lens = $("lens"), picks = $("picks"), list = $("list"), motion = $("motion"), shut = $("alone");
document.documentElement.classList.toggle("other", !isMac); document.documentElement.classList.toggle("touch", matchMedia("(hover:none)").matches);
for (const e of document.querySelectorAll("[data-device]")) e.textContent = device;

/* ---- the eight icons, each with a few words waiting behind it ---- */
const bytes = path => FILES[path]?.bytes ?? 0;
const still = (s, shape) => ({ path: `stills/${s.slug}-${shape}.jpg`, name: `${s.name} - Tilde.jpg` });
const offer = s => {
  const big = el("button", { className: "also", type: "button", onclick: () => alone(true) }, "See it big");
  if (isMac) {
    const path = `wallpapers/${s.slug}.mp4`, size = mb(bytes(path)), note = el("p", { className: "note", role: "status" });
    return [el("div", { className: "saves" },
      el("a", { className: "get", href: path, download: `${s.name} - Tilde.mp4`, "aria-label": `Take it home: download ${s.name}, ${size} megabytes`, onclick: () => setTimeout(() => { if (!note.textContent) fill(note, "On its way to your Downloads folder. Next, ", el("a", { className: "link", href: "#how" }, "hang it up"), "."); }, 300) }, icon("down", 20), "Take it home ", el("span", {}, `${size} MB`)),
      big), note];
  }
  const main = still(s, tall ? "tall" : "wide"), other = still(s, tall ? "wide" : "tall"), note = el("p", { className: "note", role: "status" });
  /* on a touch screen, open the share sheet, because that's where "Save Image" is. The link still works by itself */
  const share = f => async e => {
    if (!navigator.canShare || navigator.maxTouchPoints < 2) return; e.preventDefault(); fill(note, "Getting the picture…");
    try { const r = await fetch(f.path); if (!r.ok) throw 0; await hand(await r.blob(), f.name, { share: true }); fill(note, "Saved it? Set it from your wallpaper settings."); } catch { fill(note, "That didn't save. Touch and hold the picture's link instead."); }
  };
  return [el("div", { className: "saves" },
    el("a", { className: "get", href: main.path, download: main.name, "aria-label": `Take it home: save ${s.name} as a still picture`, onclick: share(main) }, icon("down", 20), "Take it home ", el("span", {}, `${mb(bytes(main.path))} MB`)),
    el("a", { className: "also", href: other.path, download: other.name, onclick: share(other) }, tall ? "Wide version" : "Tall, for a phone"), big), note];
};
fill(list, SCENES.map(s => el("li", {}, el("button", { className: "pick", type: "button", data: { f: s.slug }, "aria-label": s.name, "aria-expanded": "false" }, icon(s.slug, 34)), el("div", { className: "more" }, el("h2", {}, s.name), el("p", {}, s.blurb), offer(s)))));

/* ---- the picture in the middle ---- */
let paused = matchMedia("(prefers-reduced-motion:reduce)").matches, now, seen = true; const got = {};
const moving = () => !paused && seen && awake();
const play = () => !moving() || now === "make" ? film.pause() : film.src && film.play().catch(() => {});
/* Safari won't play a video from a host that can't send part of a file, so fetch each clip whole, then play it */
const clip = f => got[f] ??= fetch(`previews/${f}.mp4`).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(URL.createObjectURL).catch(() => { delete got[f]; return `previews/${f}.mp4`; });

/* Small, the lens shows the best part of the picture around its subject. Big, the picture fills the window and the subject stays in it */
const frame = () => {
  if (now === "make") return maker.fit();
  const big = stage.classList.contains("alone"), s = find(now) ?? HOME; lens.classList.toggle("wide", s === HOME);
  const W = lens.clientWidth, H = lens.clientHeight, [x, y, part] = big ? [s.lens[0], .5, 1] : s.lens, k = Math.max(H / 2234 / part, big ? W / 3456 : 0), w = k * 3456, h = k * 2234, keep = (v, box, full) => big ? Math.min(0, Math.max(box - full, v)) : v;
  for (const [n, v] of [["width", w], ["height", h], ["left", keep(W / 2 - x * w, W, w)], ["top", keep(H / 2 - y * h, H, h)]]) film.style.setProperty(n, v.toFixed(1) + "px");
};

/* the hand and its ring. If this browser can't draw it, the icons float around the old picture instead */
let ringed = true; stage.classList.add("ringed");
const hero = new Hero({ names: SCENES.map(s => s.slug), items: [...list.children], moving, failed: () => { ringed = false; stage.classList.remove("ringed", "lit"); for (const li of list.children) li.removeAttribute("style"); if (now === HOME.slug) show(""); } });

const maker = new Maker({ go: f => { route(f === "make" ? "#make" : ""); return show(f); }, open: () => now === "make", moving });

/* snap: the fingers let go and the next screen opens. Without the hand, or with everything held still, it opens straight away */
const arrive = () => {
  try { history.pushState(null, "", "#make"); } catch { } show("make"); scrollTo(0, 0);
  for (const [id, frames, delay] of [["maker", { opacity: [0, 1] }, 460], ["drop", { opacity: [0, 1] }, 560], ["view", { opacity: [0, 1] }, 560], ["room", { opacity: [0, 1] }, 560]]) $(id).animate(frames, { duration: 380, delay, easing: "ease-out", fill: "backwards" });
  lens.parentNode.animate({ borderColor: ["#0000", "#0000", "#ffffff5c"], offset: [0, .7, 1] }, { duration: 1000 });
};
const snap = () => { if (!hero.snap(arrive)) location.hash = "make"; };
$("own").onclick = e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); snap(); };
stage.addEventListener("click", e => { if (now === HOME.slug && !e.target.closest("a, button, .more, .copy *, .bar") && hero.on(e.clientX, e.clientY)) snap(); });

const calm = matchMedia("(prefers-reduced-motion:reduce)");
async function show(f) {
  const mine = f === "make"; if (f !== now) clearTimeout(soon); stage.classList.toggle("making", mine); picks.hidden = lens.hidden = mine; hero.hide(mine || stage.classList.contains("alone")); maker.reveal(mine); if (mine) alone(false);
  if (mine) { now = f; held = false; film.pause(); return maker.start(); }
  const s = find(f) ?? HOME, first = !now; f = now = s.slug; if (s === HOME) held = false;
  stage.classList.toggle("open", s !== HOME); for (const b of list.querySelectorAll(".pick")) b.setAttribute("aria-expanded", b.dataset.f === f);
  hero.open(SCENES.indexOf(s), { bring: first }); dust.open(list.querySelector("[aria-expanded=true]+.more")); if (ringed && s === HOME) return film.pause();
  film.removeAttribute("src"); const reel = s.clip ?? f; film.poster = `previews/${reel}.webp`; film.load(); frame(); film.setAttribute("aria-label", s.alt); if (!first && !calm.matches) film.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" });
  if (paused) return; if (!got[reel] && !held && s !== HOME) { await new Promise(r => setTimeout(r, 420)); if (now !== f) return; }        // a glance costs nothing: the clip is only fetched for someone who stays
  const u = await clip(reel); if (now === f) { film.src = u; play(); }
}
const route = hash => { try { history.replaceState(null, "", hash || location.pathname); } catch { } };

/* point at an icon and it stops and lets its dust out. Click, tap or press Enter and it stays open until you close it */
let soon, held = false; const HOLD = 110, LET_GO = 260;
const later = (f, ms) => { clearTimeout(soon); soon = setTimeout(() => { if (now === "make" || now === (f || HOME.slug) || stage.classList.contains("alone")) return; if (held) { held = false; route(""); } show(f); }, ms); };
const close = () => { clearTimeout(soon); held = false; route(""); show(""); };
for (const li of list.children) {
  li.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") later(li.firstChild.dataset.f, HOLD); });
  li.addEventListener("pointerleave", e => { if (e.pointerType !== "mouse") return; clearTimeout(soon); if (!held) later("", LET_GO); });
}
list.addEventListener("click", e => { const b = e.target.closest(".pick"); if (!b) return; const f = b.dataset.f; clearTimeout(soon); if (now === f && held) return close(); held = true; if (now !== f) show(f); route("#" + f); desk.scene(find(f)); });
document.addEventListener("click", e => { if (held && now !== "make" && !stage.classList.contains("alone") && e.target.closest(".stage") && !e.target.closest(".tiles li, .bar, a")) close(); });

/* ---- the picture by itself ---- */
function alone(on) {
  if (on === stage.classList.contains("alone")) return; if (on) { held = true; route("#" + now); } stage.classList.toggle("alone", on); shut.hidden = !on; document.documentElement.classList.toggle("full", on); hero.hide(on); frame();
  if (on) { scrollTo(0, 0); shut.focus(); } else list.querySelector("[aria-expanded=true]")?.focus({ preventScroll: true });
}
fill(shut, icon("close", 18), "Back to the wall"); shut.onclick = () => alone(false);
addEventListener("keydown", e => { if (e.key !== "Escape") return; if (stage.classList.contains("alone")) alone(false); else if (now !== "make" && now !== HOME.slug) close(); });

/* ---- the one button at the top ---- */
const label = () => fill(motion, icon(paused ? "play" : "pause", 18), paused ? "Carry on" : "Hold still");
motion.onclick = () => { paused = !paused; label(); settle(); if (now !== "make" && !film.src) show(now); }; label();

/* ---- stop drawing when nobody is looking ---- */
const settle = () => { stage.classList.toggle("still", !moving()); play(); maker.tick(); desk.play(); dust.tick(); hero.tick(); };
onAwake(settle);
new IntersectionObserver(([e]) => { seen = e.isIntersecting; settle(); }).observe(stage);
new ResizeObserver(() => { if (now) { frame(); hero.fit(); dust.fit(); } }).observe(lens.parentNode);
dust.init(moving); hero.start();

setup({ clip, calm: () => paused || !awake() });
const go = () => { const h = location.hash.slice(1); if (!h || h === "make" || find(h)) { held = !!find(h); show(h); if (held) desk.scene(find(h)); } };
const at = location.hash.slice(1); at === "make" || find(at) ? go() : show(""); settle(); addEventListener("hashchange", go);

/* the stills are small, so have them ready before anyone picks */
addEventListener("load", () => setTimeout(() => SCENES.forEach(s => { new Image().src = `previews/${s.slug}.webp`; }), 600));
