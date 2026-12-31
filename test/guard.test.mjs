import test from "node:test";
import assert from "node:assert/strict";
import { deflateSync, crc32 } from "node:zlib";
import { readFile } from "node:fs/promises";
import { inspect, sniff, checkSize, safeName, safeNote, Rejected, REASONS, LIMITS } from "../public/js/guard.js";

const fix = async n => new Uint8Array(await readFile(new URL(`fixtures/${n}`, import.meta.url)));
const says = code => e => e instanceof Rejected && e.code === code;
const chunk = (kind, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(kind, 4, "latin1"); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
export const png = (w, h, depth = 1, colour = 0) => { const i = Buffer.alloc(13); i.writeUInt32BE(w >>> 0); i.writeUInt32BE(h >>> 0, 4); i[8] = depth; i[9] = colour; return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", i), chunk("IDAT", deflateSync(Buffer.alloc(64))), chunk("IEND", Buffer.alloc(0))]); };

test("reads the true type and size of every kind it accepts", async () => {   // tiny.heic is 64 by 40 inside a padded 64 by 64 block. The guard counts the block, because that's what gets decoded
  for (const [f, type, w, h] of [["gps.jpg", "image/jpeg", 640, 400], ["progressive.jpg", "image/jpeg", 64, 40], ["gps.png", "image/png", 640, 400], ["gps.webp", "image/webp", 640, 400], ["lossy.webp", "image/webp", 64, 40], ["lossless.webp", "image/webp", 64, 40], ["alpha.webp", "image/webp", 64, 40], ["tiny.heic", "image/heic", 64, 64], ["tiny.avif", "image/avif", 64, 40], ["grid.heic", "image/heic", 1100, 700]])
    assert.deepEqual(await inspect(new Blob([await fix(f)])), { type, width: w, height: h }, f);
});

test("goes by the bytes, not the name or the claimed type", async () => {
  const jpg = await fix("gps.jpg");
  assert.equal((await inspect(new File([jpg], "holiday.png", { type: "image/svg+xml" }))).type, "image/jpeg");
  for (const [what, bytes] of [["svg", '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'], ["html", "<!doctype html><script>alert(1)</script>"], ["gif", "GIF89a\x01\0\x01\0"], ["pdf", "%PDF-1.7"], ["zip", "PK\x03\x04"], ["bmp", "BM000000"], ["tiff", "II*\0"], ["mp4", "\0\0\0\x18ftypisom\0\0\0\0isom"], ["an animated avif", "\0\0\0\x2cftypavis\0\0\0\0avifavismsf1iso8mif1miafMA1B"], ["one that hides it", "\0\0\0\x1cftypavif\0\0\0\0mif1avis"], ["exe", "MZ\x90\0"], ["almost a jpeg", "\xff\xd8"], ["one byte", "x"]])
    await assert.rejects(inspect(new File([Buffer.from(bytes, "latin1")], "cat.jpg", { type: "image/jpeg" })), says("bad_magic_bytes"), what);
});

test("refuses empty and oversized files without reading them", async () => {
  await assert.rejects(inspect(new Blob([])), says("file_empty")); await assert.rejects(inspect(null), says("file_empty"));
  let read = 0; const huge = { size: LIMITS.maxBytes + 1, slice() { read++; throw new Error("should not be read"); } };
  await assert.rejects(inspect(huge), says("file_too_large")); assert.equal(read, 0);
});

test("refuses decompression bombs from the header alone", async () => {
  for (const [w, h] of [[50000, 50000], [12001, 100], [100, 12001], [8000, 8000], [0, 100], [100, 0], [15, 15], [0xffffffff, 0xffffffff]]) await assert.rejects(inspect(new Blob([png(w, h)])), says("invalid_dimensions"), `${w}x${h}`);
  const jpg = Buffer.from(await fix("gps.jpg")); let at = 2; while (jpg[at + 1] < 0xc0 || jpg[at + 1] > 0xc2) at += 2 + jpg.readUInt16BE(at + 2);
  jpg.writeUInt16BE(65535, at + 5); jpg.writeUInt16BE(65535, at + 7); await assert.rejects(inspect(new Blob([jpg])), says("invalid_dimensions"));
  const webp = Buffer.from(await fix("alpha.webp")); webp.fill(0xff, 24, 30); await assert.rejects(inspect(new Blob([webp])), says("invalid_dimensions"));
  const heic = Buffer.from(await fix("tiny.heic")), i = heic.indexOf("ispe"); heic.writeUInt32BE(60000, i + 8); heic.writeUInt32BE(60000, i + 12); await assert.rejects(inspect(new Blob([heic])), says("invalid_dimensions"));
});

test("accepts a 48-megapixel phone photo and stops just past the limit", () => {
  checkSize(8064, 6048); checkSize(12000, 4166); assert.throws(() => checkSize(12000, 4167), says("invalid_dimensions")); assert.throws(() => checkSize(NaN, 10), says("invalid_dimensions"));
});

test("a header built to loop for ever runs out of turns", async () => {
  const loop = Buffer.concat([Buffer.from([0xff, 0xd8]), ...Array(5000).fill(Buffer.from([0xff, 0xe0, 0, 2]))]); await assert.rejects(inspect(new Blob([loop])), says("bad_header"));
  const pad = Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(5000, 0xff)]); await assert.rejects(inspect(new Blob([pad])), says("bad_header"));
});

