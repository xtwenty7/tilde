/** "Snap your own": make your own wallpaper. Everything happens on this page: the picture is never sent anywhere. */
import { $, el, fill, icon } from "./dom.js";
import { isMac } from "./env.js";
import { inspect, decode, safeName, safeNote, Rejected, REASONS } from "./guard.js";
import { authorize } from "./exports.js";
import { report } from "./report.js";
import { hand } from "./files.js";
import { Crop, lay } from "./crop.js";

const PRIVACY = "Your picture stays on this device. It's never uploaded.";
const FIRST = "Any photo turns into moving digits. Adjust it until you like it, then download it as a wallpaper.";
const FIRST_STILL = "Any photo turns into digits. Adjust it until you like it, then download it as a still. On a Mac it downloads as a moving wallpaper.";

export function Maker({ go, open, moving }) {
  const stage = $("stage"), panel = $("maker"), cv = $("cv"), knobs = $("knobs"), saveBtn = $("save"), stop = $("stop"), drop = $("drop"), remove = $("remove"), file = $("file"), tell = $("tell"), note = $("say"), view = $("view"), wbar = $("wbar"), wname = $("wname"), title = $("mtitle"), room = $("room"), framing = $("framing"), hint = $("hint"), reframe = $("reframe"), develop = $("develop"), keep = $("keep");
  if (!isMac) $("sizes").remove(); if (navigator.maxTouchPoints > 1) { $("droptitle").textContent = "Choose a picture"; $("dropsub").textContent = "Tap to open your photos"; }
  const say = (...t) => { note.classList.remove("bad"); fill(note, ...t); }, oops = t => { fill(note, el("span", {}, t)); note.classList.add("bad"); };
  const o = { zoom: 1.002, x: .5, y: .5, rows: 150, light: 0, depth: 1, letters: false, motion: "rain", colour: false, note: "" };
  let lab, bits, pic, photo, box, aim = false, name = "", halt = null, taking = false, dirty = true, last = -1, going = 0, size = [3456, 2234];

  this.reveal = on => { panel.hidden = !on; if (on) return; drop.hidden = view.hidden = room.hidden = wbar.hidden = true; halt?.abort(); };

  /* show the whole wallpaper, as large as its window allows */
  this.fit = () => {
    if (aim) return crop.fit(); if (!pic || !view.clientWidth) return; const pad = view.clientWidth < 620 ? 10 : 18, k = Math.max(.02, Math.min((view.clientWidth - 2 * pad) / size[0], (view.clientHeight - 2 * pad) / size[1])), s = Math.min(1, k * Math.min(2, devicePixelRatio)); cv.k = k;
    cv.style.width = `${Math.round(size[0] * k)}px`; cv.style.height = `${Math.round(size[1] * k)}px`;
    if (bits) { bits.size(...size, o.rows, Math.round(size[0] * s), Math.round(size[1] * s)); dirty = true; this.tick(); }
  };
  this.tick = () => {
    if (going) return;
    going = requestAnimationFrame(function f(t) {
      going = 0; if (!open() || !bits || !pic || aim) return;
      const n = moving() ? Math.floor(t / 1000 * lab.FPS) % lab.FRAMES : Math.max(0, last);
      if (!halt && (n !== last || dirty)) { bits.draw(n / lab.FRAMES, o); last = n; dirty = false; }
      if (moving()) going = requestAnimationFrame(f);                 // nothing is scheduled while the page is out of sight or out of focus
    });
  };

  const out = () => isMac ? knobs.elements.export.value : "still";
  const face = async () => {
    stage.classList.toggle("empty", !photo); stage.classList.toggle("aiming", aim); wbar.hidden = !photo; drop.hidden = !!photo; room.hidden = framing.hidden = !aim; knobs.hidden = view.hidden = !pic || aim; remove.hidden = !!halt; reframe.hidden = !pic || aim || !!halt; keep.hidden = !pic; hint.textContent = aim ? "Drag the frame" : ""; tell.textContent = isMac ? FIRST : FIRST_STILL; wname.textContent = name; title.textContent = aim ? "Frame it" : photo ? "Make it yours" : "Snap your own";
    if (photo) panel.append(note); else drop.append(note);              // the message goes wherever the visitor is looking
    if (halt) return; const pass = await authorize(out(), size), dims = pass.ok ? `${pass.width} × ${pass.height}` : ""; if (halt) return;
    fill(saveBtn, icon("down", 20), "Download ", el("span", {}, dims)); saveBtn.setAttribute("aria-label", `Download as a ${isMac ? "wallpaper" : "picture"}, ${dims.replace("×", "by")}`);
  };

  /* load the drawing engine the first time it's needed */
  const wake = async () => {
    try { lab ??= await import("./bits.js"); await lab.ready(); } catch (e) { console.warn(e); report("engine_load_failed"); lab = undefined; oops("That part of the page didn't load. Check your connection and try again."); return false; }
    try { size = isMac ? lab.screenSize() : lab.stillSize(); bits ??= new lab.Bits(cv); return true; }
    catch (e) { console.warn(e); report("webgl_unavailable"); oops("This browser can't draw this. Try it in Chrome or Safari on your Mac."); return false; }
  };
  this.start = async () => {
    face(); if (!note.hasChildNodes()) say(PRIVACY);
    if (!bits) {
      if (!await wake()) return;
      if (pic) bits.picture(pic); bits.note(o.note); face();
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
      photo = lay(img, size[0] / size[1]); pic = box = undefined; name = safeName(f.name); aim = true; face(); say(PRIVACY); crop.open(photo, size[0] / size[1]);
    } catch (e) { const code = e instanceof Rejected ? e.code : "decode_failed"; report(code); oops(REASONS[code]); }
    finally { img?.removeAttribute("src"); file.value = ""; taking = false; }
  };
  file.onchange = () => take(file.files[0]);
  /* ---- the crop. Nothing is drawn until the visitor has said which part they want ---- */
  const accept = async () => {
    if (!aim || taking) return; taking = true;
    try {
      say("Reading the light in your picture…"); develop.disabled = true; await new Promise(r => setTimeout(r, 40)); if (!bits && !await wake()) return;
      const part = crop.cut(); pic = lab.read(part, part.width, part.height); box = crop.box(); crop.close(); aim = false; bits.picture(pic); face(); turn(); say(PRIVACY); this.fit();
    } catch (e) { console.warn(e); report("decode_failed"); oops(REASONS.decode_failed); } finally { taking = develop.disabled = false; }
  };
  const crop = new Crop({ done: accept }); develop.onclick = accept;
  reframe.onclick = () => { if (halt || !photo) return; aim = true; face(); crop.open(photo, size[0] / size[1], box); $("frame").focus({ preventScroll: true }); };
  keep.onclick = () => { if (!pic) return; aim = false; crop.close(); face(); this.fit(); };
  /* back to an empty frame. The sliders stay where they were, so the next picture starts from the same look */
  remove.onclick = () => { if (halt || taking || !photo) return; aim = false; pic = photo = box = undefined; crop.forget(); name = ""; face(); say(PRIVACY); file.focus({ preventScroll: true }); };
  $("back").onclick = () => go("");
  addEventListener("paste", e => { const f = [...e.clipboardData?.files ?? []][0]; if (f) { e.preventDefault(); take(f); } });
  const hasFile = e => [...e.dataTransfer?.types ?? []].includes("Files"); let over;
  addEventListener("dragover", e => { if (!hasFile(e)) return; e.preventDefault(); stage.classList.add("dropping"); clearTimeout(over); over = setTimeout(() => stage.classList.remove("dropping"), 180); });
  addEventListener("drop", e => { if (!hasFile(e)) return; e.preventDefault(); stage.classList.remove("dropping"); take(e.dataTransfer.files[0]); });

  /* ---- sliders and switches ---- */
  const turn = () => {
    const e = knobs.elements; o.motion = e.motion.value; o.colour = !!e.colour.value; o.rows = Math.round(230 * (60 / 230) ** (e.size.value / 100)); o.light = e.light.value / 85; o.depth = e.depth.value / 60; o.letters = !!e.letters.value; e.note.disabled = o.letters;
    const words = safeNote(e.note.value); if (o.note !== words) { o.note = words; bits?.note(words); }
    for (const r of knobs.querySelectorAll("[type=range]")) { r.style.setProperty("--p", (r.value - r.min) / (r.max - r.min) * 100 + "%"); r.nextElementSibling.value = r.name === "size" ? Math.round(size[1] / o.rows) + " px" : (r.name === "light" && r.value > 0 ? "+" : "") + r.value; }
  };
  knobs.addEventListener("input", e => { turn(); if (e.target.name === "export") return face(); this.fit(); });
  knobs.addEventListener("submit", e => e.preventDefault());
  /* ---- saving. One path for every kind of export: ask, make, hand over ---- */
  const progress = p => { saveBtn.style.setProperty("--done", p * 100 + "%"); saveBtn.textContent = `Drawing ${Math.round(p * 100)}%`; };
  saveBtn.onclick = async () => {
    if (halt) return; halt = new AbortController(); const { signal } = halt;
    remove.hidden = true; stop.hidden = false; saveBtn.classList.add("busy"); progress(0);
    try {
      const pass = await authorize(out(), size);                       // the one gate. See exports.js
      if (!pass.ok) { oops(pass.reason === "locked" ? "That size isn't free. Try another one." : "That size isn't available."); return; }
      let blob, title;
      if (pass.kind === "still") { say("Drawing your picture…"); blob = await lab.still(pic, { ...o }, pass.width, pass.height, Math.max(0, last) / lab.FRAMES); title = `${name} - Tilde.png`; }
      else {
        say("Keep this page open while it draws every frame."); const c = await lab.plan(pass.width, pass.height);
        if (!c) { report("encoder_unavailable"); oops("This browser can't save video. Open this page in Chrome or Safari on your Mac."); return; }
        blob = await lab.save(pic, { ...o }, c, { progress, signal }); title = `${name} - Tilde.mp4`;
      }
      const how = await hand(blob, title, { share: !isMac && navigator.maxTouchPoints > 1 });
      if (how === "closed") say(PRIVACY); else if (isMac) say("It's in your downloads. Drop it on the ~ to hang it. ", el("a", { className: "link", href: "#how" }, "No ~ yet?")); else say(how === "shared" ? "Saved it? Set it from your wallpaper settings." : "It's in your downloads. Set it from your wallpaper settings.");
    } catch (e) {
      if (e?.name === "AbortError") say(PRIVACY); else { console.warn(e); report("export_failed"); oops("That didn't save. Try again, or make the digits bigger."); }
    } finally { halt = null; saveBtn.classList.remove("busy"); stop.hidden = true; face(); dirty = true; this.tick(); }
  };
  stop.onclick = () => halt?.abort();
}
