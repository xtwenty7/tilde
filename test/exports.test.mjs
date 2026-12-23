import test from "node:test";
import assert from "node:assert/strict";
import { EXPORTS, authorize } from "../public/js/exports.js";

test("everything is free today", async () => { for (const id of Object.keys(EXPORTS)) assert.equal((await authorize(id, [3456, 2234])).ok, true, id); });
test("sizes come out even, which the encoder needs", async () => { assert.deepEqual(await authorize("video-full", [3456, 2234]), { ok: true, id: "video-full", kind: "video", width: 3456, height: 2234 }); const h = await authorize("video-half", [2560, 1662]); assert.deepEqual([h.width, h.height], [1280, 832]); });
test("one word is enough to lock an export, and a paid plan opens it again", async () => {
  const catalogue = { ...EXPORTS, "video-full": { ...EXPORTS["video-full"], access: "plus" } };
  assert.deepEqual(await authorize("video-full", [3456, 2234], { catalogue }), { ok: false, reason: "locked" });
  assert.equal((await authorize("video-half", [3456, 2234], { catalogue })).ok, true);
  assert.equal((await authorize("video-full", [3456, 2234], { catalogue, check: async plan => plan === "plus" })).ok, true);
});
test("made-up exports are refused", async () => { for (const id of ["", "8k", "constructor", "__proto__", undefined]) assert.deepEqual(await authorize(id, [100, 100]), { ok: false, reason: "unknown_export" }); });
