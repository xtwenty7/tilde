/** The page itself: the list of scenes, the big picture behind it, and which of the two views is open. */
import { $, el, fill, icon } from "./dom.js";
import { isMac, device, tall, awake, onAwake } from "./env.js";
import { SCENES, HOME, find } from "./scenes.js";
import { FILES } from "./manifest.js";
import { mb, hand } from "./files.js";
import { Maker } from "./maker.js";
import { setup, desk } from "./setup.js";

const stage = $("stage"), film = $("film"), picks = $("picks"), list = $("list"), motion = $("motion"), alone = $("alone");
document.documentElement.classList.toggle("other", !isMac);
for (const e of document.querySelectorAll("[data-device]")) e.textContent = device;

/* ---- the list ---- */
const bytes = path => FILES[path]?.bytes ?? 0;
const still = (s, shape) => ({ path: `stills/${s.slug}-${shape}.jpg`, name: `${s.name} - Tilde.jpg` });
const offer = s => {
  if (isMac) {
    const path = `wallpapers/${s.slug}.mp4`, size = mb(bytes(path)), note = el("p", { className: "note", role: "status" });
    return [
      el("a", { className: "get", href: path, download: `${s.name} - Tilde.mp4`, "aria-label": `Download ${s.name}, ${size} megabytes`, onclick: () => setTimeout(() => { if (!note.textContent) fill(note, "On its way to your Downloads folder. Next, ", el("a", { className: "link", href: "#how" }, "set it up"), "."); }, 300) }, icon("down", 20), "Download ", el("span", {}, `${size} MB`)),
      el("p", { className: "fact" }, `MP4 video, ${s.seconds}-second loop. `, el("a", { className: "link", href: "#how" }, "How to set it")), note];
  }
  const main = still(s, tall ? "tall" : "wide"), other = still(s, tall ? "wide" : "tall"), note = el("p", { className: "note", role: "status" });
  /* on a touch screen, open the share sheet, because that's where "Save Image" is. The link still works by itself */
  const share = f => async e => {
    if (!navigator.canShare || navigator.maxTouchPoints < 2) return; e.preventDefault(); fill(note, "Getting the picture…");
    try { const r = await fetch(f.path); if (!r.ok) throw 0; await hand(await r.blob(), f.name, { share: true }); fill(note, "Saved it? Set it from your wallpaper settings."); } catch { fill(note, "That didn't save. Touch and hold the picture's link instead."); }
  };
  return [el("div", { className: "saves" },
    el("a", { className: "get", href: main.path, download: main.name, "aria-label": `Save ${s.name} as a still picture`, onclick: share(main) }, icon("down", 20), "Save as a picture ", el("span", {}, `${mb(bytes(main.path))} MB`)),
    el("a", { className: "also", href: other.path, download: other.name, onclick: share(other) }, tall ? "Wide version" : "Tall, for a phone")), note];
};
fill(list, SCENES.map(s => el("li", {}, el("button", { className: "pick", type: "button", data: { f: s.slug }, "aria-expanded": "false" }, icon(s.slug, 24), s.name), el("div", { className: "more" }, el("h2", {}, s.name), el("p", {}, s.blurb), offer(s)))));

/* ---- the picture behind it ---- */
let paused = matchMedia("(prefers-reduced-motion:reduce)").matches, now, seen = true; const got = {};
const moving = () => !paused && seen && awake();
const play = () => !moving() || now === "make" ? film.pause() : film.src && film.play().catch(() => {});
/* Safari won't play a video from a host that can't send part of a file, so fetch each clip whole, then play it */
const clip = f => got[f] ??= fetch(`previews/${f}.mp4`).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(URL.createObjectURL).catch(() => { delete got[f]; return `previews/${f}.mp4`; });

/* keep the subject of each picture in the space the text leaves free */
const frame = () => {
  if (now === "make") return maker.fit();
  const c = (find(now) ?? HOME).focus, W0 = film.parentNode.clientWidth, h = film.parentNode.clientHeight, below = getComputedStyle(picks).position === "static", bare = !picks.offsetWidth, tree = now === "evergreen", css = (n, v) => film.style.setProperty(n, v);
  /* the tree needs its whole height, star to cursor, so its picture may stop short on the left, where the text covers it */
  const w = tree && !below && !bare ? Math.min(W0, Math.max(h * 3456 / 2234, W0 - picks.offsetLeft - 330)) : W0, k = Math.max(w / 3456, h / 2234), full = k * 3456, left = below || bare || w < W0 ? 0 : picks.offsetLeft + picks.offsetWidth;
  css("--w", w < W0 ? w + "px" : "100%"); css("--x", (full - w < 2 ? 50 : Math.min(1, Math.max(0, (c * full - (left + w) / 2) / (full - w))) * 100) + "%");
  tree ? css("--y", -Math.max(0, Math.min(k * 2234 - h, k * 224 - 16, k * 2026 + 22 - h)) + "px") : film.style.removeProperty("--y");
};

const maker = new Maker({ go: f => { route(f === "make" ? "#make" : ""); return show(f); }, open: () => now === "make", moving });

async function show(f) {
  const mine = f === "make"; stage.classList.toggle("making", mine); picks.hidden = film.hidden = mine; maker.reveal(mine);
  if (mine) { now = f; film.pause(); return maker.start(); }
  const s = find(f) ?? HOME; f = now = s.slug;
  for (const b of list.querySelectorAll(".pick")) b.setAttribute("aria-expanded", b.dataset.f === f);
  film.removeAttribute("src"); film.poster = `previews/${f}.webp`; film.load(); frame(); film.setAttribute("aria-label", s.alt); if (s !== HOME) desk.scene(s);
  if (paused) return; const u = await clip(f); if (now === f) { film.src = u; play(); }
}
const route = hash => { try { history.replaceState(null, "", hash || location.pathname); } catch { } };
list.addEventListener("click", e => { const b = e.target.closest(".pick"); if (!b || b.dataset.f === now) return; show(b.dataset.f); route("#" + b.dataset.f);
  /* where the list sits under the picture, bring the picture and its download back into view */
  if (getComputedStyle(picks).position === "static" && scrollY > 40) scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); });

/* ---- the two buttons at the top ---- */
const label = () => fill(motion, icon(paused ? "play" : "pause", 18), paused ? "Play" : "Pause");
motion.onclick = () => { paused = !paused; label(); desk.play(); now === "make" ? maker.tick() : film.src ? play() : show(now); }; label();
const eye = bare => fill(alone, icon(bare ? "close" : "expand", 18), bare ? "Close full view" : "Full view"); eye(false);
alone.onclick = () => { eye(stage.classList.toggle("alone")); frame(); };
addEventListener("keydown", e => { if (e.key === "Escape" && stage.classList.contains("alone")) alone.click(); });

/* ---- stop drawing when nobody is looking ---- */
const settle = () => { play(); maker.tick(); desk.play(); };
onAwake(settle);
new IntersectionObserver(([e]) => { seen = e.isIntersecting; settle(); }).observe(stage);
new ResizeObserver(() => now && frame()).observe(film.parentNode);

setup({ clip, calm: () => paused || !awake() });
const go = () => { const h = location.hash.slice(1); if (!h || h === "make" || find(h)) show(h); };
show(location.hash.slice(1)); addEventListener("hashchange", go);

/* the stills are small, so have them ready before anyone picks */
addEventListener("load", () => setTimeout(() => SCENES.forEach(s => { new Image().src = `previews/${s.slug}.webp`; }), 600));
