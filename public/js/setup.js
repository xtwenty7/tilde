/** Tilde's menu, working on a desktop drawn on the page, and a way to get the page onto a Mac. */
import { $, el, fill, icon } from "./dom.js";
import { isMac } from "./env.js";
import { SCENES, find } from "./scenes.js";

const video = $("desk"), under = $("under"), screen = $("screen"), eight = $("eight"), calm = matchMedia("(prefers-reduced-motion:reduce)"), wait = ms => new Promise(r => setTimeout(r, ms));
let ctx, near = false, up = "last-light", look = null, job = null, held = false, loaded, shown = "last-light", turn = 0; const peeks = {};

/* the round buttons, like the app's: no words on them, so pointing at one says what it does. The first two only pretend, because a web page can't do that to your Mac */
const on = { login: true, lock: false }, JOBS = [["login", () => "There when I log in", () => "power", "When I log in"], ["lock", () => "Alive on the lock screen", () => "lock", "On the lock screen"], ["hold", () => held ? "Carry on" : "Hold still", () => held ? "play" : "pause"], ["down", () => "Take it down", () => "eject"], ["quit", () => "Quit", () => "close"]], feet = {};
/* what the little window says, and which tile is the bright one */
const face = () => {
  /* each wallpaper has its own little picture, so a slow one can't leave the last one up */
  const s = find(look ?? up), old = $("peek"), pic = s ? peeks[s.slug] ??= el("img", { src: `previews/peek-${s.slug}.webp`, width: 744, height: 468, alt: "" }) : old; if (pic !== old) { old.removeAttribute("id"); pic.id = "peek"; old.replaceWith(pic); } pic.hidden = !s;
  const j = JOBS.find(([k]) => k === job); $("pname").textContent = j ? j[3] ?? j[1]() : s?.name ?? "Nothing up yet"; $("pstate").textContent = j ? job in on ? on[job] ? "On" : "Off" : "" : !s ? "Pick one" : s.slug !== up ? "Click to hang it" : held ? "Holding still" : "On your wall"; $("pname").classList.toggle("long", $("pname").textContent.length > 11);
  for (const b of eight.querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.s === up);
  for (const [k, name, sign] of JOBS) { const b = feet[k]; if (!b) continue; if (b.dataset.sign !== sign()) { b.dataset.sign = sign(); fill(b, icon(sign(), 20)); } b.setAttribute("aria-label", b.title = name()); if (k in on) b.setAttribute("aria-pressed", on[k]); } if (feet.hold) feet.hold.disabled = feet.down.disabled = !up;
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
  play() { if (!ctx) return; screen.classList.toggle("near", near && !ctx.calm()); if (!near || !up || held || ctx.calm()) return video.pause(); if (!video.src) return void desk.load(); video.play().catch(() => {}); },
};

/* pointed at with a mouse, or reached with the keyboard */
const notice = (b, tell) => { b.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") tell(true); }); b.addEventListener("pointerleave", () => tell(false)); b.addEventListener("focus", () => { if (b.matches(":focus-visible")) tell(true); }); b.addEventListener("blur", () => tell(false)); };
const open = yes => { $("pane").hidden = !yes; $("tilde").setAttribute("aria-expanded", yes); if (!yes) { job = null; $("tilde").focus({ preventScroll: true }); } };

export function setup(c) {
  ctx = c;
  fill(eight, SCENES.map(s => el("li", {}, el("button", { type: "button", data: { s: s.slug }, "aria-label": s.name, onclick: () => { if (s.slug !== up) hang(s.slug); } }, el("i", {}, icon(s.slug, 30))))));
  for (const b of eight.querySelectorAll("button")) {
    const peek = on => { look = on ? b.dataset.s : null; face(); };
    notice(b, peek);
  }
  const press = { login() { on.login = !on.login; }, lock() { on.lock = !on.lock; }, hold() { held = !held; desk.play(); }, down() { hang(null); }, quit() { hang(null); open(false); } };
  for (const [k] of JOBS) { const b = feet[k] = el("button", { type: "button", id: "p" + k, onclick: () => { press[k](); face(); } }); notice(b, yes => { job = yes ? k : job === k ? null : job; face(); }); }
  fill($("corner"), feet.hold); fill($("feet"), JOBS.filter(([k]) => k !== "hold").map(([k]) => feet[k]));
  /* a clip that won't play goes away again, and there's the still */
  video.addEventListener("error", () => { if (!video.getAttribute("src")) return; video.removeAttribute("src"); video.load(); });
  /* the ~ opens and shuts it, like on a Mac */
  $("tilde").onclick = () => open($("pane").hidden); face();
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
