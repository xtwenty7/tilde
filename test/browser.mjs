/**
 * Runs the real site, under the real Worker and the real headers, in a real Chrome.
 *   npm run test:browser          needs Google Chrome. Set CHROME=/path/to/chrome if it isn't found.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile, mkdir, rm } from "node:fs/promises";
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
  await p.addInitScript(() => { window.__clip = () => ["grand", "sharp", "film"].map(i => document.getElementById(i)).find(v => v.src && (v.id === "film" || v.classList.contains("on"))); });   // whichever clip is showing
  await p.addInitScript(([a, d, n]) => { Object.defineProperty(navigator, "platform", { get: () => a }); Object.defineProperty(navigator, "userAgentData", { get: () => d ? { platform: d } : undefined }); Object.defineProperty(navigator, "maxTouchPoints", { get: () => n }); addEventListener("securitypolicyviolation", e => console.error("Content Security Policy", e.violatedDirective, e.blockedURI, e.sample)); }, DEV[dev]);
  return p;
}
const it = async (name, f) => { if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return; try { const x = await f(); console.log("ok   " + name + (x ? `  (${x})` : "")); } catch (e) { failed++; console.log("FAIL " + name + "\n     " + String(e.stack ?? e).split("\n").slice(0, 6).join("\n     ")); } };
const said = p => p.locator("#say").textContent(), fix = n => root + "test/fixtures/" + n;
const chunk = (k, d) => { const x = Buffer.alloc(12 + d.length); x.writeUInt32BE(d.length); x.write(k, 4, "latin1"); d.copy(x, 8); x.writeUInt32BE(crc32(x.subarray(4, 8 + d.length)), 8 + d.length); return x; };
const png = (w, h, data) => { const i = Buffer.alloc(13); i.writeUInt32BE(w); i.writeUInt32BE(h, 4); i[8] = 1; return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", i), chunk("IDAT", data ?? deflateSync(Buffer.alloc(h * (1 + Math.ceil(w / 8))))), chunk("IEND", Buffer.alloc(0))]); };
const pick = async (p, file, until) => { await p.evaluate(() => { document.getElementById("say").textContent = ""; }); await p.setInputFiles("#file", file); await wait(p, s => new RegExp(s).test(document.getElementById("say").textContent), until); if (until === DONE) { await p.click("#develop"); await wait(p, () => !knobs.hidden && !develop.disabled); } };
const DONE = "stays on this device";
const size = async (p, name) => { if (!await p.evaluate(() => extra.open)) await p.click("#extra summary"); await p.locator("#sizes label", { hasText: name }).click(); };

await it("every scene opens and plays, and nothing breaks the policy", async () => {
  const p = await page("mac"); await p.goto(U); await p.waitForTimeout(500);
  for (const b of await p.locator(".pick").all()) { await b.evaluate(e => e.click()); await wait(p, f => still.innerHTML.includes(f) && __clip()?.currentTime > 0, await b.getAttribute("data-f")); assert.equal((await p.request.head(U + `/previews/peek-${await b.getAttribute("data-f")}.webp`)).status(), 200); }
  assert.equal(await p.locator(".pick").count(), 8); assert.ok(p.sent.every(r => r.url().startsWith(U) || r.url().startsWith("blob:"))); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("on a slow connection, no wallpaper is ever shown under another one's name", async () => {
  const p = await page("mac"), held = [], asked = []; let shut = true;
  await p.route(/previews\/(?!tiny-|peek-).*\.(webp|mp4)$/, r => { const f = r.request().url().split("/").pop(); asked.push(f); if (shut && !f.includes("last-light")) held.push(r); else r.continue(); }); const stopped = []; p.on("requestfailed", r => { if (!r.url().startsWith("blob:")) stopped.push(r.url().split("/").pop()); });
  await p.goto(U + "/#last-light"); await wait(p, () => sharp.currentTime > 0 && sharp.classList.contains("on"));                                       // the black hole is up and running
  for (const f of ["deep-pulse", "slow-ride", "no-stops"]) {
    await p.evaluate(f => { document.querySelector(`.pick[data-f=${f}]`).click(); }, f); await wait(p, f => still.innerHTML.includes("tiny-" + f) && still.querySelector("img").naturalWidth > 0, f);
    assert.deepEqual(await p.evaluate(() => [film.src, sharp.src, sharp.classList.contains("on"), film.poster, still.querySelectorAll("img").length, /last-light/.test(plate.innerHTML)]), ["", "", false, "", 2, false], f); await p.waitForTimeout(200); assert.ok(asked.includes(`light-${f}.mp4`)); assert.ok(!asked.includes(`${f}.mp4`), "the sharp one waits for the light one");
  }
  await p.waitForTimeout(200); assert.deepEqual(stopped, [], "what has been started is left to finish");
  shut = false; for (const r of held) await r.continue().catch(() => {}); await wait(p, () => sharp.classList.contains("on") && film.paused && !sharp.paused && still.querySelector(".here")); assert.ok(!asked.includes("deep-pulse.mp4") && !asked.includes("slow-ride.mp4"), "nobody stayed for those");
  await p.locator("#screen").scrollIntoViewIfNeeded(); await p.locator("#eight [data-s=rich-soil]").hover(); assert.match(await p.evaluate(() => peek.src), /peek-rich-soil/); assert.equal(await p.locator("#peek").count(), 1); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("a sharp screen gets the sharp still and the sharp clip, and a slow line a lighter one", async () => {
  const plain = await readFile(root + "public/previews/slow-ride.mp4"), visit = async (o, slow) => {
    const p = await page("mac", o); await p.addInitScript(() => { HTMLMediaElement.prototype.canPlayType = () => "probably"; }); await p.route("**/previews/big-*.mp4", r => r.fulfill({ status: 200, contentType: "video/mp4", body: plain }));
    if (slow) { const c = await p.context().newCDPSession(p); await c.send("Network.enable"); await c.send("Network.emulateNetworkConditions", { offline: false, latency: 20, downloadThroughput: 5e5, uploadThroughput: 5e5 }); }
    await p.goto(U + "/#slow-ride"); await wait(p, () => still.querySelector(".here")); if (!slow) await wait(p, () => __clip()?.currentTime > 0); else await p.waitForTimeout(700); if (o.viewport?.width === 390) await wait(p, () => sharp.classList.contains("on"));
    const asked = [...new Set(p.sent.map(r => r.url().split("/").pop()).filter(n => /slow-ride\.(mp4|webp)$/.test(n) && !/^(tiny|peek)/.test(n)))]; assert.deepEqual(p.bad, []); await p.context().close(); return asked.filter(n => o.viewport?.width === 390 || !n.startsWith("light-")).join(" ");         // the light one may fill the wait on a computer too. That has a test of its own, next
  };
  assert.equal(await visit({ deviceScaleFactor: 2 }), "big-slow-ride.webp big-slow-ride.mp4", "a retina screen: the sharp still, then the sharp clip"); assert.equal(await visit({ deviceScaleFactor: 2 }, true), "big-slow-ride.webp slow-ride.mp4", "a slow line gets a lighter clip");
  assert.equal(await visit({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 }), "light-slow-ride.mp4 slow-ride.webp slow-ride.mp4", "a phone starts light");
});

