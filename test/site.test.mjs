import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { SCENES } from "../public/js/scenes.js";

const at = p => new URL("../" + p, import.meta.url), text = p => readFile(at(p), "utf8");
const all = async (dir = "public/") => (await Promise.all((await readdir(at(dir), { withFileTypes: true })).map(e => e.isDirectory() ? all(dir + e.name + "/") : [dir + e.name]))).flat();
const ours = (await all()).filter(f => f.endsWith(".js"));

test("every scene has its parts, the wallpapers themselves aren't here, and nothing is too big for Cloudflare", async () => {
  assert.equal(SCENES.length, 8); for (const s of SCENES) for (const f of [`${s.slug}.mp4`, `${s.slug}.webp`, `peek-${s.slug}.webp`, `tiny-${s.slug}.webp`, `light-${s.slug}.mp4`, `big-${s.slug}.mp4`, `big-${s.slug}.webp`]) await stat(at(`public/previews/${f}`));
  for (const f of await all()) { assert.ok(!/^public\/(wallpapers|stills)\//.test(f), `${f} belongs in the app`); assert.ok((await stat(at(f))).size <= 25 * 1024 * 1024, `${f} is over 25 MiB`); }
});

test("the only thing to download is the app, from our own GitHub page", async () => {
  const h = await text("public/index.html"), app = h.match(/href="[^"]+\.(?:dmg|zip|pkg|mp4|jpg)"/g); assert.ok(app.length >= 2); for (const a of app) assert.equal(a, 'href="https://github.com/xtwenty7/tilde/releases/latest/download/tilde.dmg"');
});

test("no code path can turn text into markup or code", async () => {
  for (const f of ours) assert.ok(!/\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write|createContextualFragment|DOMParser|setHTMLUnsafe|srcdoc)\b|\beval\s*\(|new Function\b|setTimeout\(\s*["'`]/.test(await readFile(at(f), "utf8")), f);
});

test("the HTML has nothing the strict policy would block", async () => {
  for (const f of ["public/index.html", "public/404.html"]) { const h = (await text(f)).replace('<link rel="canonical" href="https://tildechicken.com/">', "");   /* says where the page lives. Loads nothing */
    assert.ok(!/<style\b|\sstyle=|\son[a-z]+\s*=\s*["']|javascript:|<base\b|<iframe\b|<form[^>]+action=/i.test(h), f); assert.ok(!/<script(?![^>]*\ssrc=)[^>]*>/i.test(h), f); assert.ok(!/(?:src|href)="https?:\/\/(?!github\.com\/xtwenty7\/tilde(?:"|\/)|cli\.github\.com")[^"]*"/.test(h), f); }
});

test("security headers are all there and stay strict", async () => {
  const h = await text("public/_headers"), get = n => new RegExp(`^  ${n}: (.*)$`, "m").exec(h)?.[1] ?? "", csp = Object.fromEntries(get("Content-Security-Policy").split("; ").map(d => [d.split(" ")[0], d.split(" ").slice(1).join(" ")]));
  assert.deepEqual([csp["default-src"], csp["script-src"], csp["style-src"], csp["connect-src"], csp["frame-ancestors"], csp["base-uri"], csp["form-action"], csp["require-trusted-types-for"]], ["'none'", "'self'", "'self'", "'self'", "'none'", "'none'", "'none'", "'script'"]);
  assert.ok(!/unsafe|\*|https?:|data:/.test(get("Content-Security-Policy"))); assert.match(get("Strict-Transport-Security"), /max-age=(\d{8,})/); assert.equal(get("X-Content-Type-Options"), "nosniff"); assert.equal(get("Referrer-Policy"), "no-referrer"); for (const p of ["camera", "microphone", "geolocation", "payment", "usb"]) assert.ok(get("Permissions-Policy").includes(`${p}=()`), p);
  for (const l of h.split("\n")) assert.ok(l.length < 2000);
});

test("there's one address, and every file agrees on it", async () => {
  const read = async f => JSON.parse((await text(f)).replace(/^\s*\/\/.*$|\s\/\/ .*$/gm, "")), [site, bare, gone] = await Promise.all(["wrangler.jsonc", "wrangler.static.jsonc", "wrangler.moved.jsonc"].map(read));
  assert.equal(site.name, bare.name, "the emergency site has to replace the real one"); assert.deepEqual(site.routes, bare.routes); assert.notEqual(site.name, gone.name); for (const c of [site, bare]) assert.equal(c.workers_dev, false); for (const c of [site, bare, gone]) assert.equal(c.preview_urls, false);
  const home = "https://" + site.routes[0].pattern; assert.equal(site.routes.length, 1); assert.ok((await text("src/moved.js")).includes(`"${home}"`)); assert.equal(gone.routes[0].pattern, "www." + site.routes[0].pattern);
  for (const f of ["public/index.html", "public/.well-known/security.txt", "public/security-policy.txt", "tests/abuse_checks.py", "SECURITY.md", "README.md", "RUNBOOK.md", "PENTEST_BRIEF.md", "THREAT_MODEL.md"]) { const s = await text(f); assert.ok(s.includes(home), f); assert.ok(!/https:\/\/[\w.-]*workers\.dev/.test(s), `${f} still has the old address`); }
});

test("Cloudflare is told to keep as little as it can", async () => {
  const c = JSON.parse((await text("wrangler.jsonc")).replace(/^\s*\/\/.*$|\s\/\/ .*$/gm, "")); assert.equal(c.observability.logs.invocation_logs, false); assert.equal(c.observability.redact_query_string, true); assert.equal(c.observability.traces.enabled, false); assert.deepEqual(c.assets.run_worker_first, ["/api/*"]);
});

test("security.txt is complete and in date", async t => {
  const s = await text("public/.well-known/security.txt"); assert.match(s, /^Contact: https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/security\/advisories\/new$/m); assert.ok(!/@|mailto:/.test(s)); const contact = /^Contact: (.+)$/m.exec(s)[1]; for (const f of ["public/security-policy.txt", "SECURITY.md"]) assert.ok((await text(f)).includes(contact), `${f} gives a different contact`); assert.match(s, /^Policy: https:\/\/[^/]+\/security-policy\.txt$/m); const until = Date.parse(/^Expires: (.+)$/m.exec(s)[1]);
  assert.ok(until > Date.now() + 14 * 864e5, "Expires is less than two weeks away: set a new date"); assert.ok(until < Date.now() + 366 * 864e5, "Expires should be under a year away");
  assert.ok(!/github\.com\/(username|user|owner)\/|\/repo\/security/i.test(s), "security.txt points at the example name, which could be a stranger's account. Run: npm run set-repo -- your-name/your-repo");
  if (s.includes("__OWNER__")) t.diagnostic('security.txt still has the placeholder link. When the repo is public: npm run set-repo -- owner/repo');
});

test("the Mac app can only do two things, and its list matches its shelf", async () => {
  assert.deepEqual([...(await text("mac/Tilde.entitlements")).matchAll(/<key>([^<]+)<\/key><(\w+)\/>/g)].map(m => m.slice(1).join("=")), ["com.apple.security.app-sandbox=true", "com.apple.security.files.user-selected.read-only=true"], "no internet, no other files");
  const list = JSON.parse(await text("mac/shelf/list.json")); assert.deepEqual(list.map(x => x.slug), SCENES.map(s => s.slug)); assert.deepEqual(list.map(x => x.name), SCENES.map(s => s.name.toLowerCase()));
  for (const x of list) { const b = await readFile(at(`mac/shelf/${x.slug}/wallpaper.mp4`)); assert.equal(b.length, x.bytes, x.slug); assert.equal(createHash("sha256").update(b).digest("hex"), x.sha256, x.slug); const l = await readFile(at(`mac/shelf/${x.slug}/lock.mp4`)); assert.equal(l.length, x.lock.bytes, `${x.slug}, lock screen`); assert.equal(createHash("sha256").update(l).digest("hex"), x.lock.sha256, `${x.slug}, lock screen`); assert.notEqual(x.lock.sha256, x.sha256, "it's made for the lock screen, not a copy"); for (const f of ["poster.jpg", "icon.png"]) await stat(at(`mac/shelf/${x.slug}/${f}`)); await assert.rejects(stat(at(`mac/shelf/${x.slug}/preview.mp4`)), "the menu shows a still, so there's no small film to carry"); }
  assert.ok(list.reduce((n, x) => n + x.bytes + x.lock.bytes, 0) < 150e6, "the eight together, with their lock screens, stay under 150 mb");
  for (const f of ["mac/Tilde.swift", "mac/Still.swift", "mac/Lock.swift", "mac/Menu.swift"]) assert.ok(!/URLSession|NWConnection|WKWebView|Process\(\)|NSAppleScript/.test(await text(f)), `${f} reaches for the internet or another program`);
  const app = (await Promise.all(["mac/Tilde.swift", "mac/Still.swift", "mac/Lock.swift", "mac/Menu.swift"].map(text))).join("\n"); assert.equal(app.match(/AVURLAsset\(url/g).length, 1, "every video is opened in one place"); assert.match(app, /AVAssetReferenceRestrictions\.forbidAll/, "and may not point anywhere else"); assert.ok(!/AVPlayerItem\(url:|AVPlayer\(url:/.test(app), "nothing plays a file without going through it");
  const lock = await text("mac/Lock.swift"); assert.match(lock, /ignoresMouseEvents = true/, "the lock screen can't be clicked through us"); assert.match(lock, /canBecomeKey: Bool \{ false \}/, "or typed into"); assert.ok(!/addGlobalMonitor|addLocalMonitor|CGEvent|keyDown|makeKey/.test(lock), "and it never listens to keys"); assert.match(await text("mac/build.sh"), /Lock\.swift/);
  assert.match(await text("mac/Tilde.swift"), /func screensChanged\(\) \{\s*if Lock\.locked, !lock\.fits \{ lock\.drop\(/, "a screen that comes or goes while it's locked can't leave the wallpaper over the password"); assert.equal(lock.match(/guard Lock\.locked, self\.fits else/g)?.length, 2, "and it keeps checking for itself"); assert.match(await text("mac/Tilde.swift"), /beginConfigurationFlag[\s\S]{0,300}screensWillChange\(\)[\s\S]*func screensWillChange\(\) \{\s*lock\.drop\(/, "and it's gone before the screen changes, not after"); assert.match(await text("mac/Tilde.swift"), /screensaver\.didstart", #selector\(saverStarted\)[\s\S]*guard self\.locks, !self\.saving,[\s\S]*func saverStarted\(\) \{\s*saving = true\s*lock\.drop\(/, "and it never lies on top of a screen saver");
  /* from neigh sayer's review of 1.5.5 */
  assert.match(lock, /func show\([^)]*\) \{\s*drop\(\)\s*guard Lock\.locked, let sky/, "nothing is made for a screen that isn't locked, whoever says it is"); assert.match(await text("mac/Tilde.swift"), /func light\([\s\S]{0,700}guard Lock\.locked else \{[^}]*return \}[\s\S]{0,400}self\.lock\.show\(/, "and the message alone isn't believed");
  assert.match(lock, /said\.append\(sky\.lift\(pane\)\) \}[\s\S]{0,500}guard said\.allSatisfy\(\{ \$0 == 0 \}\) else \{ drop\(/, "if macOS says no, it all comes down"); assert.deepEqual((await text("mac/Tilde.swift")).match(/lock\.move\(.*?\) /g)?.map(s => s.trim()), ["lock.move(!held && !asleep && !resting)"], "one rule decides whether it moves, and saving the battery is in it");
  assert.equal(app.match(/suffix\((\d+)\)/)[1], (await text("THREAT_MODEL.md")).match(/keeps its last (\d+) notes/)[1], "the notes it keeps, and the notes we say it keeps");
  /* from the owner's own Mac, 26 December: after a long sleep the wallpaper stood still, and nothing noticed */
  assert.match(app, /if !walls\.contains\(where: \{ \$0\.moving \}\) \{ doctor\?\.cancel\(\); doctor = nil \} else if doctor == nil \{ doctor = watchOver\(\) \}/, "whatever should be moving is watched"); assert.match(app, /func cameBack\(\) \{\s*guard let since = away, CGDisplayIsAsleep\(CGMainDisplayID\(\)\) == 0/, "and a new player is only made once the screen is really on");
  /* from the owner's own films of the lock screen, 26 December: whatever walked across the edge round the clock came apart there */
  assert.match(app, /let film = self\.calm \?\? self\.film/, "the lock screen plays the film made for it"); assert.match(app, /static func calm\([^)]*\) async -> URL\? \{[\s\S]{0,260}genuine\(film, piece\.lock\.bytes, piece\.lock\.sha256\)/, "once it's been checked"); assert.match(app, /Store\.still\(calm \?\? found, slug\)/, "and the still under it is that film's first frame"); assert.match(await text("mac/Still.swift"), /film\.lastPathComponent == "lock\.mp4" \? \$0\.lock\.sha256 : \$0\.sha256/, "named after it, or macOS would keep the old one");
  /* from neigh sayer's review of 1.7 */
  assert.match(lock, /guard Lock\.locked, let sky[^\n]*\n\s*if NSScreen\.screens\.isEmpty \{ return \}[^\n]*\n\s*careful\?\(\)/, "with no screen there's nothing to put up, and every time something does go up, tilde writes down what it's doing first"); assert.match(lock, /static var locked: Bool \{ yourTurn && /, "locked, but with someone else at the screen, isn't locked for us");
  assert.match(app, /func applicationWillFinishLaunching[^\n]*\n\s*Store\.sweep\(\)\s*count\(\)/, "every start is counted"); assert.match(app, /func applicationWillTerminate[^\n]*"falls"/, "and closing it the normal way isn't a fall"); assert.match(app, /guard !known, falls > 2 else \{ return \}\s*for key in \["hung", "locks", "falls"\]/, "three bad ones in a row, and nothing goes up by itself");
  const wrote = [...app.matchAll(/(?:Diary\.write|\breport|\bnote)\((.*)/g)].map(m => m[1]).filter(l => !/^_ what/.test(l)); assert.ok(wrote.length > 10); for (const l of wrote) assert.ok(!/film|\burl\b|slug|\.path|Store\./i.test(l.split(", in: ")[0]) || /it had stopped|film == nil/.test(l), `a note mustn't say what you hung: ${l}`);
});

test("the release is built from this code by pinned steps", async () => {
  const y = await text(".github/workflows/release.yml"), uses = [...y.matchAll(/uses: (\S+)/g)].map(m => m[1]); assert.ok(uses.length >= 2); for (const u of uses) assert.match(u, /^actions\/[\w-]+@[0-9a-f]{40}$/, u); assert.match(y, /^permissions: \{\}$/m); assert.ok(!/secrets\.|pull_request/.test(y)); assert.match(y, /subject-path: mac\/build\/tilde\.dmg/);
});

test("nothing private is in the files that get published or committed", async () => {
  for (const f of [...await all(), ...await all("src/"), ...await all("scripts/"), ...await all("engine/"), ...(await all("mac/")).filter(f => /\.(swift|plist|sh|md|json|entitlements)$/.test(f) && !f.startsWith("mac/build/")), ".github/workflows/release.yml", "wrangler.jsonc", "package.json", "README.md", "ARCHITECTURE.md", "SECURITY.md", "THREAT_MODEL.md", "RUNBOOK.md", "PENTEST_BRIEF.md"]) {
    assert.ok(!/\.DS_Store$|\.map$|\.env/.test(f), f); const b = await readFile(at(f), "latin1"); assert.ok(!/\/Users\/[a-z]|\/home\/[a-z]/i.test(b), `${f} mentions a home folder`); assert.ok(!/BEGIN [A-Z ]*PRIVATE KEY|api[_-]?token\s*[:=]/i.test(b), f);
  }
});

test("a wallpaper you make keeps its light still where the lock screen does", async () => {
  /* the maker's idea of where the clock and the password are has to cover the app's, on every Mac's screen. Its light only starts to stir a little further out, and that counts too.
     With the text set very large, the space for a message of your own reaches past it. There, being able to read the message comes first */
  const lock = await text("mac/Lock.swift"), eng = await text("engine/engine.js"), n = m => m.slice(1).map(Number);
  const [cw, cf, ch, cg] = n(lock.match(/let clock = hypot\(max\(0, across - max\((\d+), ([\d.]+) \* size\.width\)\), max\(0, spot\.y - max\((\d+), ([\d.]+) \* size\.height\)\)\)/));
  const [dw, df, dh, dg] = n(lock.match(/let door = hypot\(max\(0, across - max\((\d+), ([\d.]+) \* size\.width\)\), max\(0, size\.height - max\((\d+), ([\d.]+) \* size\.height\) - spot\.y\)\)/));
  const [side, top, low] = n(eng.match(/abs\(uv\.x - \.5\) - (\.\d+)\) \* aspect\);[\s\S]*?uv\.y - (\.\d+)\)[\s\S]*?max\(0\., (\.\d+) - uv\.y\)/)), [quiet] = n(eng.match(/roam = smoothstep\((\.\d+), \.\d+, off\)/));
  assert.ok(dh > 302, "a message of your own is 302 points up");
  for (const [w, h] of [[1280, 800], [1440, 900], [1470, 956], [1512, 982], [1728, 1117], [1920, 1080], [2560, 1440]]) { assert.ok(side * w >= Math.max(cw, cf * w, dw, df * w), `wide enough at ${w}`); assert.ok(top * h >= Math.max(ch, cg * h), `the clock at ${h}`); assert.ok(h < 900 || (1 - low + quiet) * h >= Math.max(dh, dg * h), `the password at ${h}`); }
});

test("our pictures and films carry no signed label of whoever's tool made them", async () => {
  /* some tools sign every file that passes through them. Who made tilde is in the README, where people can read it */
  const files = [...await all(), ...await all("mac/shelf/"), ...await all("test/fixtures/")].filter(f => /\.(jpe?g|png|webp|svg|ico|mp4|avif|heic)$/.test(f)); assert.ok(files.length > 80);
  for (const f of files) { const b = await readFile(at(f)); for (const mark of ["c2pa", "jumb"]) assert.equal(b.indexOf(mark, 0, "latin1"), -1, `${f} has a ${mark} label`); }
});