test("20,000 damaged files: always a clean yes or no, never a crash", async () => {
  let seed = 7; const rnd = n => (seed = Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9 | 0, (seed >>> 0) % n);
  const all = await Promise.all(["gps.jpg", "progressive.jpg", "gps.png", "lossy.webp", "lossless.webp", "alpha.webp", "tiny.heic", "tiny.avif", "grid.heic"].map(fix)); let yes = 0, no = 0;
  for (let i = 0; i < 20000; i++) {
    const b = Uint8Array.from(all[i % all.length].subarray(0, 2048)); for (let k = 1 + rnd(6); k--;) b[rnd(Math.min(b.length, 420))] = rnd(256);
    try { const r = await inspect(new Blob([rnd(3) ? b : b.subarray(0, rnd(b.length))])); checkSize(r.width, r.height); yes++; } catch (e) { assert.ok(e instanceof Rejected && Object.hasOwn(REASONS, e.code), String(e?.stack ?? e)); no++; }
  }
  assert.ok(yes > 100 && no > 1000, `${yes} yes, ${no} no`);
});

test("names and words are reduced to something harmless", () => {
  assert.equal(safeName('"><img src=x onerror=alert(1)>.png'), "img src x onerror alert 1"); assert.equal(safeName("../../etc/passwd"), "My wallpaper"); assert.equal(safeName("IMG_0042.HEIC"), "IMG_0042"); assert.equal(safeName(""), "My wallpaper");
  assert.equal(safeName("夜の猫.jpg"), "夜の猫"); assert.equal(safeName("a\u202Egpj.exe"), "a gpj"); assert.ok(safeName("x".repeat(500) + ".png").length <= LIMITS.maxName);
  assert.equal(safeNote("  hi\u0000\u202E there\n"), "hi  there"); assert.equal([...safeNote("🌙".repeat(400))].length, LIMITS.maxNote);
});

test("reads HEIC and AVIF files that write their box sizes the unusual ways, and refuses the ones that lie", async () => {
  const avif = Buffer.from(await fix("tiny.avif")), metaAt = avif.indexOf("meta") - 4;
  const ftyp = avif.subarray(0, metaAt), rest = avif.subarray(metaAt);
  const free64 = Buffer.alloc(24); free64.writeUInt32BE(1, 0); free64.write("free", 4, "latin1"); free64.writeBigUInt64BE(24n, 8);
  assert.deepEqual(await inspect(new Blob([Buffer.concat([ftyp, free64, rest])])), { type: "image/avif", width: 64, height: 40 });
  const eofMeta = Buffer.from(rest.subarray(0, rest.readUInt32BE(0))); eofMeta.writeUInt32BE(0, 0);
  assert.deepEqual(await inspect(new Blob([Buffer.concat([ftyp, eofMeta])])), { type: "image/avif", width: 64, height: 40 });
  const meta = rest.subarray(0, rest.readUInt32BE(0)), meta64 = Buffer.concat([Buffer.alloc(16), meta.subarray(8)]); meta64.writeUInt32BE(1, 0); meta64.write("meta", 4, "latin1"); meta64.writeBigUInt64BE(BigInt(meta64.length), 8);
  assert.deepEqual(await inspect(new Blob([Buffer.concat([ftyp, meta64, rest.subarray(meta.length)])])), { type: "image/avif", width: 64, height: 40 });
  for (const lie of [0n, 8n, 15n, 10_000_000n, 2n ** 53n + 1n, 2n ** 64n - 1n]) { const box = Buffer.from(free64); box.writeBigUInt64BE(lie, 8); await assert.rejects(inspect(new Blob([Buffer.concat([ftyp, box, rest])])), says("bad_header"), `a box that says it's ${lie} bytes`); }
  await assert.rejects(inspect(new Blob([Buffer.concat([ftyp, free64.subarray(0, 12)])])), says("bad_header"), "cut off inside the long size");
});