await it("what you open moves soon, even while the sharp clip is still on its way, and nothing jumps when it comes", async () => {
  const p = await page("mac"); await p.route("**/previews/tree-run.mp4", async r => { await new Promise(d => setTimeout(d, 7000)); r.continue(); }); await p.goto(U + "/"); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector(".pick[data-f=tree-run]").click());
  await wait(p, () => film.currentTime > .3 && !film.paused && !sharp.classList.contains("on")); await wait(p, () => sharp.classList.contains("on") && !sharp.paused); const apart = await p.evaluate(() => Math.abs(sharp.currentTime - film.currentTime)); assert.ok(apart < 1, `they're ${apart} s apart`); assert.ok(await p.evaluate(() => film.paused)); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("clicking through all eight in a hurry drops nothing, asks for nothing twice, and has two sharp clips on their way at most", async () => {
  const p = await page("mac"), names = ["tree-run", "slow-ride", "deep-pulse", "fully-charged", "rich-soil", "look-closer", "last-light", "no-stops"], asked = [], dropped = []; let on = 0, most = 0; p.on("requestfailed", r => { if (!r.url().startsWith("blob:")) dropped.push(r.url()); });
  await p.route(/previews\/(light-)?[a-z-]+\.mp4$/, async r => { const f = r.request().url().split("/").pop(), sharp = !f.startsWith("light-"); asked.push(f); if (sharp) most = Math.max(most, ++on); await new Promise(d => setTimeout(d, sharp ? 2500 : 60)); await r.continue().catch(() => {}); if (sharp) on--; });
  await p.goto(U + "/"); await p.waitForTimeout(500); for (const f of [...names, ...names]) { await p.evaluate(f => document.querySelector(`.pick[data-f=${f}]`).click(), f); await p.waitForTimeout(500); }
  await wait(p, () => document.querySelector(".pick[aria-expanded=true]")?.dataset.f === "no-stops" && sharp.classList.contains("on") && !sharp.paused); assert.deepEqual(dropped, []); assert.equal(new Set(asked).size, asked.length, asked.join(" ")); assert.ok(most <= 2, `${most} at once`); assert.deepEqual(p.bad, []); await p.context().close(); return `${asked.length} asked for, ${most} sharp at once`;
});

await it("a cube that drifts under a still mouse doesn't take over a wallpaper you've picked. A mouse that moves does", async () => {
  const p = await page("mac"); await p.goto(U + "/"); await p.waitForTimeout(500); const on = () => p.evaluate(() => document.querySelector(".pick[aria-expanded=true]")?.dataset.f), at = (f, t, x) => p.evaluate(([f, t, x]) => document.querySelector(`li:has([data-f=${f}])`).dispatchEvent(new PointerEvent(t, { bubbles: t === "pointermove", pointerType: "mouse", clientX: x, clientY: 400 })), [f, t, x]);
  await at("tree-run", "pointermove", 300); await p.evaluate(() => document.querySelector(".pick[data-f=tree-run]").click()); await at("tree-run", "pointerleave", 300); await at("no-stops", "pointerenter", 300); await p.waitForTimeout(900); assert.equal(await on(), "tree-run"); await at("no-stops", "pointermove", 304); await wait(p, () => document.querySelector(".pick[aria-expanded=true]")?.dataset.f === "no-stops"); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("on an ordinary screen the sharpest clip is for a wallpaper you've picked, and joins in where the last one was", async () => {
  const p = await page("mac"), asked = []; await p.addInitScript(() => { HTMLMediaElement.prototype.canPlayType = () => "probably"; });   // this Chrome may not have the codec, so hand it one it can play
  const plain = await readFile(root + "public/previews/slow-ride.mp4"); await p.route("**/previews/big-*.mp4", r => { asked.push(r.request().url().split("/").pop()); return r.fulfill({ status: 200, contentType: "video/mp4", body: plain }); });
  await p.goto(U); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector("li:has([data-f=slow-ride])").dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }))); await wait(p, () => sharp.classList.contains("on") && sharp.currentTime > .5); await p.waitForTimeout(500); assert.deepEqual(asked, [], "looking isn't picking"); const t = await p.evaluate(() => sharp.currentTime);
  await p.evaluate(() => document.querySelector(".pick[data-f=slow-ride]").click()); await wait(p, () => grand.classList.contains("on") && !grand.paused); assert.deepEqual(asked, ["big-slow-ride.mp4"]); assert.ok(await p.evaluate(() => sharp.paused && film.paused && Math.abs(grand.currentTime - sharp.currentTime) < 1.5)); assert.ok(await p.evaluate(() => grand.currentTime) >= t);
  await p.evaluate(() => document.querySelector(".pick[data-f=slow-ride]+.more .two").click()); assert.ok(await p.locator("#alone").isVisible()); await p.keyboard.press("Escape"); await p.evaluate(() => document.querySelector(".pick[data-f=deep-pulse]").click()); await p.waitForTimeout(50); await wait(p, () => grand.classList.contains("on")); assert.deepEqual(asked, ["big-slow-ride.mp4", "big-deep-pulse.mp4"]);
  assert.deepEqual(p.bad, []); await p.context().close();
});

