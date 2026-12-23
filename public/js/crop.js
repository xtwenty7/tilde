/**
 * The crop. A wallpaper has to be the shape of the screen, so the visitor picks which part of the picture that is.
 * The frame keeps the screen's shape, never leaves the picture, and works by mouse, touch or keyboard.
 */
import { $, el } from "./dom.js";

const KEEP = 3600;                                                              // the longest side held in memory. Plenty for a tight crop
const blank = (w, h) => el("canvas", { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

/** Copy the picture onto a canvas. A logo on plain paper gets more paper, so it can fill the screen's shape without being cut. */
export function lay(img, ratio) {
  const k = Math.min(1, KEEP / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
  const small = blank(Math.min(w, 200), Math.min(h, 200)), s = small.getContext("2d", { willReadFrequently: true }); s.drawImage(img, 0, 0, small.width, small.height);
  const { data, width: W, height: H } = s.getImageData(0, 0, small.width, small.height), edge = [];
  for (let x = 0; x < W; x++) edge.push(x, (H - 1) * W + x); for (let y = 0; y < H; y++) edge.push(y * W, y * W + W - 1);
  const clear = edge.filter(i => data[i * 4 + 3] < 12).length > edge.length * .97, mean = [0, 1, 2].map(c => edge.reduce((a, i) => a + data[i * 4 + c], 0) / edge.length);
  const plain = clear || edge.filter(i => data[i * 4 + 3] > 250 && Math.hypot(...mean.map((m, c) => data[i * 4 + c] - m)) < 12).length > edge.length * .985;
  const pw = plain ? Math.max(w, Math.round(h * ratio)) : w, ph = plain ? Math.max(h, Math.round(w / ratio)) : h, out = blank(pw, ph), c = out.getContext("2d"); c.imageSmoothingQuality = "high";
  if (plain && !clear) { c.fillStyle = `rgb(${mean.map(Math.round)})`; c.fillRect(0, 0, pw, ph); }
  c.drawImage(img, Math.round((pw - w) / 2), Math.round((ph - h) / 2), w, h); return out;
}

export function Crop({ done }) {
  const room = $("room"), board = $("board"), shot = $("shot"), frame = $("frame"), closer = $("closer");
  let photo, ratio = 1.5, box, k = 1, live = false; const clamp = (v, a, b) => Math.min(Math.max(a, b), Math.max(a, v));
  const most = () => Math.min(photo.width, photo.height * ratio), least = () => Math.min(most(), Math.max(most() / 6, 48));

  const show = () => {
    const w = box.w * k, h = w / ratio; for (const [n, v] of [["left", box.x * k], ["top", box.y * k], ["width", w], ["height", h]]) frame.style.setProperty(n, v.toFixed(2) + "px");
    const range = Math.log(most() / least()); closer.disabled = range < .01; closer.value = range < .01 ? 0 : Math.round(Math.log(most() / box.w) / range * 100); closer.style.setProperty("--p", closer.value + "%"); closer.nextElementSibling.value = Math.round(most() / box.w * 100) + "%";
  };
  const put = (x, y, w = box.w) => { w = clamp(w, least(), most()); box = { w, x: clamp(x, 0, photo.width - w), y: clamp(y, 0, photo.height - w / ratio) }; show(); };
  const size = (w, cx = box.x + box.w / 2, cy = box.y + box.w / ratio / 2) => { w = clamp(w, least(), most()); put(cx - w / 2, cy - w / ratio / 2, w); };

  /** Show this picture. Starts with as much of it as fits, a little above the middle of a tall one, where faces tend to be. */
  this.open = (canvas, shape, was) => {
    photo = canvas; ratio = shape; const w = most(); box = was ?? { w, x: (photo.width - w) / 2, y: (photo.height - w / ratio) * (photo.height > photo.width ? .36 : .5) }; live = true; this.fit();
  };
  this.close = () => { live = false; };
  this.forget = () => { live = false; photo = undefined; shot.width = shot.height = 1; };
  this.fit = () => {
    if (!live || !photo || !room.clientWidth) return; const pad = room.clientWidth < 620 ? 14 : 26; k = Math.min((room.clientWidth - 2 * pad) / photo.width, (room.clientHeight - 2 * pad) / photo.height); if (!(k > 0)) return;
    const w = photo.width * k, h = photo.height * k, d = Math.min(2, devicePixelRatio || 1); board.style.width = `${w}px`; board.style.height = `${h}px`;
    shot.width = Math.max(1, Math.round(w * d)); shot.height = Math.max(1, Math.round(h * d)); const c = shot.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(photo, 0, 0, shot.width, shot.height); show();
  };
  this.box = () => ({ ...box });
  /** The chosen part, at the screen's shape exactly. */
  this.cut = () => { const w = Math.round(Math.min(box.w, 1600 * Math.min(1, ratio))), h = Math.round(w / ratio), out = blank(w, h), c = out.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(photo, box.x, box.y, box.w, box.w / ratio, 0, 0, w, h); return out; };

  /* drag inside to move, a corner to resize, or press anywhere else to bring the frame there */
  let hold; const spot = e => { const r = board.getBoundingClientRect(); return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
  board.addEventListener("pointerdown", e => {
    if (e.button || !photo) return; e.preventDefault(); frame.focus({ preventScroll: true }); const [x, y] = spot(e), c = e.target.dataset.c; if (!frame.contains(e.target)) put(x - box.w / 2, y - box.w / ratio / 2);
    hold = { x, y, box: { ...box }, c }; board.setPointerCapture(e.pointerId); board.classList.add("held");
  });
  board.addEventListener("pointermove", e => {
    if (!hold) return; const [x, y] = spot(e), b = hold.box; if (!hold.c) return put(b.x + x - hold.x, b.y + y - hold.y);
    /* the opposite corner stays where it is */
    const left = hold.c.includes("w"), up = hold.c.includes("n"), fx = left ? b.x + b.w : b.x, fy = up ? b.y + b.w / ratio : b.y, reach = Math.min(left ? fx : photo.width - fx, (up ? fy : photo.height - fy) * ratio);
    const w = clamp(Math.max((left ? fx - x : x - fx), (up ? fy - y : y - fy) * ratio), least(), reach); put(left ? fx - w : fx, up ? fy - w / ratio : fy, w);
  });
  for (const n of ["pointerup", "pointercancel"]) board.addEventListener(n, () => { hold = undefined; board.classList.remove("held"); });
  board.addEventListener("wheel", e => { if (!photo || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); size(box.w * 2 ** (e.deltaY / 240)); }, { passive: false });
  board.addEventListener("dblclick", () => done());
  frame.addEventListener("keydown", e => {
    const s = box.w * (e.shiftKey ? .1 : .02), go = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    if (go) put(box.x + go[0], box.y + go[1]); else if (e.key === "+" || e.key === "=") size(box.w / 1.06); else if (e.key === "-") size(box.w * 1.06); else if (e.key === "Enter") done(); else return; e.preventDefault();
  });
  /* the focus ring is for people using the keyboard */
  addEventListener("pointerdown", () => board.classList.add("mouse"), true); addEventListener("keydown", () => board.classList.remove("mouse"), true);
  closer.addEventListener("input", () => size(most() / (most() / least()) ** (closer.value / 100)));
}
