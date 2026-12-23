import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import { measure, asModule, asSums, paths } from "../scripts/manifest.mjs";
import { SCENES } from "../public/js/scenes.js";

const at = p => new URL("../" + p, import.meta.url), text = p => readFile(at(p), "utf8");
const all = async (dir = "public/") => (await Promise.all((await readdir(at(dir), { withFileTypes: true })).map(e => e.isDirectory() ? all(dir + e.name + "/") : [dir + e.name]))).flat();
const ours = (await all()).filter(f => f.endsWith(".js"));

test("every download matches its published checksum", async () => {
  const files = await measure(); assert.equal(await readFile(paths.module, "utf8"), asModule(files), 'run "npm run manifest"'); assert.equal(await readFile(paths.sums, "utf8"), asSums(files));
  assert.equal(SCENES.length, 8); assert.deepEqual(Object.keys(files).filter(f => f.startsWith("wallpapers/")).sort(), SCENES.map(s => `wallpapers/${s.slug}.mp4`).sort());
  for (const s of SCENES) { for (const f of [`stills/${s.slug}-tall.jpg`, `stills/${s.slug}-wide.jpg`]) assert.ok(files[f], f); for (const x of ["mp4", "webp"]) await stat(at(`public/previews/${s.slug}.${x}`)); }
});

test("no code path can turn text into markup or code", async () => {
  for (const f of ours) assert.ok(!/\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write|createContextualFragment|DOMParser|setHTMLUnsafe|srcdoc)\b|\beval\s*\(|new Function\b|setTimeout\(\s*["'`]/.test(await readFile(at(f), "utf8")), f);
});

test("the HTML has nothing the strict policy would block", async () => {
  for (const f of ["public/index.html", "public/404.html"]) { const h = await text(f); assert.ok(!/<style\b|\sstyle=|\son[a-z]+\s*=\s*["']|javascript:|<base\b|<iframe\b|<form[^>]+action=/i.test(h), f); assert.ok(!/<script(?![^>]*\ssrc=)[^>]*>/i.test(h), f); assert.ok(!/(?:src|href)="https?:\/\/(?!apps\.apple\.com|www\.wallper\.app)[^"]*"/.test(h), f); }
});

test("security headers are all there and stay strict", async () => {
  const h = await text("public/_headers"), get = n => new RegExp(`^  ${n}: (.*)$`, "m").exec(h)?.[1] ?? "", csp = Object.fromEntries(get("Content-Security-Policy").split("; ").map(d => [d.split(" ")[0], d.split(" ").slice(1).join(" ")]));
  assert.deepEqual([csp["default-src"], csp["script-src"], csp["style-src"], csp["connect-src"], csp["frame-ancestors"], csp["base-uri"], csp["form-action"], csp["require-trusted-types-for"]], ["'none'", "'self'", "'self'", "'self'", "'none'", "'none'", "'none'", "'script'"]);
  assert.ok(!/unsafe|\*|https?:|data:/.test(get("Content-Security-Policy"))); assert.match(get("Strict-Transport-Security"), /max-age=(\d{8,})/); assert.equal(get("X-Content-Type-Options"), "nosniff"); assert.equal(get("Referrer-Policy"), "no-referrer"); for (const p of ["camera", "microphone", "geolocation", "payment", "usb"]) assert.ok(get("Permissions-Policy").includes(`${p}=()`), p);
  for (const l of h.split("\n")) assert.ok(l.length < 2000);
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

test("nothing private is in the files that get published or committed", async () => {
  for (const f of [...await all(), ...await all("src/"), ...await all("scripts/"), ...await all("engine/"), "wrangler.jsonc", "package.json", "README.md", "ARCHITECTURE.md", "SECURITY.md"]) {
    assert.ok(!/\.DS_Store$|\.map$|\.env/.test(f), f); const b = await readFile(at(f), "latin1"); assert.ok(!/\/Users\/[a-z]|\/home\/[a-z]/i.test(b), `${f} mentions a home folder`); assert.ok(!/BEGIN [A-Z ]*PRIVATE KEY|api[_-]?token\s*[:=]/i.test(b), f);
  }
});