/* neigh sayer's review of 1.7, findings 1 and 2: both of these used to get in */
test("reads the whole list of names, and every size, before letting a HEIC or AVIF in", async () => {
  const box = (kind, ...parts) => { const body = Buffer.concat(parts.map(p => Buffer.from(p, "latin1"))), head = Buffer.alloc(8); head.writeUInt32BE(body.length + 8, 0); head.write(kind, 4, "latin1"); return Buffer.concat([head, body]); };
  const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b.toString("latin1"); }, zero = u32(0), ispe = (w, h) => box("ispe", zero, u32(w), u32(h)).toString("latin1");
  const meta = (...sizes) => box("meta", zero, box("iprp", box("ipco", ...sizes.map(s => ispe(...s))).toString("latin1")).toString("latin1")), names = (first, ...more) => box("ftyp", first, zero, ...more);
  const file = (...parts) => inspect(new Blob([Buffer.concat(parts)])), other = Array(12).fill("ab00");
  assert.equal((await file(names("avif", ...other, "mif1"), meta([1000, 1000]))).width, 1000, "a long list by itself is fine");
  await assert.rejects(file(names("avif", "avis"), meta([1000, 1000])), says("bad_magic_bytes"), "an animation");
  await assert.rejects(file(names("avif", ...other, "avis"), meta([1000, 1000])), says("bad_magic_bytes"), "an animation that says so after the first 64 bytes");
  await assert.rejects(file(names("avif", ...Array(LIMITS.maxNamesBytes / 4).fill("ab00"), "avis"), meta([1000, 1000])), says("bad_header"), "a list nobody needs");
  const cut = names("avif", ...other); cut.writeUInt32BE(500, 0); await assert.rejects(file(cut), says("bad_header"), "a list that's longer than the file");
  assert.deepEqual(await file(names("heic", "mif1"), meta([512, 512], [4032, 3024], [320, 240])), { type: "image/heic", width: 4032, height: 3024 }, "tiles, the whole picture and a small one, like an iPhone's");
  for (const sizes of [[[1000, 1000], [15000, 10]], [[15000, 10], [1000, 1000]], [[1000, 1000], [10, 15000]]]) await assert.rejects(file(names("avif", "mif1"), meta(...sizes)), says("invalid_dimensions"), `one size too many: ${sizes.join(" and ")}`);
});

/* neigh sayer's review of 1.8.5, finding 1: the first two used to get in. The rest have to go on getting in, because phones make them */
test("walks a HEIC or AVIF to the end: no films, no second set of sizes, and a phone's extras do no harm", async () => {
  const box = (kind, ...parts) => { const body = Buffer.concat(parts.map(p => Buffer.from(p, "latin1"))), head = Buffer.alloc(8); head.writeUInt32BE(body.length + 8, 0); head.write(kind, 4, "latin1"); return Buffer.concat([head, body]); };
  const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b.toString("latin1"); }, zero = u32(0), meta = (w, h) => box("meta", zero, box("iprp", box("ipco", box("ispe", zero, u32(w), u32(h)).toString("latin1")).toString("latin1")).toString("latin1"));
  const names = (first, ...more) => box("ftyp", first, zero, ...more), file = (...parts) => inspect(new Blob([Buffer.concat(parts)])), data = box("mdat", "x".repeat(40)), film = box("moov", "y".repeat(40));
  for (const kind of ["heic", "avif", "mif1"]) for (const parts of [[film, meta(1000, 1000), data], [meta(1000, 1000), film, data], [meta(1000, 1000), data, film]]) await assert.rejects(file(names(kind, "mif1", "heic", "msf1"), ...parts), says("bad_magic_bytes"), `${kind} with a film in it`);
  for (const second of [meta(20000, 20000), meta(10, 10)]) await assert.rejects(file(names("avif", "mif1"), meta(1000, 1000), data, second), says("bad_header"), "sizes given twice");
  await assert.rejects(file(names("avif"), meta(1000, 1000), ...Array(80).fill(box("free"))), says("bad_header"), "more parts than anyone needs");
  const ok = { type: "image/heic", width: 4032, height: 3024 }, photo = [names("heic", "mif1", "msf1"), meta(4032, 3024), data];
  assert.deepEqual(await file(...photo), ok, "it says it could be a film, and isn't");
  assert.deepEqual(await file(...photo, box("mpvd", names("mp42"), film)), ok, "a moving photo, the usual way");
  assert.deepEqual(await file(...photo, names("mp42"), film), ok, "a moving photo with the clip stuck on the end");
  for (const extra of ["SEFH\0\0\0\x01notes from the phone SEFT", "\0".repeat(50), "\0\0\0\x01mdat", "abc", u32(9e8) + "junk" + "z".repeat(20)]) assert.deepEqual(await file(...photo, Buffer.from(extra, "latin1")), ok, "something else on the end");
});

test("sniff copes with anything", () => { for (let n = 0; n < 40; n++) assert.equal(sniff(new Uint8Array(n)), null); });
