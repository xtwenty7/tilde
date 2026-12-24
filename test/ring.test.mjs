import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pose, N } from "../public/js/ring.js";
import { SCENES } from "../public/js/scenes.js";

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
  const b = await readFile(new URL("../public/models/hand.bin", import.meta.url)), v = b.readUInt32LE(0), n = b.readUInt32LE(4); assert.equal(b.length, 8 + v * 14 + n * 2); assert.equal(n % 3, 0); for (let i = 0; i < n; i++) assert.ok(b.readUInt16LE(8 + v * 14 + i * 2) < v);
});
