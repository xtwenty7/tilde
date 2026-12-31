import test from "node:test";
import assert from "node:assert/strict";
import moved from "../src/moved.js";
import worker, { BLOCKED, ERRORS, parseReport, visitorKey } from "../src/worker.js";
import { CODES } from "../public/js/report.js";
import { REASONS } from "../public/js/guard.js";

const HOST = "https://tilde.test", IP = "203.0.113.77";
const limiter = max => { const seen = new Map(), keys = []; return { keys, async limit({ key }) { keys.push(key); seen.set(key, (seen.get(key) ?? 0) + 1); return { success: seen.get(key) <= max }; } }; };
const env = (visitor = 1000, log = 1000) => ({ REPORT_LIMIT: limiter(visitor), LOG_LIMIT: limiter(log), ASSETS: { fetch: async () => new Response("asset") } });
async function call(init = {}, e = env(), path = "/api/report") {
  const lines = [], old = {}; for (const k of ["log", "info", "warn", "error"]) { old[k] = console[k]; console[k] = (...a) => lines.push({ via: k, text: a.join(" ") }); }
  try { const headers = { Origin: HOST, "Content-Type": "application/json", "CF-Connecting-IP": IP, "User-Agent": "CANARY-agent", Cookie: "CANARY-cookie", ...init.headers }; for (const k in headers) if (headers[k] === null) delete headers[k];
    const r = await worker.fetch(new Request(HOST + path, { method: "POST", body: JSON.stringify({ v: 1, code: "file_too_large" }), duplex: "half", ...init, headers }), e); return { r, lines, log: lines.map(l => JSON.parse(l.text)) }; }
  finally { Object.assign(console, old); }
}

test("the page, the guard and the Worker agree on the list of words", () => {
  assert.deepEqual(new Set(Object.keys(REASONS)), BLOCKED); assert.deepEqual(new Set(CODES), new Set([...BLOCKED, ...ERRORS]));
});

test("a good report gets 204 and one structured line", async () => {
  for (const code of BLOCKED) { const { r, log } = await call({ body: JSON.stringify({ v: 1, code }) }); assert.equal(r.status, 204); assert.equal(log.length, 1); assert.deepEqual(Object.keys(log[0]), ["t", "level", "event", "code"]); assert.deepEqual({ ...log[0], t: 0 }, { t: 0, level: "info", event: "blocked_upload", code }); }
  for (const code of ERRORS) { const { log, lines } = await call({ body: JSON.stringify({ code, v: 1 }) }); assert.equal(log[0].event, "client_error"); assert.equal(lines[0].via, "error"); }
});

test("anything else is refused, and what was sent is never logged", async () => {
  const bad = [
    [405, "method", { method: "GET", body: undefined }], [405, "method", { method: "PUT" }], [405, "method", { method: "OPTIONS", body: undefined }],
    [403, "origin", { headers: { Origin: "https://CANARY.example" } }], [403, "origin", { headers: { Origin: null } }], [403, "origin", { headers: { Origin: "null" } }], [403, "origin", { headers: { Origin: HOST + ".evil.example" } }], [403, "origin", { headers: { Origin: "http://tilde.test" } }],
    [415, "content_type", { headers: { "Content-Type": "text/plain" } }], [415, "content_type", { headers: { "Content-Type": "multipart/form-data; boundary=CANARY" } }], [415, "content_type", { headers: { "Content-Type": "application/json; charset=utf-7" } }],
    [413, "too_long", { body: JSON.stringify({ v: 1, code: "CANARY".repeat(40) }) }], [413, "too_long", { body: '{"v":1,"code":"file_empty"}' + " ".repeat(200) }], [413, "too_long", { body: new Uint8Array(5e6) }],
    ...["", "null", "[]", "1", '"file_empty"', "{", '{"v":1}', '{"v":2,"code":"file_empty"}', '{"v":"1","code":"file_empty"}', '{"v":1,"code":"CANARY"}', '{"v":1,"code":["file_empty"]}', '{"v":1,"code":"file_empty","name":"CANARY.jpg"}', '{"v":1,"code":"FILE_EMPTY"}', '{"v":1,"code":"file_empty\\n"}', '{"v":1,"code":"__proto__"}', '{"v":1,"code":"constructor"}', '{"__proto__":{"v":1,"code":"file_empty"}}', '{"v":1,"code":"file_empty","__proto__":1}', "\ufeff\ufeff{}", '{"v":1,"code":"<script>CANARY"}'].map(body => [400, "payload", { body }]),
    [400, "payload", { body: new Uint8Array([0x7b, 0xff, 0xfe, 0x7d]) }],
  ];
  for (const [status, code, init] of bad) {
    const { r, log, lines } = await call(init), what = JSON.stringify(init).slice(0, 90); assert.equal(r.status, status, what); assert.equal(await r.text(), "", what);
    assert.equal(log.length, 1); assert.deepEqual({ ...log[0], t: 0 }, { t: 0, level: "warn", event: "report_rejected", code }, what); assert.ok(!/CANARY|203\.0\.113/i.test(lines[0].text), what);
  }
});

