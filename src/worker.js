/**
 * Tilde's only server-side code: one endpoint that counts why something went wrong.
 *
 *   POST /api/report   {"v":1,"code":"file_too_large"}   ->   204
 *
 * It accepts a short list of words and nothing else. It never receives pictures, file names or
 * anything a visitor typed, and it never logs an address, a user agent or the body of a request.
 * Everything else on the site is a static file, served without running this code.
 */

/** Pictures refused before they were opened. Keep in step with public/js/guard.js (a test checks). */
export const BLOCKED = new Set(["file_empty", "file_too_large", "bad_magic_bytes", "bad_header", "invalid_dimensions", "dimension_mismatch", "decode_failed", "decode_timeout"]);
/** Things that broke. */
export const ERRORS = new Set(["engine_load_failed", "webgl_unavailable", "encoder_unavailable", "export_failed"]);

const PATH = "/api/report", MAX_BODY = 96;                     // the longest valid report is 36 bytes

const HEADERS = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "accelerometer=(), camera=(), display-capture=(), encrypted-media=(), geolocation=(), gyroscope=(), hid=(), idle-detection=(), magnetometer=(), microphone=(), midi=(), payment=(), publickey-credentials-get=(), screen-wake-lock=(), serial=(), usb=(), xr-spatial-tracking=()",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
};
const reply = (status, extra) => new Response(null, { status, headers: { ...HEADERS, ...extra } });

/** One line of JSON per event. `code` is always a word from this file, never something a visitor sent. */
const log = (level, event, code) => console[level](JSON.stringify({ t: new Date().toISOString(), level, event, code }));

/** One home usually holds a whole IPv6 /64, so count that as one visitor. Used as a counter key only. */
export function visitorKey(ip) {
  if (!ip) return "unknown";
  if (!ip.includes(":")) return ip;
  const [a, b] = ip.toLowerCase().split("::"), left = a ? a.split(":") : [], right = b ? b.split(":") : [];
  const all = b === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return all.slice(0, 4).map(x => x.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

/** Read at most `max` bytes, whatever Content-Length claims. Returns null if there is more. */
async function readBody(request, max) {
  if (!request.body) return "";
  const r = request.body.getReader(), parts = []; let n = 0;
  for (;;) {
    const { done, value } = await r.read(); if (done) break;
    if ((n += value.byteLength) > max) { await r.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(n); let at = 0; for (const p of parts) { all.set(p, at); at += p.byteLength; }
  try { return new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(all); } catch { return undefined; }
}

/** The payload must be exactly {"v":1,"code":"<a listed word>"}. Anything extra is refused. */
export function parseReport(body) {
  let r; try { r = JSON.parse(body); } catch { return null; }
  if (r === null || typeof r !== "object" || Array.isArray(r)) return null;
  const keys = Object.keys(r);
  if (keys.length !== 2 || !keys.includes("v") || !keys.includes("code") || r.v !== 1 || typeof r.code !== "string") return null;
  return BLOCKED.has(r.code) ? { event: "blocked_upload", code: r.code } : ERRORS.has(r.code) ? { event: "client_error", code: r.code } : null;
}

/** Everyone together can only write so many lines a minute of each kind, so nobody can fill the log by knocking. */
const mayLog = async (env, kind) => (await env.LOG_LIMIT.limit({ key: kind }).catch(() => ({ success: false }))).success;

async function refused(env, status, event, code, extra) {
  if (await mayLog(env, event)) log("warn", event, code);
  return reply(status, extra);
}

async function report(request, env, url) {
  if (!env.REPORT_LIMIT || !env.LOG_LIMIT) { if (!url.search) log("error", "worker_error", "limiter_missing"); return reply(503); }   // no limiter, no service
  const { success } = await env.REPORT_LIMIT.limit({ key: visitorKey(request.headers.get("CF-Connecting-IP")) });
  if (!success) return url.search ? reply(429, { "Retry-After": "60" }) : refused(env, 429, "rate_limited", "report", { "Retry-After": "60" });
  if (url.search) return reply(404);                         // never logged: Cloudflare stores the address beside each line, so this would let a stranger write in our log

  if (request.method !== "POST") return refused(env, 405, "report_rejected", "method", { Allow: "POST" });
  if (request.headers.get("Origin") !== url.origin) return refused(env, 403, "report_rejected", "origin");
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get("Content-Type") ?? "")) return refused(env, 415, "report_rejected", "content_type");

  const body = await readBody(request, MAX_BODY);
  if (body === null) return refused(env, 413, "report_rejected", "too_long");
  const r = body ? parseReport(body) : null;
  if (!r) return refused(env, 400, "report_rejected", "payload");

  if (await mayLog(env, r.code)) log(r.event === "client_error" ? "error" : "info", r.event, r.code);
  return reply(204);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === PATH) return await report(request, env, url);
      if (url.pathname.startsWith("/api/")) return reply(404);
      return await env.ASSETS.fetch(request);
    } catch {
      if (!url.search) log("error", "worker_error", "unexpected");   // no message or stack: they can carry request data. Nor can anything after a "?" bring a line with it
      return reply(500);
    }
  },
};
