/** "Make your own". Everything happens on this page: the picture is never sent anywhere. */
import { $, el, fill, icon } from "./dom.js";
import { isMac } from "./env.js";
import { inspect, decode, safeName, safeNote, Rejected, REASONS } from "./guard.js";
import { authorize } from "./exports.js";
import { report } from "./report.js";
import { hand, sha256 } from "./files.js";
import { addOwn } from "./setup.js";

const PRIVACY = "Your picture stays on this device. It's never uploaded.";
const FIRST = "Any photo turns into moving digits. Adjust it until you like it, then download it as a wallpaper.";
const FIRST_STILL = "Any photo turns into digits. Adjust it until you like it, then download it as a still. On a Mac it downloads as a moving wallpaper.";

export function Maker({ go, open, moving }) {
  const stage = $("stage"), panel = $("maker"), cv = $("cv"), knobs = $("knobs"), saveBtn = $("save"), stop = $("stop"), drop = $("drop"), remove = $("remove"), file = $("file"), tell = $("tell"), note = $("say");
  if (!isMac) $("sizes").remove(); if (navigator.maxTouchPoints > 1) { $("droptitle").textContent = "Choose a picture"; $("dropsub").textContent = "Tap to open your photos"; }
  const say = (...t) => fill(note, ...t);
  const o = { zoom: 1, x: .5, y: .5, rows: 150, light: 0, depth: 1, letters: false, motion: "rain", colour: false, note: "" };
  let lab, bits, pic, blank, own = false, name = "", halt = null, taking = false, dirty = true, last = -1, going = 0, size = [3456, 2234];

  this.reveal = on => { panel.hidden = cv.hidden = !on; drop.hidden = !on || own; remove.hidden = !on || !own; if (!on) halt?.abort(); };

  this.fit = () => {
    const art = cv.parentNode, W0 = art.clientWidth, h = art.clientHeight, below = getComputedStyle(panel).position === "static", bare = !panel.offsetWidth, A = size[0] / size[1];
    const w = below || bare ? W0 : Math.min(W0, Math.max(h * A, W0 - panel.offsetLeft - 330)), k = (below ? Math.min : Math.max)(w / size[0], h / size[1]); cv.style.setProperty("--w", w < W0 ? w + "px" : "100%"); cv.k = k;
    const s = Math.min(1, k * Math.min(2, devicePixelRatio)); if (bits) { bits.size(...size, o.rows, Math.round(size[0] * s), Math.round(size[1] * s)); dirty = true; this.tick(); }
  };
  this.tick = () => {
    if (going) return;
    going = requestAnimationFrame(function f(t) {
      going = 0; if (!open() || !bits || !pic) return;
      const n = moving() ? Math.floor(t / 1000 * lab.FPS) % lab.FRAMES : Math.max(0, last);
      if (!halt && (n !== last || dirty)) { bits.draw(n / lab.FRAMES, own ? o : { ...o, motion: "rain" }); last = n; dirty = false; }
      if (moving()) going = requestAnimationFrame(f);                 // nothing is scheduled while the page is out of sight or out of focus
    });
  };

  const out = () => isMac ? knobs.elements.export.value : "still";
  const face = async () => {
    stage.classList.toggle("empty", !own); knobs.hidden = !own; drop.hidden = own; remove.hidden = !own || !!halt; tell.textContent = own ? "Drag the picture to move it." : isMac ? FIRST : FIRST_STILL;
    if (own) panel.append(note); else drop.append(note);              // the message goes wherever the visitor is looking
    if (halt) return; const pass = await authorize(out(), size), dims = pass.ok ? `${pass.width} × ${pass.height}` : ""; if (halt) return;
    fill(saveBtn, icon("down", 20), "Download ", el("span", {}, dims)); saveBtn.setAttribute("aria-label", `Download as a ${isMac ? "wallpaper" : "picture"}, ${dims.replace("×", "by")}`);
  };

  /* load the drawing engine the first time it's needed */
  const wake = async () => {
    try { lab ??= await import("./bits.js"); await lab.ready(); } catch (e) { console.warn(e); report("engine_load_failed"); lab = undefined; say("That part of the page didn't load. Check your connection and try again."); return false; }
    try { size = isMac ? lab.screenSize() : lab.stillSize(); bits ??= new lab.Bits(cv); return true; }
    catch (e) { console.warn(e); report("webgl_unavailable"); say("This browser can't draw this. Try it in Chrome or Safari on your Mac."); return false; }
  };
  this.start = async () => {
    face(); if (!note.hasChildNodes()) say(PRIVACY);
    if (!bits) {
      if (!await wake()) return;
      if (!blank) { const c = document.createElement("canvas"); c.width = 64; c.height = 40; c.getContext("2d").fillRect(0, 0, 64, 40); blank = lab.read(c, 64, 40); }
      pic ??= blank;                                                 // with no picture yet, only the rain falls
      bits.picture(pic); bits.note(o.note); face();
    }
    if (open()) this.fit();
  };
  /* a graphics driver can drop the canvas at any time. Rebuild it rather than leave a blank */
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); bits = undefined; });
  cv.addEventListener("webglcontextrestored", () => { if (open()) this.start(); });

  /* ---- a picture comes in. guard.js decides whether it's safe to open ---- */
  const take = async f => {
    if (!f || halt || taking) return; taking = true; let img;
    try {
      if (!open()) await go("make"); say("Checking your picture…");
      const found = await inspect(f); img = await decode(f, found); if (!bits && !await wake()) return;
      say("Reading the light in your picture…"); await new Promise(r => setTimeout(r, 40));
      pic = lab.read(img, img.naturalWidth, img.naturalHeight); own = true; name = safeName(f.name);
      Object.assign(o, { zoom: 1, x: .5, y: .5 }); knobs.elements.zoom.value = 0; bits.picture(pic); face(); turn(); say(PRIVACY); this.fit();
    } catch (e) { const code = e instanceof Rejected ? e.code : "decode_failed"; report(code); say(REASONS[code]); }
    finally { img?.removeAttribute("src"); file.value = ""; taking = false; }
  };
  file.onchange = () => take(file.files[0]);
  /* back to an empty frame. The sliders stay where they were, so the next picture starts from the same look */
  remove.onclick = () => { if (halt || !own) return; own = false; pic = blank; name = ""; Object.assign(o, { zoom: 1, x: .5, y: .5 }); knobs.elements.zoom.value = 0; bits?.picture(pic); turn(); face(); say(PRIVACY); this.fit(); file.focus({ preventScroll: true }); };
  $("back").onclick = () => go("");
  addEventListener("paste", e => { const f = [...e.clipboardData?.files ?? []][0]; if (f) { e.preventDefault(); take(f); } });
  const hasFile = e => [...e.dataTransfer?.types ?? []].includes("Files"); let over;
  addEventListener("dragover", e => { if (!hasFile(e)) return; e.preventDefault(); stage.classList.add("dropping"); clearTimeout(over); over = setTimeout(() => stage.classList.remove("dropping"), 180); });
  addEventListener("drop", e => { if (!hasFile(e)) return; e.preventDefault(); stage.classList.remove("dropping"); take(e.dataTransfer.files[0]); });

  /* ---- sliders and switches ---- */
  const turn = () => {
    const e = knobs.elements; o.motion = e.motion.value; o.colour = !!e.colour.value; o.rows = Math.round(230 * (60 / 230) ** (e.size.value / 100)); o.light = e.light.value / 85; o.depth = e.depth.value / 60; o.letters = !!e.letters.value; e.note.disabled = o.letters; o.zoom = 2 ** (e.zoom.value / 100);
    const words = safeNote(e.note.value); if (o.note !== words) { o.note = words; bits?.note(words); }
    for (const r of knobs.querySelectorAll("[type=range]")) { r.style.setProperty("--p", (r.value - r.min) / (r.max - r.min) * 100 + "%"); r.nextElementSibling.value = r.name === "size" ? Math.round(size[1] / o.rows) + " px" : r.name === "zoom" ? Math.round(o.zoom * 100) + "%" : (r.name === "light" && r.value > 0 ? "+" : "") + r.value; }
  };
  knobs.addEventListener("input", e => { turn(); if (e.target.name === "export") return face(); this.fit(); });
  knobs.addEventListener("submit", e => e.preventDefault());
  /* drag to place, pinch to zoom */
  let hold; cv.onpointerdown = e => { if (!own || e.button) return; hold = [e.clientX, e.clientY, o.x, o.y]; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!hold) return; const lim = v => Math.min(1.2, Math.max(-.2, v)); o.x = lim(hold[2] + (e.clientX - hold[0]) / (cv.k * size[0])); o.y = lim(hold[3] + (e.clientY - hold[1]) / (cv.k * size[1])); dirty = true; this.tick(); };
  cv.onpointerup = cv.onpointercancel = () => hold = null;
  cv.addEventListener("wheel", e => { if (!own || !e.ctrlKey) return; e.preventDefault(); const z = knobs.elements.zoom; z.value = +z.value - e.deltaY * 1.2; turn(); dirty = true; this.tick(); }, { passive: false });

  /* ---- saving. One path for every kind of export: ask, make, hand over ---- */
  const progress = p => { saveBtn.style.setProperty("--done", p * 100 + "%"); saveBtn.textContent = `Drawing ${Math.round(p * 100)}%`; };
  saveBtn.onclick = async () => {
    if (halt) return; halt = new AbortController(); const { signal } = halt;
    remove.hidden = true; stop.hidden = false; saveBtn.classList.add("busy"); progress(0);
    try {
      const pass = await authorize(out(), size);                       // the one gate. See exports.js
      if (!pass.ok) { say(pass.reason === "locked" ? "That size isn't free. Try another one." : "That size isn't available."); return; }
      let blob, title;
      if (pass.kind === "still") { say("Drawing your picture…"); blob = await lab.still(pic, { ...o }, pass.width, pass.height, Math.max(0, last) / lab.FRAMES); title = `${name} - Tilde.png`; }
      else {
        say("Keep this page open while it draws every frame."); const c = await lab.plan(pass.width, pass.height);
        if (!c) { report("encoder_unavailable"); say("This browser can't save video. Open this page in Chrome or Safari on your Mac."); return; }
        blob = await lab.save(pic, { ...o }, c, { progress, signal }); title = `${name} - Tilde.mp4`;
      }
      const how = await hand(blob, title, { share: !isMac && navigator.maxTouchPoints > 1 });
      if (how === "closed") say(PRIVACY); else if (isMac) say("It's in your downloads. ", el("a", { className: "link", href: "#how" }, "See how to set it"), "."); else say(how === "shared" ? "Saved it? Set it from your wallpaper settings." : "It's in your downloads. Set it from your wallpaper settings.");
      if (isMac) sha256(blob).then(h => addOwn(title, h)).catch(() => {});
    } catch (e) {
      if (e?.name === "AbortError") say(PRIVACY); else { console.warn(e); report("export_failed"); say("That didn't save. Try again, or make the digits bigger."); }
    } finally { halt = null; saveBtn.classList.remove("busy"); stop.hidden = true; face(); dirty = true; this.tick(); }
  };
  stop.onclick = () => halt?.abort();
}