test("a flood is stopped, one visitor can't block another, and the log can't be filled", async () => {
  const e = env(10, 5); let ok = 0, blocked = 0, lines = 0;
  for (let i = 0; i < 200; i++) { const x = await call({}, e); x.r.status === 204 ? ok++ : blocked++; lines += x.lines.length; if (x.r.status === 429) assert.equal(x.r.headers.get("Retry-After"), "60"); for (const l of x.log) if (x.r.status === 429) assert.deepEqual([l.event, l.code], ["rate_limited", "report"]); }
  assert.deepEqual([ok, blocked], [10, 190]); assert.equal(lines, 10);                                              // 5 accepted and 5 refused, whatever the noise
  assert.equal((await call({ headers: { "CF-Connecting-IP": "198.51.100.4" } }, e)).r.status, 204);
});

test("one home on IPv6 counts as one visitor", () => { assert.equal(visitorKey("2001:db8:1:2::1"), visitorKey("2001:0DB8:0001:0002:ffff:eeee:dddd:cccc")); assert.notEqual(visitorKey("2001:db8:1:2::1"), visitorKey("2001:db8:1:3::1")); assert.equal(visitorKey(null), "unknown"); });

test("with no rate limiter, or a broken one, it refuses to work", async () => {
  assert.equal((await call({}, { ...env(), REPORT_LIMIT: undefined })).r.status, 503);
  const x = await call({}, { ...env(), REPORT_LIMIT: { limit: async () => { throw new Error("CANARY"); } } }); assert.equal(x.r.status, 500); assert.ok(!x.lines[0].text.includes("CANARY")); assert.equal(x.log[0].event, "worker_error");
  for (const [status, REPORT_LIMIT] of [[503, undefined], [500, { limit: async () => { throw new Error("down"); } }]]) { const y = await call({}, { ...env(), REPORT_LIMIT }, "/api/report?CANARY"); assert.equal(y.r.status, status); assert.equal(y.lines.length, 0, "words after a ? never bring a log line with them, even when something breaks"); }
});

test("its answers carry strict headers and never allow other sites in", async () => {
  for (const init of [{}, { method: "GET", body: undefined }, { headers: { Origin: "https://evil.example" } }]) { const { r } = await call(init); for (const h of ["Content-Security-Policy", "Cross-Origin-Opener-Policy", "Cross-Origin-Resource-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy", "X-Frame-Options"]) assert.ok(r.headers.get(h), h); assert.equal(r.headers.get("Access-Control-Allow-Origin"), null); assert.equal(r.headers.get("Set-Cookie"), null); assert.equal(r.headers.get("Cache-Control"), "no-store"); }
});

test("words added to the address are refused, rate-limited, and never logged", async () => {
  for (const path of ["/api/report?CANARY", "/api/report?x=CANARY&code=file_empty"]) for (const init of [{}, { method: "GET", body: undefined }, { headers: { Origin: "https://evil.example" } }]) { const { r, lines } = await call(init, env(), path); assert.equal(r.status, 404); assert.equal(lines.length, 0); }
  const e = env(2, 5); const statuses = []; let totalLines = 0;
  for (let i = 0; i < 4; i++) { const { r, lines } = await call({}, e, "/api/report?CANARY"); statuses.push(r.status); totalLines += lines.length; }
  assert.deepEqual(statuses, [404, 404, 429, 429]); assert.equal(totalLines, 0);
});

test("other addresses", async () => { assert.equal((await call({}, env(), "/api/admin")).r.status, 404); assert.equal((await call({}, env(), "/api/report/")).r.status, 404); assert.equal(await (await call({ method: "GET", body: undefined }, env(), "/")).r.text(), "asset"); });
test("parseReport", () => { assert.equal(parseReport('{"v":1,"code":"toString"}'), null); assert.deepEqual(parseReport('{"v":1,"code":"export_failed"}'), { event: "client_error", code: "export_failed" }); });

test("the old address and www send everyone to the same page on the new one, and nowhere else", async () => {
  const to = async (u, init) => { const r = await moved.fetch(new Request(u, init)); assert.equal(r.status, 301); assert.equal(await r.text(), ""); assert.equal(r.headers.get("Referrer-Policy"), "no-referrer"); return r.headers.get("Location"); };
  assert.equal(await to("https://tilde-wallpapers.tilde-live.workers.dev/"), "https://tildechicken.com/"); assert.equal(await to("https://www.tildechicken.com/.well-known/security.txt?a=1&b=%2F"), "https://tildechicken.com/.well-known/security.txt?a=1&b=%2F");
  for (const p of ["//evil.example", "//evil.example/%2e%2e", "/\\evil.example", "/@evil.example", "/.evil.example", "/%0d%0aSet-Cookie:x=1", "/https://evil.example", "/?https://evil.example"]) for (const init of [{}, { method: "POST", body: "x" }]) { const l = await to("https://www.tildechicken.com" + p, init); assert.equal(new URL(l).host, "tildechicken.com", l); assert.ok(l.startsWith("https://tildechicken.com/"), l); assert.ok(!/[\r\n]/.test(l)); }
});
