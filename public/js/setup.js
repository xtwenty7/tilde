/** Tilde's menu, working on a desktop drawn on the page, and a way to get the page onto a Mac. */
import { $, el, fill, icon } from "./dom.js";
import { isMac } from "./env.js";
import { SCENES, find } from "./scenes.js";

const video = $("desk"), under = $("under"), screen = $("screen"), eight = $("eight"), calm = matchMedia("(prefers-reduced-motion:reduce)"), wait = ms => new Promise(r => setTimeout(r, ms));
let ctx, near = false, up = "last-light", look = null, held = false, loaded, shown = "last-light", turn = 0; const peeks = {};

/* what the little window says, and which tile is the bright one */
const face = () => {
  /* each wallpaper has its own little picture, so a slow one can't leave the last one up */
  const s = find(look ?? up), old = $("peek"), pic = s ? peeks[s.slug] ??= el("img", { src: `previews/peek-${s.slug}.webp`, width: 744, height: 468, alt: "" }) : old; if (pic !== old) { old.removeAttribute("id"); pic.id = "peek"; old.replaceWith(pic); } pic.hidden = !s;
  $("pname").textContent = s?.name ?? "Nothing up yet"; $("pstate").textContent = !s ? "Pick one" : s.slug !== up ? "Click to hang it" : held ? "Holding still" : "On your wall";
  for (const b of eight.querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.s === up);
  fill($("phold"), icon(held ? "play" : "pause", 14), held ? "Carry on" : "Hold still"); $("phold").disabled = $("pdown").disabled = !up;
};
/* the still lies under the clip as a picture of its own. Safari doesn't always show the one a video brings with it */
const still = u => { video.poster = under.src = u; };
/* eyes shut, change the wall, eyes open */
const hang = async (slug, blink = true) => {
  const mine = ++turn, eyes = blink && near && !calm.matches; up = slug; held = false; face(); if (eyes) { screen.classList.add("shut"); await wait(150); if (mine !== turn) return; }
  video.classList.toggle("bare", !slug); under.hidden = !slug; if (slug) await Promise.race([desk.load(), wait(900)]); else { loaded = null; video.pause(); }
  if (mine === turn) screen.classList.remove("shut");
};

export const desk = {
  scene(s) { if (s.slug !== up) hang(s.slug, false); },
  async load() {
    if (!near || !up || loaded === up) return; const slug = loaded = up, picture = async src => { const i = new Image(); i.src = src; await i.decode().catch(() => {}); return i.src; };
    if (shown !== slug) { const tiny = await picture(`previews/tiny-${slug}.webp`); if (loaded !== slug) return; shown = slug; video.removeAttribute("src"); still(tiny); video.load(); }
    picture(ctx.still(slug)).then(u => { if (shown === slug && up === slug) still(u); }); if (ctx.calm()) { loaded = null; return; }
    ctx.clip(slug).then(u => { if (loaded === slug) { video.src = u; desk.play(); } });
  },
  play() { if (!ctx) return; if (!near || !up || held || ctx.calm()) return video.pause(); if (!video.src) return void desk.load(); video.play().catch(() => {}); },
};

export function setup(c) {
  ctx = c;
  fill(eight, SCENES.map(s => el("li", {}, el("button", { type: "button", data: { s: s.slug }, "aria-label": s.name, onclick: () => { if (s.slug !== up) hang(s.slug); } }, el("i", {}, icon(s.slug, 30))))));
  for (const b of eight.querySelectorAll("button")) {
    const peek = on => { look = on ? b.dataset.s : null; face(); };
    b.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") peek(true); }); b.addEventListener("pointerleave", () => peek(false)); b.addEventListener("focus", () => peek(true)); b.addEventListener("blur", () => peek(false));
  }
  /* a clip that won't play goes away again, and there's the still */
  video.addEventListener("error", () => { if (!video.getAttribute("src")) return; video.removeAttribute("src"); video.load(); });
  $("phold").onclick = () => { held = !held; face(); desk.play(); }; $("pdown").onclick = () => hang(null); face();
  new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near && loaded !== up) desk.load(); else desk.play(); }, { rootMargin: "120px" }).observe(screen);
  $("clock").textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  if (!isMac) {
    const send = $("send"), sent = $("sent"), url = location.origin + "/"; if (!navigator.share || navigator.maxTouchPoints < 2) send.textContent = "Copy the link";
    send.onclick = async () => {
      if (navigator.share && navigator.maxTouchPoints > 1) return navigator.share({ title: "Tilde live wallpapers", url }).catch(() => {});
      try { await navigator.clipboard.writeText(url); sent.textContent = "Copied. Open it on your Mac."; } catch { sent.textContent = url; }
    };
  }
}
