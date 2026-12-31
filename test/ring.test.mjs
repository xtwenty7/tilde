import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pose, N } from "../public/js/ring.js";
import { SCENES } from "../public/js/scenes.js";
import { hold, lines, snapping, BONES } from "../public/js/fingers.js";

const LAP = 2 * Math.PI, dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

test("the ring has one tile for every wallpaper, and a full turn ends where it began", () => {
  assert.equal(N, SCENES.length); const a = pose({ aspect: 1.55, turn: .3 }), b = pose({ aspect: 1.55, turn: .3 + LAP }); a.tiles.forEach((t, i) => { for (const k of ["x", "y", "w", "h", "far"]) assert.ok(Math.abs(t[k] - b.tiles[i][k]) < 1e-9, `${i} ${k}`); });
  for (let i = 0; i < N; i++) { const c = pose({ aspect: 1.55, turn: .3 + LAP / N }).tiles[i], d = a.tiles[(i + 1) % N]; assert.ok(Math.abs(c.x - d.x) < 1e-9 && Math.abs(c.y - d.y) < 1e-9); }
});
test("tiles keep their shape, and the one you open turns to face you", () => {
  for (let turn = 0; turn < LAP; turn += .37) for (const t of pose({ aspect: 1.9, turn }).tiles) { for (const v of [t.u, t.v, t.n]) assert.ok(Math.abs(dot(v, v) - 1) < 1e-9); assert.ok(Math.abs(dot(t.u, t.v)) + Math.abs(dot(t.u, t.n)) + Math.abs(dot(t.v, t.n)) < 1e-9); }
  for (let i = 0; i < N; i++) { const { eye, tiles } = pose({ aspect: 1.9, turn: 1, pulls: Array.from({ length: N }, (_, k) => +(k === i)) }), t = tiles[i], d = eye.map((v, k) => v - t.c[k]), l = Math.hypot(...d); assert.ok(dot(t.n, d) / l > .97, `tile ${i} should face the viewer`); assert.ok(t.v[1] > .9, "and stand upright"); }
});
test("the front tile is where the page thinks it is", () => {
  const p = pose({ aspect: 1.9, turn: 0 }); for (let i = 0; i < N; i++) { const q = pose({ aspect: 1.9, turn: p.front - i / N * LAP }).tiles; assert.equal(q.indexOf(q.reduce((a, b) => b.far < a.far ? b : a)), i); }
});
test("the hand model is whole", async () => {
  const b = await readFile(new URL("../public/models/hand.bin", import.meta.url)), v = b.readUInt32LE(0), n = b.readUInt32LE(4); assert.equal(b.length, 8 + v * 24 + n * 2); assert.equal(n % 3, 0); for (let i = 0; i < n; i++) assert.ok(b.readUInt16LE(8 + v * 24 + i * 2) < v);
  for (let i = 0; i < v; i++) { const at = 8 + i * 24; for (let k = 0; k < 4; k++) assert.ok(b[at + 16 + k] < BONES); assert.equal(b[at + 20] + b[at + 21] + b[at + 22] + b[at + 23], 255, "the four bones share each corner out completely"); }
});
test("bones turn but never stretch, in every pose", () => {
  for (const pose of [{}, { press: 1 }, { press: 1, snap: .4 }, { press: 1, snap: 1.1 }, { life: 2 }]) { const m = hold(pose); assert.equal(m.length, BONES * 16); for (let i = 0; i < BONES; i++) { const col = k => [...m.slice(i * 16 + k * 4, i * 16 + k * 4 + 3)]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) assert.ok(Math.abs(dot(col(a), col(b)) - +(a === b)) < 1e-5); } }
});
test("ready, the middle finger is out by the thumb. Snapped, it's down in the palm, and the wallpaper's hand loops", () => {
  const tips = o => lines(hold(o)).slice(-5).map(l => l[1]), gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), [thumb, , middle] = tips({}), [thumb2, , middle2] = tips({ press: 1, snap: 1 });
  assert.ok(gap(thumb, middle) < .30, `thumb and finger touch (${gap(thumb, middle)})`); assert.ok(gap(thumb2, middle2) > .45, `and part (${gap(thumb2, middle2)})`); const a = hold({ life: .8 }), b = hold({ life: .8 + LAP }); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-5));
});
test("a snap squeezes, lets go in a blink, and always arrives", () => {
  assert.deepEqual([snapping(0).press, snapping(0).snap, snapping(0).wave, snapping(0).flash], [0, 0, 0, 0]); assert.equal(snapping(.17).snap, 0); assert.ok(snapping(.17).press === 1); assert.ok(snapping(.23).snap >= .99, "the finger lands within a sixteenth of a second"); assert.equal(snapping(.9).wave, 1); assert.ok(Math.abs(snapping(3).snap - 1) < 1e-3); for (let t = 0, w = 0; t < 2; t += .01) { const s = snapping(t); assert.ok(s.wave >= w && s.snap < 1.2); w = s.wave; }
});
test("glass is flat in the middle, bends inwards at the rim, and the two sides match", async () => {
  const { bend } = await import("../public/js/glass.js"), w = 120, h = 44, m = bend(w, h, 22, 18), at = (x, y) => [m[(y * w + x) * 4] - 127.5, m[(y * w + x) * 4 + 1] - 127.5];
  assert.equal(m.length, w * h * 4); for (const v of at(60, 22)) assert.ok(Math.abs(v) <= 1.5, "nothing moves in the middle");
  assert.ok(at(1, 22)[0] > 40 && at(w - 2, 22)[0] < -40, "the left edge shows what's to its right, and the right edge what's to its left"); assert.ok(at(60, 0)[1] > 40 && at(60, h - 1)[1] < -40);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = at(x, y), b = at(w - 1 - x, h - 1 - y); assert.ok(Math.abs(a[0] + b[0]) <= 1.01 && Math.abs(a[1] + b[1]) <= 1.01); }
});

test("a very wide, short window can't ask the graphics card for a picture it can't hold", async () => {
  const code = await readFile(new URL("../public/js/ring.js", import.meta.url), "utf8"), some = code.match(/const some = \(most, least, part\) => \{.*?\};/)?.[0]; assert.ok(some, "the sum has moved");
  const sizes = (W, H) => new Function("W", "H", `${some} return [some(420, 260, .34), some(600, 320, .52)];`)(W, H);
  assert.deepEqual(sizes(1440, 900), [[490, 306], [749, 468]], "an ordinary window is as it was"); assert.deepEqual(sizes(5000, 600), [[2167, 260], [2667, 320]]);
  for (const [W, H] of [[3000, 50], [5000, 50], [7680, 20], [10000, 1]]) for (const [w, h] of sizes(W, H)) assert.ok(w <= 4096 && w >= 2 && h >= 2 && h <= 600, `${W} by ${H} asks for ${w} by ${h}`);
});