await it("the menu drawn on the page works like the real one", async () => {
  const p = await page("mac"); await p.goto(U); await p.locator("#screen").scrollIntoViewIfNeeded(); const says = async () => [await p.locator("#pname").innerText(), await p.locator("#pstate").innerText()].join(", "), tile = f => p.locator(`#eight [data-s=${f}]`), on = () => p.evaluate(() => [...document.querySelectorAll("#eight [aria-pressed=true]")].map(b => b.dataset.s).join());
  await wait(p, () => desk.currentTime > .1); assert.equal(await p.locator("#eight button").count(), 8); assert.equal(await says(), "last light, on your wall"); await tile("deep-pulse").hover(); assert.equal(await says(), "deep pulse, click to hang it"); assert.match(await p.evaluate(() => peek.src), /peek-deep-pulse/); assert.equal(await on(), "last-light", "looking isn't hanging");
  for (const b of await p.locator("#eight button, #feet button").all()) { await b.hover(); const gap = await p.evaluate(() => { const at = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }; return pstate.textContent ? at(pstate).left - at(pname).right : 99; }); assert.ok(gap >= 5, `${await says()}: the two run into each other (${gap})`); }
  await tile("deep-pulse").click(); assert.ok(await p.evaluate(() => document.getElementById("screen").classList.contains("shut")), "it should blink"); await wait(p, () => !document.getElementById("screen").classList.contains("shut") && desk.poster.includes("deep-pulse") && desk.currentTime > .1); assert.equal(await on(), "deep-pulse"); await p.mouse.move(5, 5); assert.equal(await says(), "deep pulse, on your wall");
  await p.hover("#plogin"); assert.equal(await says(), "when i log in, on", "no words on the round ones, so pointing at one says it"); await p.click("#plock"); assert.equal(await says(), "on the lock screen, on"); assert.equal(await p.locator("#feet button").evaluateAll(l => l.map(b => b.innerText.trim() + "|" + b.getAttribute("aria-label").toLowerCase()).join()), "|there when i log in,|alive on the lock screen,|take it down,|quit", "signs to look at, words to hear"); assert.equal(await p.locator(".peek #phold").getAttribute("aria-label"), "Hold still", "that one is on the picture");
  await p.click("#phold"); assert.equal((await says()).split(",")[0], "carry on"); assert.ok(await p.evaluate(() => desk.paused)); await p.mouse.move(5, 5); assert.equal(await says(), "deep pulse, holding still"); await p.click("#phold"); await wait(p, () => !desk.paused);
  for (const f of ["no-stops", "rich-soil", "slow-ride"]) await tile(f).click(); await wait(p, () => !document.getElementById("screen").classList.contains("shut") && desk.poster.includes("slow-ride") && !desk.paused); assert.equal(await on(), "slow-ride", "the last of three quick clicks wins");
  await p.click("#pdown"); await wait(p, () => desk.classList.contains("bare") && desk.paused); await p.mouse.move(5, 5); assert.equal(await says(), "nothing up yet, pick one"); assert.ok(await p.locator("#phold").isDisabled()); await tile("fully-charged").focus(); await p.keyboard.press("Enter"); await wait(p, () => !desk.classList.contains("bare") && desk.poster.includes("fully-charged")); await p.click("#pquit"); assert.ok(await p.locator("#pane").isHidden(), "quit shuts the menu"); await wait(p, () => desk.classList.contains("bare")); await p.click("#tilde"); assert.ok(await p.locator("#pane").isVisible(), "and the ~ opens it"); await p.click(".yours"); await wait(p, () => !drop.hidden); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("the download is one app from our own GitHub page, and the page moves on to what happens next", async () => {
  const p = await page("mac"); let asked = ""; await p.context().route("https://github.com/**", r => { asked = r.request().url(); return r.fulfill({ status: 200, headers: { "content-disposition": "attachment; filename=tilde.dmg", "content-type": "application/octet-stream" }, body: "x" }); });
  await p.goto(U); const [d] = await Promise.all([p.waitForEvent("download"), p.click("#take")]); assert.equal(asked, "https://github.com/xtwenty7/tilde/releases/latest/download/tilde.dmg"); assert.equal(d.suggestedFilename(), "tilde.dmg"); assert.equal(p.url(), U + "/"); await wait(p, () => { const r = document.getElementById("steps").getBoundingClientRect(); return r.top < innerHeight * .6 && r.bottom > 200; });
  assert.equal(await p.locator('a[href$=".mp4"], a[href$=".jpg"], a[download]').count(), 0, "nothing else to download"); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("PROOF: hidden details in a photo don't reach the saved wallpaper", async () => {
  const p = await page("mac"), marks = /CANARY|Exif\0\0|http:\/\/ns\.adobe|xmpmeta|GPSL(?:at|ong)itude|2026:12:23/, out = [];   // nothing under six letters: "GPS" alone turns up by chance in 1 video in 12
  for (const f of ["gps.jpg", "gps.png", "gps.webp"]) {
    const src = await readFile(fix(f), "latin1"), hits = src.match(/CANARY-[a-z-]+/g).length; assert.ok(hits > 7, "the test picture should be full of details");
    await p.goto(U + "/?" + f + "#make"); await pick(p, fix(f), DONE); await size(p, "Half");
    const [d] = await Promise.all([p.waitForEvent("download", { timeout: 120000 }), p.click("#save")]); await d.saveAs(OUT + f + ".mp4"); const v = await readFile(OUT + f + ".mp4");
    assert.equal(v.toString("latin1", 4, 8), "ftyp"); assert.ok(v.length > 50000, "the video is empty"); assert.ok(!marks.test(v.toString("latin1")), f); assert.ok(!marks.test(v.toString("utf16le"))); for (const box of ["udta", "meta", "uuid", "Exif"]) assert.ok(!v.subarray(0, v.indexOf("mdat")).includes(box), `${f} has a ${box} box`);
    await wait(p, () => /drop it on the ~/i.test(document.getElementById("say").textContent)); out.push(`${f}: ${hits} in, 0 out`);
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
  await p.click("#extra summary"); await p.fill("[name=note]", "<img src=x onerror=alert(1)><script>alert(2)</script>"); await size(p, "Half"); const [d] = await Promise.all([p.waitForEvent("download", { timeout: 120000 }), p.click("#save")]); await wait(p, () => /drop it on the ~/i.test(document.getElementById("say").textContent));
  assert.equal(d.suggestedFilename(), "img src x onerror alert document domain - Tilde.mp4"); assert.equal(await p.locator("img:not(#peek, #under), script:not([src])").count(), 0); assert.deepEqual(p.bad, []);
  const blocked = await p.evaluate(() => { try { document.body.insertAdjacentHTML("beforeend", "<b>x</b>"); return "allowed"; } catch (e) { return e.name; } }); assert.equal(blocked, "TypeError", "the browser itself should refuse HTML from text"); await p.context().close(); return d.suggestedFilename();
});

await it("nothing crosses an open wallpaper: it ends where the highest cube begins", async () => {
  const p = await page("mac"), out = []; for (const [width, height] of [[1728, 986], [1280, 680], [900, 900]]) {
    await p.setViewportSize({ width, height }); await p.goto(U + "/?" + width + "#tree-run"); await wait(p, () => stage.classList.contains("lit") && !document.getAnimations().some(a => a.playState === "running" && a.effect.target?.id === "plate")); await p.waitForTimeout(4000);
    const [edge, top, end] = await p.evaluate(async () => { const { SCENES } = await import("/js/scenes.js"), r = plate.getBoundingClientRect(), s = SCENES.find(s => s.slug === "tree-run"); return [parseFloat(lens.style.getPropertyValue("--edge")), Math.min(...[...document.querySelectorAll(".pick")].map(b => b.getBoundingClientRect().top)), r.top + s.subject[2] * r.height]; });
    assert.ok(edge > height * .4, `edge at ${edge}`); assert.ok(top > edge - 4, `a cube at ${top} is above ${edge}, ${width} wide`); assert.ok(end < edge, `the car ends at ${end}, past ${edge}, ${width} wide`); out.push(`${width}: car ends ${end.toFixed(0)}, cubes begin ${top.toFixed(0)}`);
  } assert.deepEqual(p.bad, []); await p.context().close(); return out.join(", ");
});

await it("everything stops when the tab or window isn't in use, and a save carries on", async () => {
  const p = await page("mac"); await p.addInitScript(() => { let f = true; window.__focus = on => { f = on; dispatchEvent(new Event(on ? "focus" : "blur")); }; document.hasFocus = () => f; window.__frames = 0; const d = WebGL2RenderingContext.prototype.drawArrays; WebGL2RenderingContext.prototype.drawArrays = function (...a) { window.__frames++; return d.apply(this, a); }; });
  await p.goto(U); await wait(p, () => stage.classList.contains("lit")); const ring = async () => { const a = await p.evaluate(() => __frames); await p.waitForTimeout(1200); return await p.evaluate(() => __frames) - a; }; assert.ok(await ring() > 2, "the ring should be turning");
  /* stopping draws one last frame, at rest. Without a graphics chip that frame alone can take over a second, so give it time to land */
  await p.evaluate(() => __focus(false)); await p.waitForTimeout(4000); assert.equal(await ring(), 0, "the ring draws nothing without focus"); await p.evaluate(() => { __focus(true); scrollTo(0, 1e6); }); await p.waitForTimeout(4000); assert.equal(await ring(), 0, "nor when it's scrolled away");
  await p.goto(U + "/?q#last-light"); await wait(p, () => sharp.classList.contains("on") && sharp.currentTime > .3 && film.paused); await p.evaluate(() => __focus(false)); await wait(p, () => sharp.paused); const t = await p.evaluate(() => sharp.currentTime); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => sharp.currentTime), t); await p.evaluate(() => __focus(true)); await wait(p, () => !sharp.paused);
  await p.evaluate(() => { document.getElementById("desk").scrollIntoView(); for (let i = 0; i < 6; i++) __focus(i % 2 === 1); }); await wait(p, () => desk.currentTime > .2 && sharp.paused); assert.equal(await p.evaluate(() => /last-light/.test(desk.poster)), true); await p.evaluate(() => __focus(false)); await wait(p, () => desk.paused); await p.evaluate(() => { __focus(true); scrollTo(0, 0); }); await wait(p, () => desk.paused && !sharp.paused); assert.ok(await p.evaluate(() => film.paused)); assert.deepEqual(p.bad, []);
  await p.keyboard.press("Escape"); await p.click("#own"); await wait(p, () => !drop.hidden); await pick(p, fix("gps.jpg"), DONE); const drawn = async () => { const a = await p.evaluate(() => __frames); await p.waitForTimeout(1500); return await p.evaluate(() => __frames) - a; }; const on = await drawn(); await p.evaluate(() => __focus(false)); await p.waitForTimeout(250); const off = await drawn(); assert.ok(on > 5, `only ${on} frames while focused`); assert.equal(off, 0);
  await size(p, "Half"); const [d] = await Promise.all([p.waitForEvent("download", { timeout: 120000 }), p.click("#save")]); assert.ok(d); assert.equal(await p.evaluate(() => document.hasFocus()), false); await p.context().close(); return `${on} frames in 1.5 s with focus, ${off} without`;
});

await it("an iPhone that says the page has no focus still gets moving wallpapers, and they stop when the tab is hidden", async () => {
  const p = await page("iphone", { viewport: { width: 402, height: 780 }, screen: { width: 402, height: 874 }, deviceScaleFactor: 2 }); await p.addInitScript(() => { document.hasFocus = () => false; let v = "visible"; Object.defineProperty(document, "visibilityState", { get: () => v }); window.__hide = () => { v = "hidden"; document.dispatchEvent(new Event("visibilitychange")); }; });
  await p.goto(U + "/"); await p.locator("[data-f=fully-charged]").click(); await wait(p, () => __clip()?.currentTime > .3); await p.locator("#screen").scrollIntoViewIfNeeded(); await wait(p, () => desk.currentTime > .3); await p.evaluate(() => __hide()); await wait(p, () => desk.paused && [film, sharp, grand].every(v => v.paused)); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("a clip that won't play makes way for one that will", async () => {
  const p = await page("mac", { viewport: { width: 1728, height: 960 }, deviceScaleFactor: 2 }), asked = []; await p.route(/previews\/(big-)?tree-run\.mp4$/, r => { asked.push(r.request().url().split("/").pop()); r.fulfill({ status: 200, contentType: "video/mp4", body: Buffer.alloc(4000, 7) }); });
  await p.goto(U + "/"); await p.locator("[data-f=tree-run]").evaluate(e => e.click()); await wait(p, () => film.currentTime > .3 && !sharp.classList.contains("on") && !grand.classList.contains("on")); assert.ok(asked.includes("tree-run.mp4")); assert.deepEqual(p.bad, []); await p.context().close(); return asked.join(", then ");
});

await it("Windows, iPad and iPhone get something they can use, and no dead ends", async () => {
  for (const [dev, o] of [["windows", { viewport: { width: 1536, height: 730 } }], ["ipad", { viewport: { width: 1180, height: 790 }, screen: { width: 1180, height: 820 } }], ["iphone", { viewport: { width: 402, height: 780 }, screen: { width: 402, height: 874 }, deviceScaleFactor: 2 }]]) {
    const p = await page(dev, o); await p.goto(U + "/#deep-pulse"); assert.equal(await p.locator('a[href$=".dmg"]:visible').count(), 0, "no Mac app for " + dev); assert.ok(await p.locator(".pick[aria-expanded=true]+.more .two").isVisible()); await p.keyboard.press("Escape"); assert.ok(await p.locator("#own").isVisible()); await p.locator("#eight [data-s=tree-run]").click(); await wait(p, () => desk.poster.includes("tree-run"));
    assert.ok(await p.locator(".away").isVisible()); assert.ok(await p.locator("#send").isVisible()); assert.equal(await p.locator(".onmac:visible").count(), 0); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, dev + " scrolls sideways"); assert.deepEqual(p.bad, []); await p.context().close();
  }
});

await it("the maker keeps working: size choice, cancel, back, letters, paused", async () => {
  const p = await page("mac"); await p.goto(U + "/#make"); await pick(p, fix("tiny.avif"), DONE); assert.match(await p.locator("#save").textContent(), /1280 × 720|1280 × 800/); await size(p, "Half"); await wait(p, () => /640 ×/.test(document.getElementById("save").textContent)); await p.locator("#knobs label", { hasText: "Letters" }).click(); await size(p, "Full");
  await p.click("#save"); await wait(p, () => /Drawing [1-9]/.test(document.getElementById("save").textContent)); await p.click("#stop"); await wait(p, () => /^Download \d/.test(document.getElementById("save").textContent)); await p.click("#back"); assert.ok(await p.locator("#own").isVisible()); assert.equal(await p.evaluate(() => location.hash), ""); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("a wallpaper you make has a steady light round the clock and the password, and a moving one further out", async () => {
  const p = await page("mac"); await p.goto(U + "/#make"); const far = [];
  for (const motion of ["rain", "ripple", "quiet"]) {
    const [clock, door, sides, middle] = await p.evaluate(async motion => {
      const lab = await import("/js/bits.js"); await lab.ready(); const W = 1728, H = 1116, c = Object.assign(document.createElement("canvas"), { width: 800, height: 516 }), g = c.getContext("2d"); const s = g.createLinearGradient(0, 0, 800, 516); s.addColorStop(0, "#777"); s.addColorStop(1, "#ccc"); g.fillStyle = s; g.fillRect(0, 0, 800, 516); g.fillStyle = "#333"; for (let i = 0; i < 9; i++) g.fillRect(40 + i * 86, 60 + i % 3 * 130, 40, 120);
      const cv = document.createElement("canvas"), b = new lab.Bits(cv); b.picture(lab.read(c, 800, 516)); b.note(""); b.size(W, H, 131, W, H); const small = Object.assign(document.createElement("canvas"), { width: 48, height: 31 }), x = small.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high";
      const shot = t => { b.draw(t, { zoom: 1.002, x: .5, y: .5, light: 0, depth: 1, letters: false, colour: false, motion }); x.drawImage(cv, 0, 0, 48, 31); return x.getImageData(0, 0, 48, 31).data; };
      const all = [0, .1, .25, .4, .5, .75].map(shot), change = (x0, y0, x1, y1) => { const mean = d => { let s = 0; for (let y = y0; y < y1; y++) for (let k = x0; k < x1; k++) s += d[(y * 48 + k) * 4 + 1]; return s; }, m = all.map(mean); return (Math.max(...m) - Math.min(...m)) / Math.max(1, Math.max(...m)); };
      b.free(); return [change(16, 1, 32, 8), change(16, 22, 32, 30), Math.max(change(1, 8, 7, 20), change(41, 8, 47, 20)), change(20, 13, 28, 18)];
    }, motion); assert.ok(clock < .12 && door < .12, `${motion}: round the clock ${clock}, round the password ${door}`); assert.ok(sides > .25, `${motion}: at the sides ${sides}`); far.push(`${motion} ${Math.round(100 * Math.max(clock, door))}% there, ${Math.round(100 * sides)}% at the sides, ${Math.round(100 * middle)}% in the middle`);
  } await p.context().close(); return far.join("; ");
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
    for (const hash of ["", "#tree-run", "#no-stops", "#slow-ride", "#fully-charged", "#make"]) { await p.goto(U + "/?" + (hash.slice(1) || "home") + hash); if (hash === "#make") { await pick(p, fix("gps.jpg"), DONE); if (width !== 857) await p.click("#extra summary"); } else await p.waitForTimeout(700);
      const bad = await p.evaluate(async () => { const out = new Set(), els = [...document.querySelectorAll("#knobs input, #extra summary, #save, #back, #remove, #reframe, .pick[aria-expanded=true]+.more :is(.get, .also)" + (location.hash ? "" : ", h1, #own, .copy p"))]; for (let y = 0; y <= stage.offsetHeight; y += 45) { scrollTo(0, y); await new Promise(r => requestAnimationFrame(r)); for (const e of els) { const r = e.getBoundingClientRect(); if (!r.width || !e.checkVisibility()) continue; for (const f of [.15, .85]) { const Y = r.top + r.height * f; if (Y < 0 || Y > innerHeight - 1) continue; const t = document.elementFromPoint(r.left + Math.min(r.width / 2, 60), Y); if (!(t && (t === e || e.contains(t) || t.contains(e) || t.closest("label")?.contains(e)))) out.add(`${e.id || e.name || e.className} under ${t?.id || t?.className || t?.tagName}`); } } } return [...out]; });
      assert.deepEqual(bad, [], `${width} by ${height} ${hash}`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
    await p.context().close(); }
  return sizes.length + " sizes";
});

await it("the ring slows for the pointer, shows what you point at, and works from the keyboard", async () => {
  const p = await page("mac"); await p.goto(U); await wait(p, () => stage.classList.contains("lit")); const open = () => p.evaluate(() => document.querySelector(".pick[aria-expanded=true]")?.dataset.f ?? ""), away = () => p.mouse.move(640, 20);
  const box = f => p.evaluate(f => { const r = document.querySelector(`[data-f=${f}]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; }, f), spot = async f => { const r = await box(f); return r.x.toFixed(1) + "," + r.y.toFixed(1); };
  /* the tiles nearest the viewer, front one first */
  const near = () => p.evaluate(() => [...document.querySelectorAll(".pick")].sort((a, b) => b.style.zIndex - a.style.zIndex).map(l => l.dataset.f)), chase = async f => { for (let i = 0; i < 40 && await open() !== f; i++) { const r = await box(f); await p.mouse.move(r.x, r.y); await p.waitForTimeout(120); } assert.equal(await open(), f, "pointing should open it"); };
  assert.deepEqual(await p.locator(".bar button:visible, .bar a:visible").evaluateAll(l => l.map(e => e.innerText)), ["tilde", "hold still"], "one button at the top");
  let [f, g] = await near(), a = await spot(f); await p.waitForTimeout(900); assert.notEqual(await spot(f), a, "the ring should be turning");
  await chase(f); await p.waitForTimeout(700); a = await spot(f); await p.waitForTimeout(500); assert.equal(await spot(f), a, "it should have stopped"); const card = p.locator(`[data-f=${f}]+.more`); assert.ok(await card.locator(".two").isVisible()); assert.ok((await p.evaluate(() => still.innerHTML)).includes(f)); await wait(p, () => __clip()?.currentTime > 0 && !__clip().paused);
  assert.deepEqual(await p.evaluate(() => [lens.clientWidth, lens.clientHeight]), [1280, 800], "its wallpaper fills the window"); await wait(p, () => getComputedStyle(document.querySelector(".copy")).visibility === "hidden"); assert.equal(await card.evaluate(e => getComputedStyle(e).backgroundColor), "rgba(0, 0, 0, 0)", "no solid card");
  const get = await card.locator(".two").boundingBox(); await p.mouse.move(get.x + 20, get.y + 20, { steps: 8 }); await p.waitForTimeout(500); assert.equal(await open(), f, "the pointer can travel to the button"); await away(); await wait(p, () => !document.querySelector(".pick[aria-expanded=true]")); await wait(p, () => film.paused && sharp.paused && grand.paused && getComputedStyle(lens).opacity === "0"); assert.equal(await p.evaluate(() => location.hash), "");
  [f, g] = await near(); await chase(f); await p.waitForTimeout(500); a = await box(f); await p.mouse.click(a.x, a.y); await away(); await p.waitForTimeout(600); assert.equal(await open(), f, "a click keeps it open"); assert.equal(await p.evaluate(() => location.hash), "#" + f);
  await p.click(".pick[aria-expanded=true]+.more .two"); assert.ok(await p.locator("#alone").isVisible()); assert.deepEqual(await p.evaluate(() => [lens.clientWidth, lens.clientHeight]), [1280, 800]); assert.ok(!await p.locator("#orbit").isVisible()); await p.keyboard.press("Escape"); assert.ok(!await p.locator("#alone").isVisible()); assert.equal(await open(), f); await p.keyboard.press("Escape"); assert.equal(await open(), "");
  /* tabbing to a tile at the back brings it round to the front */
  const back = (await near()).at(-1); await p.locator(`[data-f=${back}]`).focus(); await wait(p, f => [...document.querySelectorAll(".pick")].sort((a, b) => b.style.zIndex - a.style.zIndex).slice(0, 2).some(l => l.dataset.f === f), back); await p.waitForTimeout(600); await p.keyboard.press("Enter"); assert.equal(await open(), back); await p.mouse.click(640, 90); await wait(p, () => !document.querySelector(".pick[aria-expanded=true]"));
  await p.click("#motion"); assert.equal(await p.locator("#motion").innerText(), "carry on"); await p.waitForTimeout(300); [f] = await near(); a = await spot(f); await p.waitForTimeout(500); assert.equal(await spot(f), a); await chase(f); await p.waitForTimeout(500); assert.ok(await p.evaluate(() => film.paused && sharp.paused && grand.paused && still.querySelector("img").naturalWidth > 0), "held still, the picture is there and doesn't move");
  await p.click("#motion"); await away(); await p.waitForTimeout(1500); [f] = await near(); a = await spot(f); await p.waitForTimeout(700); assert.notEqual(await spot(f), a, "and it carries on"); assert.deepEqual(p.bad, []); await p.context().close();
});

await it("the hand snaps its fingers, and the digits land on the next screen's window", async () => {
  const p = await page("mac", { viewport: { width: 1270, height: 728 } }), at = () => p.evaluate(() => [location.hash, stage.classList.contains("making"), orbit.classList.contains("fly")]), home = () => wait(p, () => !stage.classList.contains("making") && stage.classList.contains("lit"));
  /* the flight is short, so the page itself catches the moment it starts, does something then if it's told to, and notes how things stood */
  const mid = act => p.evaluate(act => { window.__mid = new Promise(done => { const o = new MutationObserver(() => { if (!orbit.classList.contains("fly")) return; o.disconnect(); if (act) document.getElementById(act).click(); const r = eclipse.getBoundingClientRect(); done({ at: [location.hash, stage.classList.contains("making"), orbit.classList.contains("fly")], round: r.width > 300 && Math.abs(r.width - r.height) < 1, through: getComputedStyle(orbit).pointerEvents }); }); o.observe(orbit, { attributes: true, attributeFilter: ["class"] }); }); }, act), caught = () => p.evaluate(() => window.__mid);
  await p.goto(U); await home(); await p.waitForTimeout(500);
  await mid(); await p.click("#own"); assert.deepEqual(await caught(), { at: ["#make", true, true], round: true, through: "none" }, "the next screen is there while the digits are still flying, the sun they land on is round, and clicks go through them"); await wait(p, () => !orbit.classList.contains("fly")); assert.equal(await p.evaluate(() => orbit.style.length), 0, "it cleans up after itself"); assert.ok(await p.locator("#drop").isVisible());
  /* the browser's own Back button returns to the wall, and the hand is ready again */
  await p.goBack(); await home(); assert.deepEqual(await at(), ["", false, false]); await p.waitForTimeout(400); assert.ok(await p.evaluate(() => { const r = orbit.getBoundingClientRect(); return r.height === orbit.parentNode.clientHeight && Math.abs(orbit.width / orbit.height - r.width / r.height) < .02; }), "the canvas fits its frame again");
  /* the hand itself is a button too: it tightens under the pointer, and the empty sky isn't one */
  const palm = await p.evaluate(() => { const r = orbit.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height * .33]; }); await p.mouse.move(...palm, { steps: 4 }); await wait(p, () => stage.classList.contains("ready")); await p.mouse.move(320, 150); await wait(p, () => !stage.classList.contains("ready")); await p.mouse.click(320, 150); await p.waitForTimeout(400); assert.deepEqual(await at(), ["", false, false]); await p.mouse.click(...palm); await wait(p, () => stage.classList.contains("making")); await p.click("#back"); await home();
  /* going back half-way through is fine */
  await mid("back"); await p.click("#own"); assert.deepEqual((await caught()).at, ["", false, false]); await p.waitForTimeout(500); assert.ok(await p.locator("#own").isVisible());
  /* hold everything still half-way through a snap and it still lands */
  await mid("motion"); await p.click("#own"); assert.deepEqual((await caught()).at, ["#make", true, true], "it isn't cut off"); await wait(p, () => !orbit.classList.contains("fly")); assert.equal(await p.evaluate(() => orbit.style.length), 0); await p.click("#back"); await home();
  /* held still, the hand can't be pressed and never snaps. The button is the only way in, and it just opens */
  await p.mouse.move(...palm, { steps: 4 }); await p.waitForTimeout(500); assert.ok(!await p.evaluate(() => stage.classList.contains("ready"))); await p.mouse.click(...palm); await p.waitForTimeout(500); assert.deepEqual(await at(), ["", false, false], "a hand that isn't moving can't snap");
  await p.click("#motion"); await p.mouse.move(...palm, { steps: 4 }); await wait(p, () => stage.classList.contains("ready")); await p.evaluate(() => motion.click()); await p.waitForTimeout(200); assert.ok(!await p.evaluate(() => stage.classList.contains("ready")), "it lets go of the pointer when everything stops");
  await p.click("#own"); await wait(p, () => stage.classList.contains("making")); assert.ok(!(await at())[2]); assert.deepEqual(p.bad, []); await p.context().close();
  const q = await page("mac", { reducedMotion: "reduce" }); await q.goto(U); await q.waitForTimeout(400); await q.click("#own"); await wait(q, () => stage.classList.contains("making")); assert.ok(!await q.evaluate(() => orbit.classList.contains("fly"))); assert.deepEqual(q.bad, []); await q.context().close();
});

await it("a link to the wallpaper that left opens the wall, not an error", async () => { const p = await page("mac"); await p.goto(U + "/#evergreen"); await wait(p, () => stage.classList.contains("lit")); assert.ok(await p.locator("#own").isVisible()); assert.equal(await p.locator("[data-f=evergreen]").count(), 0); assert.equal((await p.request.head(U + "/wallpapers/evergreen.mp4")).status(), 404); assert.deepEqual(p.bad, []); await p.context().close(); });

await it("a glance doesn't download a clip", async () => {
  const p = await page("mac"); await p.goto(U); await wait(p, () => stage.classList.contains("lit")); await p.waitForTimeout(400); const got = () => p.sent.filter(r => r.url().endsWith(".mp4")).length, first = got(); assert.equal(first, 0, "the front page needs no video at all");
  const opened = await p.evaluate(async () => { const li = document.querySelector(".tiles li"), say = t => li.dispatchEvent(new PointerEvent(t, { pointerType: "mouse" })), rest = ms => new Promise(r => setTimeout(r, ms)); say("pointerenter"); await rest(150); const o = document.querySelectorAll(".pick[aria-expanded=true]").length; say("pointerleave"); await rest(1200); return o; }); assert.equal(opened, 1); assert.equal(got(), 0); await p.context().close();
});

await it("without 3D the page falls back to a wallpaper and a row of glass tiles, and still works", async () => {
  for (const how of ["no webgl", "no model"]) {
    const p = await page("mac"); if (how === "no webgl") await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === "webgl2" ? null : g.call(this, k, ...a); }; }); else await p.route("**/models/hand.bin", r => r.abort());
    await p.goto(U); await wait(p, () => !stage.classList.contains("ringed") && __clip()?.currentTime > 0); assert.match(await p.evaluate(() => still.innerHTML), /last-light/); assert.equal(await p.locator(".pick svg:visible").count(), 8); const r = await p.locator("[data-f=deep-pulse]").boundingBox(); await p.mouse.move(r.x + 30, r.y + 30); await wait(p, () => document.querySelector("[data-f=deep-pulse]").getAttribute("aria-expanded") === "true"); assert.ok(await p.locator("[data-f=deep-pulse]+.more .two").isVisible()); assert.deepEqual(p.bad, [], how); await p.context().close();
  }
});

await it("every word on the site is in lower case", async () => {
  for (const [dev, hash] of [["mac", ""], ["mac", "#deep-pulse"], ["mac", "#make"], ["windows", ""]]) { const p = await page(dev); await p.goto(U + "/" + hash); await p.waitForTimeout(500); if (hash === "#make") await pick(p, fix("gps.jpg"), DONE); await p.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
    const loud = await p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), out = []; for (let n; (n = w.nextNode());) { const e = n.parentElement; if (!/\p{Lu}/u.test(n.data) || e.closest("pre, script, style, noscript, svg")) continue; if (getComputedStyle(e).textTransform !== "lowercase") out.push(n.data.trim().slice(0, 40)); } return [...out, document.title].filter(t => t !== document.title.toLowerCase()); }); assert.deepEqual(loud, [], dev + hash); await p.context().close(); }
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
