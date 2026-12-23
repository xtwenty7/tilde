/**
 * Runs the real site, under the real Worker and the real headers, in a real Chrome.
 *   npm run test:browser          needs Google Chrome. Set CHROME=/path/to/chrome if it isn't found.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile, mkdir, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { deflateSync, crc32 } from "node:zlib";

const root = new URL("..", import.meta.url).pathname, OUT = root + "test/out/", PORT = 8799, U = `http://127.0.0.1:${PORT}`;
const chrome = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => p && existsSync(p)); assert.ok(chrome, "Chrome not found. Set CHROME=/path/to/chrome");
await rm(OUT, { recursive: true, force: true }); await mkdir(OUT, { recursive: true });
const wd = spawn(process.execPath, [root + "node_modules/wrangler/bin/wrangler.js", "dev", "--port", PORT, "--ip", "127.0.0.1"], { cwd: root, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" } }); let log = ""; wd.stdout.on("data", d => log += d); wd.stderr.on("data", d => log += d);
for (let i = 0; i < 120 && !log.includes("Ready on"); i++) await new Promise(r => setTimeout(r, 500)); assert.ok(log.includes("Ready on"), log.slice(-2000));

const b = await chromium.launch({ executablePath: chrome, args: ["--no-sandbox", "--no-proxy-server", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const DEV = { mac: ["MacIntel", "macOS", 0], iphone: ["iPhone", null, 5], ipad: ["MacIntel", null, 5], windows: ["Win32", "Windows", 0] }; let failed = 0;
const wait = (p, f, a) => p.waitForFunction(f, a, { timeout: 90000 });
async function page(dev, opts = {}) {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, ...opts }), p = await c.newPage(); p.bad = []; p.sent = [];
  p.on("console", m => /Content Security Policy|TrustedHTML|Trusted Type/i.test(m.text()) && p.bad.push(m.text())); p.on("pageerror", e => p.bad.push("error: " + e.message)); p.on("request", r => p.sent.push(r)); p.on("dialog", d => { p.bad.push("dialog: " + d.message()); d.dismiss(); });
  await p.addInitScript(([a, d, n]) => { Object.defineProperty(navigator, "platform", { get: () => a }); Object.defineProperty(navigator, "userAgentData", { get: () => d ? { platform: d } : undefined }); Object.defineProperty(navigator, "maxTouchPoints", { get: () => n }); addEventListener("securitypolicyviolation", e => console.error("Content Security Policy", e.violatedDirective, e.blockedURI, e.sample)); }, DEV[dev]);
  return p;
}
const it = async (name, f) => { try { const x = await f(); console.log("ok   " + name + (x ? `  (${x})` : "")); } catch (e) { failed++; console.log("FAIL " + name + "\n     " + String(e.stack ?? e).split("\n").slice(0, 6).join("\n     ")); } };
const said = p => p.locator("#say").textContent(), fix = n => root + "test/fixtures/" + n;
const chunk = (k, d) => { const x = Buffer.alloc(12 + d.length); x.writeUInt32BE(d.length); x.write(k, 4, "latin1"); d.copy(x, 8); x.writeUInt32BE(crc32(x.subarray(4, 8 + d.length)), 8 + d.length); return x; };
const png = (w, h, data) => { const i = Buffer.alloc(13); i.writeUInt32BE(w); i.writeUInt32BE(h, 4); i[8] = 1; return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", i), chunk("IDAT", data ?? deflateSync(Buffer.alloc(h * (1 + Math.ceil(w / 8))))), chunk("IEND", Buffer.alloc(0))]); };
const pick = async (p, file, until) => { await p.evaluate(() => { document.getElementById("say").textContent = ""; }); await p.setInputFiles("#file", file); await wait(p, s => new RegExp(s).test(document.getElementById("say").textContent), until); if (until === DONE) { await p.click("#develop"); await wait(p, () => !knobs.hidden && !develop.disabled); } };
const DONE = "stays on this device";
const size = async (p, name) => { if (!await p.evaluate(() => extra.open)) await p.click("#extra summary"); await p.locator("#sizes label", { hasText: name }).click(); };

await it("every scene opens and offers its own file, and nothing breaks the policy", async () => {
  const p = await page("mac"); await p.goto(U); await p.waitForTimeout(500);
  for (const b of await p.locator(".pick").all()) { await b.click({ force: true }); const h = await p.locator("[aria-expanded=true]+.more .get").getAttribute("href"); assert.equal((await p.request.head(U + "/" + h)).status(), 200, h); await wait(p, () => film.currentTime > 0); }
  assert.equal(await p.locator(".pick").count(), 8); assert.ok(p.sent.every(r => r.url().startsWith(U) || r.url().startsWith("blob:"))); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("a downloaded wallpaper matches the checksum shown on the page", async () => {
  const p = await page("mac"); await p.goto(U + "/#dead-stare"); const [d] = await Promise.all([p.waitForEvent("download"), p.click("[aria-expanded=true]+.more .get")]); assert.equal(d.suggestedFilename(), "Dead Stare - Tilde.mp4");
  const sum = createHash("sha256").update(await readFile(await d.path())).digest("hex"); await p.click("#sums summary"); assert.equal(await p.locator("#prints li", { hasText: "Dead Stare" }).locator(".hash").textContent(), sum); await p.context().close(); return sum.slice(0, 16) + "…";
});

await it("PROOF: hidden details in a photo don't reach the saved wallpaper", async () => {
  const p = await page("mac"), marks = /CANARY|Exif\0\0|http:\/\/ns\.adobe|xmpmeta|GPSL(?:at|ong)itude|2026:12:23/, out = [];   // nothing under six letters: "GPS" alone turns up by chance in 1 video in 12
  for (const f of ["gps.jpg", "gps.png", "gps.webp"]) {
    const src = await readFile(fix(f), "latin1"), hits = src.match(/CANARY-[a-z-]+/g).length; assert.ok(hits > 7, "the test picture should be full of details");
    await p.goto(U + "/?" + f + "#make"); await pick(p, fix(f), DONE); await size(p, "Half");
    const [d] = await Promise.all([p.waitForEvent("download", { timeout: 120000 }), p.click("#save")]); await d.saveAs(OUT + f + ".mp4"); const v = await readFile(OUT + f + ".mp4");
    assert.equal(v.toString("latin1", 4, 8), "ftyp"); assert.ok(v.length > 50000, "the video is empty"); assert.ok(!marks.test(v.toString("latin1")), f); assert.ok(!marks.test(v.toString("utf16le"))); for (const box of ["udta", "meta", "uuid", "Exif"]) assert.ok(!v.subarray(0, v.indexOf("mdat")).includes(box), `${f} has a ${box} box`);
    await wait(p, () => document.getElementById("own-print")); assert.equal(await p.locator("#own-print .hash").textContent(), createHash("sha256").update(v).digest("hex")); out.push(`${f}: ${hits} in, 0 out`);
  }
  assert.deepEqual(p.bad, []); await p.context().close(); return out.join(", ");
});

await it("PROOF: the same for a still, on an iPhone", async () => {
  const p = await page("iphone", { viewport: { width: 402, height: 780 }, screen: { width: 402, height: 874 }, deviceScaleFactor: 3 }); await p.goto(U + "/#make"); await pick(p, fix("gps.jpg"), DONE); const [d] = await Promise.all([p.waitForEvent("download"), p.click("#save")]); await d.saveAs(OUT + "still.png"); const v = await readFile(OUT + "still.png");
  assert.deepEqual([v.readUInt32BE(16), v.readUInt32BE(20)], [1206, 2622]); const kinds = []; for (let at = 8; at < v.length; at += 12 + v.readUInt32BE(at)) kinds.push(v.toString("latin1", at + 4, at + 8)); assert.ok(kinds.every(k => ["IHDR", "sRGB", "gAMA", "cHRM", "sBIT", "IDAT", "IEND"].includes(k)), [...new Set(kinds)].join()); assert.ok(!v.includes("CANARY")); assert.deepEqual(p.bad, []); await p.context().close(); return d.suggestedFilename();
});

await it("bad files get a clear answer before they're opened, and only the reason is reported", async () => {
  const p = await page("mac"); let opened = 0; await p.exposeFunction("__opened", () => opened++); await p.addInitScript(() => { const o = HTMLImageElement.prototype.decode; HTMLImageElement.prototype.decode = function () { if (this.src.startsWith("blob:")) __opened(); return o.call(this); }; });
  await p.goto(U + "/#make"); await wait(p, () => !drop.hidden);
  const cases = [["a bomb: 50,000 by 50,000 in 200 bytes", { name: "CANARY-bomb.png", mimeType: "image/png", buffer: png(50000, 50000, deflateSync(Buffer.alloc(99))) }, "too big or too small"], ["a script called a photo", { name: "CANARY.jpg", mimeType: "image/jpeg", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>') }, "isn't a picture"], ["31 MB", { name: "CANARY-big.png", mimeType: "image/png", buffer: Buffer.concat([png(100, 100), Buffer.alloc(31 * 1024 * 1024)]) }, "over 30 MB"], ["nothing", { name: "CANARY-empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) }, "empty"], ["cut short", { name: "CANARY-cut.jpg", mimeType: "image/jpeg", buffer: (await readFile(fix("gps.jpg"))).subarray(0, 100) }, "damaged"]];
  for (const [what, f, answer] of cases) await pick(p, f, answer).catch(async e => { throw new Error(`${what}: page said "${await said(p)}"`); });
  assert.equal(opened, 0, "a refused file was handed to the decoder"); await p.waitForTimeout(400);
  const posts = p.sent.filter(r => r.method() !== "GET"); assert.deepEqual(posts.map(r => r.postData()), ["invalid_dimensions", "bad_magic_bytes", "file_too_large", "file_empty", "bad_header"].map(code => JSON.stringify({ v: 1, code }))); for (const r of posts) { assert.equal((await r.response()).status(), 204); assert.equal(r.url(), U + "/api/report"); }
  await pick(p, fix("gps.jpg"), DONE); assert.equal(opened, 1); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("a real 49-megapixel picture still works", async () => { const p = await page("mac"); await p.goto(U + "/#make"); const buffer = png(8064, 6048), t = Date.now(); await pick(p, { name: "big.png", mimeType: "image/png", buffer }, DONE); await p.context().close(); return `${((Date.now() - t) / 1000).toFixed(1)} s without a graphics chip`; });

await it("nasty names and words stay text", async () => {
  const p = await page("mac"); await p.goto(U + "/#make"); await pick(p, { name: '"><img src=x onerror=alert(document.domain)>.jpg', mimeType: "image/jpeg", buffer: await readFile(fix("gps.jpg")) }, DONE);
  await p.click("#extra summary"); await p.fill("[name=note]", "<img src=x onerror=alert(1)><script>alert(2)</script>"); await size(p, "Half"); const [d] = await Promise.all([p.waitForEvent("download", { timeout: 120000 }), p.click("#save")]); await wait(p, () => document.getElementById("own-print"));
  assert.equal(d.suggestedFilename(), "img src x onerror alert document domain - Tilde.mp4"); assert.equal(await p.locator("img, script:not([src])").count(), 0); assert.deepEqual(p.bad, []);
  const blocked = await p.evaluate(() => { try { document.body.insertAdjacentHTML("beforeend", "<b>x</b>"); return "allowed"; } catch (e) { return e.name; } }); assert.equal(blocked, "TypeError", "the browser itself should refuse HTML from text"); await p.context().close(); return d.suggestedFilename();
});

await it("everything stops when the tab or window isn't in use, and a save carries on", async () => {
  const p = await page("mac"); await p.addInitScript(() => { let f = true; window.__focus = on => { f = on; dispatchEvent(new Event(on ? "focus" : "blur")); }; document.hasFocus = () => f; window.__frames = 0; const d = WebGL2RenderingContext.prototype.drawArrays; WebGL2RenderingContext.prototype.drawArrays = function (...a) { window.__frames++; return d.apply(this, a); }; });
  await p.goto(U + "/#quicksilver"); await wait(p, () => film.currentTime > .3); await p.evaluate(() => __focus(false)); await wait(p, () => film.paused); const t = await p.evaluate(() => film.currentTime); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => film.currentTime), t); await p.evaluate(() => __focus(true)); await wait(p, () => !film.paused);
  await p.evaluate(() => { document.getElementById("desk").scrollIntoView(); for (let i = 0; i < 6; i++) __focus(i % 2 === 1); }); await wait(p, () => desk.currentTime > .2 && film.paused); assert.equal(await p.locator("#fname").textContent(), "Quicksilver - Tilde.mp4"); await p.evaluate(() => __focus(false)); await wait(p, () => desk.paused); await p.evaluate(() => { __focus(true); scrollTo(0, 0); }); await wait(p, () => desk.paused && !film.paused); assert.deepEqual(p.bad, []);
  await p.click("#own"); await pick(p, fix("gps.jpg"), DONE); const drawn = async () => { const a = await p.evaluate(() => __frames); await p.waitForTimeout(1500); return await p.evaluate(() => __frames) - a; }; const on = await drawn(); await p.evaluate(() => __focus(false)); await p.waitForTimeout(250); const off = await drawn(); assert.ok(on > 5, `only ${on} frames while focused`); assert.equal(off, 0);
  await size(p, "Half"); const [d] = await Promise.all([p.waitForEvent("download", { timeout: 120000 }), p.click("#save")]); assert.ok(d); assert.equal(await p.evaluate(() => document.hasFocus()), false); await p.context().close(); return `${on} frames in 1.5 s with focus, ${off} without`;
});

await it("Windows, iPad and iPhone get something they can use, and no dead ends", async () => {
  for (const [dev, o, shape] of [["windows", { viewport: { width: 1536, height: 730 } }, "wide"], ["ipad", { viewport: { width: 1180, height: 790 }, screen: { width: 1180, height: 820 } }, "wide"], ["iphone", { viewport: { width: 402, height: 780 }, screen: { width: 402, height: 874 }, deviceScaleFactor: 2 }, "tall"]]) {
    const p = await page(dev, o); await p.goto(U + "/#drift"); assert.equal(await p.locator('a[href$=".mp4"]:visible').count(), 0); const [d] = await Promise.all([p.waitForEvent("download"), p.click("[aria-expanded=true]+.more .get")]); assert.equal(d.suggestedFilename(), "Drift - Tilde.jpg"); assert.equal((await readFile(await d.path())).equals(await readFile(`${root}public/stills/drift-${shape}.jpg`)), true, dev);
    assert.ok(await p.locator(".away").isVisible()); assert.ok(await p.locator("#send").isVisible()); assert.ok(!await p.locator(".onmac").isVisible()); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, dev + " scrolls sideways"); assert.deepEqual(p.bad, []); await p.context().close();
  }
});

await it("the maker keeps working: size choice, cancel, back, letters, paused", async () => {
  const p = await page("mac"); await p.goto(U + "/#make"); await pick(p, fix("tiny.avif"), DONE); assert.match(await p.locator("#save").textContent(), /1280 × 720|1280 × 800/); await size(p, "Half"); await wait(p, () => /640 ×/.test(document.getElementById("save").textContent)); await p.locator("#knobs label", { hasText: "Letters" }).click(); await size(p, "Full");
  await p.click("#save"); await wait(p, () => /Drawing [1-9]/.test(document.getElementById("save").textContent)); await p.click("#stop"); await wait(p, () => /^Download \d/.test(document.getElementById("save").textContent)); await p.click("#back"); assert.ok(await p.locator("#own").isVisible()); assert.equal(await p.evaluate(() => location.hash), ""); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("a picture can be taken away again, and the next one starts clean", async () => {
  const p = await page("mac"); await p.goto(U + "/#make"); await wait(p, () => !drop.hidden); assert.ok(await p.locator("#drop").isVisible()); assert.ok(!await p.locator("#knobs").isVisible()); assert.ok(!await p.locator("#remove").isVisible());
  await pick(p, fix("gps.jpg"), DONE); assert.ok(!await p.locator("#drop").isVisible()); assert.ok(await p.locator("#save").isVisible()); await p.locator("[name=depth]").fill("90"); await p.click("#remove");
  assert.ok(await p.locator("#drop").isVisible()); assert.ok(!await p.locator("#save").isVisible()); assert.equal(await p.evaluate(() => file.files.length), 0); assert.ok(!await p.locator("#room").isVisible());
  await pick(p, fix("gps.jpg"), DONE); assert.ok(await p.locator("#save").isVisible(), "the same picture can be chosen again"); assert.equal(await p.locator("[name=depth]").inputValue(), "90", "the look is kept");
  await p.click("#save"); await wait(p, () => /Drawing [1-9]/.test(save.textContent)); assert.ok(!await p.locator("#remove").isVisible(), "no removing it half-way through a save"); await p.click("#stop"); await wait(p, () => /^Download \d/.test(save.textContent)); assert.ok(await p.locator("#remove").isVisible());
  await p.click("#remove"); await p.setInputFiles("#file", { name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") }); await wait(p, () => /isn't a picture/.test(document.querySelector("#drop #say")?.textContent)); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("the crop keeps the screen's shape, never leaves the picture, and decides what gets drawn", async () => {
  const p = await page("mac", { viewport: { width: 1270, height: 728 }, screen: { width: 1728, height: 1117 } }), tall = await p.context().newPage(); await tall.setContent('<canvas width="600" height="1500"></canvas>');
  /* three bands: dark, bright, dark. The frame has to find the bright one */
  const bands = Buffer.from((await tall.evaluate(() => { const v = document.querySelector("canvas"), c = v.getContext("2d"), g = c.createImageData(600, 1500); for (let i = 0; i < 9e5; i++) { const y = i / 600 | 0, x = i % 600, b = y > 1000 && y < 1400 ? 200 + 40 * Math.sin(x / 9) * Math.sin(y / 7) : 12 + 6 * Math.sin(x / 5); g.data.set([b, b, b, 255], i * 4); } c.putImageData(g, 0, 0); return v.toDataURL("image/png"); })).split(",")[1], "base64"); await tall.close();
  await p.goto(U + "/#make"); await wait(p, () => !drop.hidden); await p.setInputFiles("#file", { name: "bands.png", mimeType: "image/png", buffer: bands }); await wait(p, () => !framing.hidden); assert.ok(!await p.locator("#knobs").isVisible(), "nothing is drawn before the crop is chosen"); assert.ok(!await p.locator("#keep").isVisible());
  const at = () => p.evaluate(() => { const b = board.getBoundingClientRect(), f = frame.getBoundingClientRect(); return { x: f.x - b.x, y: f.y - b.y, w: f.width, h: f.height, W: b.width, H: b.height, X: b.x, Y: b.y }; }), good = (r, why) => { assert.ok(Math.abs(r.w / r.h - 1728 / 1118) < .02, `${why}: shape ${r.w / r.h}`); assert.ok(r.x > -.6 && r.y > -.6 && r.x + r.w < r.W + .6 && r.y + r.h < r.H + .6, `${why}: it left the picture`); return r; };
  let r = good(await at(), "to start"); assert.ok(Math.abs(r.w - r.W) < 1, "it starts with as much as fits");
  await p.mouse.move(r.X + r.x + r.w / 2, r.Y + r.y + r.h / 2); await p.mouse.down(); await p.mouse.move(r.X + 900, r.Y + 5000, { steps: 4 }); await p.mouse.up(); r = good(await at(), "dragged far away"); assert.ok(Math.abs(r.y + r.h - r.H) < 1.5);
  await p.mouse.move(r.X + r.x + 6, r.Y + r.y + 6); await p.mouse.down(); await p.mouse.move(r.X + r.x + 60, r.Y + r.y + 40, { steps: 4 }); await p.mouse.up(); let s = good(await at(), "pulled a corner"); assert.ok(s.w < r.w - 30 && Math.abs(s.y + s.h - r.y - r.h) < 1.5 && Math.abs(s.x + s.w - r.x - r.w) < 1.5, "the opposite corner stays put");
  await p.locator("#closer").fill("100"); good(await at(), "as close as it goes"); await p.locator("#closer").fill("0"); good(await at(), "all the way out"); await p.focus("#frame"); await p.keyboard.press("+"); await p.keyboard.press("ArrowLeft"); const k1 = good(await at(), "keyboard"); await p.keyboard.press("Shift+ArrowUp"); const k2 = good(await at(), "keyboard"); assert.ok(k2.y < k1.y); await p.locator("#closer").fill("0");
  await p.mouse.click(r.X + r.W / 2, r.Y + r.H * .1); await p.mouse.click(r.X + r.W / 2, r.Y + r.H * .8); r = good(await at(), "clicked"); assert.ok(Math.abs(r.y + r.h / 2 - r.H * .8) < 3, "a click brings the frame to that spot"); await p.click("#develop"); await wait(p, () => !knobs.hidden); await p.click("#motion"); await p.waitForTimeout(400);
  const light = () => p.evaluate(() => { const v = document.createElement("canvas"); v.width = 3; v.height = 3; const c = v.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(cv, 0, 0, 3, 3); return [...c.getImageData(0, 0, 3, 3).data].filter((_, i) => i % 4 === 1); });
  const lit = await light(); assert.ok(lit[3] > 12 && lit[5] > 12, `the bright band should reach both sides (${lit})`);
  await p.click("#reframe"); const back = good(await at(), "again"); assert.ok(Math.abs(back.y - r.y) < 1.5, "it remembers the last frame"); assert.ok(await p.locator("#keep").isVisible()); await p.click("#keep"); assert.ok(await p.locator("#save").isVisible());
  await p.click("#reframe"); await p.mouse.click(r.X + r.W / 2, r.Y + r.H * .2); await p.focus("#frame"); await p.keyboard.press("Enter"); await wait(p, () => !knobs.hidden); await p.waitForTimeout(400); assert.notDeepEqual(await light(), lit, "a different part gives a different wallpaper"); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("nothing pinned covers a control or a scene at any medium or wide window size", async () => {
  const sizes = [[650, 860], [690, 900], [857, 990], [900, 720], [1000, 1300], [1024, 768], [1280, 700], [1512, 860], [1728, 1000]];
  for (const [width, height] of sizes) { const p = await page("mac", { viewport: { width, height } });
    for (const hash of ["", "#evergreen", "#night-train", "#every-sea", "#dead-stare", "#make"]) { await p.goto(U + "/?" + (hash.slice(1) || "home") + hash); if (hash === "#make") { await pick(p, fix("gps.jpg"), DONE); if (width !== 857) await p.click("#extra summary"); } else await p.waitForTimeout(700);
      const bad = await p.evaluate(async () => { const out = new Set(), els = [...document.querySelectorAll("#knobs input, #extra summary, #save, #back, #remove, #reframe, .pick, [aria-expanded=true]+.more :is(.get, .also)" + (location.hash ? "" : ", h1, #own, .copy p"))]; for (let y = 0; y <= stage.offsetHeight; y += 45) { scrollTo(0, y); await new Promise(r => requestAnimationFrame(r)); for (const e of els) { const r = e.getBoundingClientRect(); if (!r.width || !e.checkVisibility()) continue; for (const f of [.15, .85]) { const Y = r.top + r.height * f; if (Y < 0 || Y > innerHeight - 1) continue; const t = document.elementFromPoint(r.left + Math.min(r.width / 2, 60), Y); if (!(t && (t === e || e.contains(t) || t.contains(e) || t.closest("label")?.contains(e)))) out.add(`${e.id || e.name || e.className} under ${t?.id || t?.className || t?.tagName}`); } } } return [...out]; });
      assert.deepEqual(bad, [], `${width} by ${height} ${hash}`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
    await p.context().close(); }
  return sizes.length + " sizes";
});

await it("pointing at an icon stops it and unrolls its card, and a click keeps it open", async () => {
  const p = await page("mac"); await p.goto(U); await wait(p, () => film.currentTime > 0); const open = () => p.evaluate(() => document.querySelector("[aria-expanded=true]")?.dataset.f ?? ""), at = async f => { const r = await p.locator(`[data-f=${f}]`).boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); }, away = () => p.mouse.move(640, 20), drift = f => p.evaluate(f => { const r = document.querySelector(`[data-f=${f}]`).parentNode.getBoundingClientRect(); return r.x + "," + r.y; }, f);
  assert.deepEqual(await p.locator(".bar button:visible, .bar a:visible").evaluateAll(l => l.map(e => e.textContent)), ["Tilde", "Hold still"], "one button at the top");
  let a = await drift("drift"); await p.waitForTimeout(600); assert.notEqual(await drift("drift"), a, "it should be floating");
  await at("drift"); await wait(p, () => document.querySelector("[data-f=drift]").getAttribute("aria-expanded") === "true"); await p.waitForTimeout(120); a = await drift("drift"); await p.waitForTimeout(600); assert.equal(await drift("drift"), a, "it should have stopped"); assert.ok(await p.locator("[data-f=drift]+.more .get").isVisible()); assert.match(await p.evaluate(() => film.poster), /drift/); await wait(p, () => film.currentTime > 0 && !film.paused);
  const far = () => p.evaluate(() => { const v = document.querySelector(".dust"), d = v.getContext("2d").getImageData(0, 0, v.width, v.height).data, i = v.closest("li").firstChild.getBoundingClientRect(), b = v.getBoundingClientRect(), k = v.width / v.clientWidth; let n = 0, sum = 0; for (let y = 0; y < v.height; y += 2) for (let x = 0; x < v.width; x += 2) { const a = d[(y * v.width + x) * 4 + 3]; sum = (sum * 31 + a) % 1e9; if (a > 70 && Math.hypot(x / k - (i.x + 38 - b.x), y / k - (i.y + 38 - b.y)) > 150) n++; } return [n, sum]; });
  await p.waitForTimeout(700); const one = await far(); assert.ok(one[0] > 40, `the first card's dust should spread past its icon (${one[0]})`); await p.waitForTimeout(200); assert.notEqual((await far())[1], one[1], "the dust should be drifting"); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector("[aria-expanded=true]+.more")).backgroundColor), "rgba(0, 0, 0, 0)", "no solid card");
  const g = await p.locator("[data-f=drift]+.more .get").boundingBox(); await p.mouse.move(g.x + 20, g.y + 20, { steps: 8 }); await p.waitForTimeout(500); assert.equal(await open(), "drift", "the pointer can travel to the button"); await away(); await wait(p, () => !document.querySelector("[aria-expanded=true]")); assert.match(await p.evaluate(() => film.poster), /walk/); assert.equal(await p.evaluate(() => location.hash), "");
  await at("quicksilver"); await p.waitForTimeout(250); await at("dead-stare"); await wait(p, () => document.querySelector("[data-f=dead-stare]").getAttribute("aria-expanded") === "true"); assert.equal(await p.locator("[aria-expanded=true]").count(), 1); assert.ok(!p.sent.some(r => r.url().endsWith("previews/quicksilver.mp4")), "a glance shouldn't download a clip");
  await p.locator("[data-f=dead-stare]").click(); await away(); await p.waitForTimeout(600); assert.equal(await open(), "dead-stare", "a click keeps it open"); assert.equal(await p.evaluate(() => location.hash), "#dead-stare"); await p.click("[aria-expanded=true]+.more .also"); assert.ok(await p.locator("#alone").isVisible()); assert.deepEqual(await p.evaluate(() => [lens.clientWidth, lens.clientHeight]), [1280, 800]); await p.keyboard.press("Escape"); assert.ok(!await p.locator("#alone").isVisible()); assert.equal(await open(), "dead-stare"); await p.keyboard.press("Escape"); assert.equal(await open(), "");
  await p.locator("[data-f=evergreen]").focus(); await p.keyboard.press("Enter"); assert.equal(await open(), "evergreen", "works from the keyboard"); await p.mouse.click(640, 500); await wait(p, () => !document.querySelector("[aria-expanded=true]"));
  await p.click("#motion"); assert.equal(await p.locator("#motion").textContent(), "Carry on"); await p.waitForTimeout(120); a = await drift("drift"); await p.waitForTimeout(500); assert.equal(await drift("drift"), a); assert.ok(await p.evaluate(() => film.paused)); await at("drift"); await p.waitForTimeout(500); const cold = await far(); assert.ok(cold[0] > 40, "held still, the dust is there"); await p.waitForTimeout(400); assert.equal((await far())[1], cold[1], "and it doesn't move"); await p.click("#motion"); await wait(p, () => !film.paused); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("the live endpoint refuses the wrong things and slows down a flood", async () => {
  const send = (o = {}) => fetch(U + "/api/report", { method: "POST", body: '{"v":1,"code":"file_empty"}', ...o, headers: { "Content-Type": "application/json", Origin: U, "User-Agent": "CANARY-agent", ...o.headers } }).then(r => r.status);
  await new Promise(r => setTimeout(r, 61000)); assert.equal(await send({ headers: { Origin: "https://evil.example" } }), 403); assert.equal(await send({ body: "x".repeat(5000) }), 413); assert.equal(await send({ body: '{"v":1,"code":"CANARY"}' }), 400); assert.equal(await send(), 204);
  const all = []; for (let i = 0; i < 30; i++) all.push(await send()); assert.ok(all.includes(429)); assert.equal(all.at(-1), 429); return `${all.filter(s => s === 204).length} accepted, ${all.filter(s => s === 429).length} refused`;
});

await it("the log has reasons in it and nothing else", async () => {
  const lines = [...log.matchAll(/\{"t":"[^\n]*?"\}/g)].map(m => JSON.parse(m[0])); assert.ok(lines.length > 8, log.slice(-1500)); for (const l of lines) assert.deepEqual(Object.keys(l), ["t", "level", "event", "code"]); assert.ok(!/CANARY|127\.0\.0\.1:\d+.*agent/i.test(log)); return [...new Set(lines.map(l => `${l.event}:${l.code}`))].join(", ");
});

await b.close(); wd.kill(); console.log(failed ? `\n${failed} failed` : "\nAll good"); process.exit(failed ? 1 : 0);
