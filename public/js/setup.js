/** The setup section: the desktop drawing, the checksums, and a way to get the page onto a Mac. */
import { $, el, fill } from "./dom.js";
import { isMac } from "./env.js";
import { SCENES, find } from "./scenes.js";
import { FILES } from "./manifest.js";
import { mb } from "./files.js";

let ctx, near = false, slug = "dead-stare", loaded; const video = $("desk");
export const desk = {
  scene(s) { slug = s.slug; if (near) desk.load(); },
  async load() {
    if (loaded === slug) return; const mine = loaded = slug, s = find(mine);
    video.removeAttribute("src"); video.poster = `previews/${mine}.webp`; video.load(); fill($("which"), s.name); fill($("fname"), `${s.name} - Tilde.mp4`);
    if (ctx.calm()) { loaded = null; return; }
    const u = await ctx.clip(mine); if (loaded === mine) { video.src = u; desk.play(); }
  },
  play() { if (!ctx) return; if (!near || ctx.calm()) return video.pause(); if (!video.src) return void desk.load(); video.play().catch(() => {}); },
};

export function setup(c) {
  ctx = c;
  new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near && loaded !== slug) desk.load(); else desk.play(); }).observe(video);
  $("clock").textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  const files = SCENES.map(s => [s, FILES[`wallpapers/${s.slug}.mp4`]]), sizes = files.map(([, f]) => f?.bytes ?? 0);
  $("weight").textContent = `${mb(Math.min(...sizes))} to ${mb(Math.max(...sizes))} MB each.`;
  fill($("prints"), files.map(([s, f]) => el("li", {}, s.name, el("span", { className: "hash" }, f?.sha256 ?? "Not published yet"))));

  if (!isMac) {
    const send = $("send"), sent = $("sent"), url = location.origin + "/"; if (!navigator.share || navigator.maxTouchPoints < 2) send.textContent = "Copy the link";
    send.onclick = async () => {
      if (navigator.share && navigator.maxTouchPoints > 1) return navigator.share({ title: "Tilde live wallpapers", url }).catch(() => {});
      try { await navigator.clipboard.writeText(url); sent.textContent = "Copied. Open it on your Mac."; } catch { sent.textContent = url; }
    };
  }
}

/** After someone saves their own, its fingerprint joins the list. It's worked out on their device. */
export function addOwn(name, hash) {
  if (!hash) return; $("own-print")?.remove();
  $("prints").prepend(el("li", { id: "own-print" }, "Yours, just saved", el("span", { className: "hash" }, hash)));
  $("cmd").textContent = `shasum -a 256 ~/Downloads/"${name}"`;
}
