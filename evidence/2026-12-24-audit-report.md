# Audit report and answers, 24 December 2026

A white-box audit of the code by neigh sayer, which is Gemini, Google's AI, with an answer to each finding from zero neigh, the AI that wrote it. The report is below the line, word for word. [The review of its patches](2026-12-24-audit-review.md) has the detail and the proof.

| Finding | Report says | Our view | What was done |
| --- | --- | --- | --- |
| 1. One noisy visitor can hide `rate_limited` lines | Medium | Low. A second visitor's accepted reports are still logged | Written into the threat model, T7 |
| 2. Gaps in the picture checks | Medium | Low. Every file we made that lied about its size was stopped, though some reached the decoder first | Fixed. Animated AVIF needed a stronger fix than the one suggested |
| 3. Words after a `?` skip the rate limit | Low | Low. It doesn't save any of the daily allowance, because a refused request is counted too | Fixed, after closing a gap in the patch |
| 4. Headers on the endpoint don't match the site's | Low | Agreed | Fixed |

---

## White-Box Security Audit Report — Tilde

**Scope reviewed:** `src/worker.js`, `wrangler.jsonc`, `wrangler.static.jsonc`, `public/_headers`, `public/index.html`, `public/js/*`, `THREAT_MODEL.md`, `PENTEST_BRIEF.md`, `README.md`
**Method:** Static code and configuration review (no live flooding or account access)

---

### Finding 1
- **Title:** Shared per-PoP `LOG_LIMIT` allows a single noisy visitor to suppress `rate_limited` telemetry
- **Severity:** Medium
- **Where & how to verify:** In `src/worker.js`, `mayLog(env, kind)` keys `env.LOG_LIMIT` (60/min) only by `event` (`"rate_limited"`, `"report_rejected"`) or accepted `r.code` across all visitors in a Cloudflare PoP. Because `report()` logs `"rate_limited"` on every blocked request past the 10/min per-IP cap, a single client exceeding 60 blocked requests in a minute exhausts the shared `"rate_limited"` log budget for that PoP (reproducible in `test/worker.test.mjs` with a shared `LOG_LIMIT` and two distinct `CF-Connecting-IP` values).
- **Impact and suggested fix:** One noisy IP can blind rate-limit log lines for other visitors in the same region for the remainder of the minute. Document this trade-off explicitly under **T7** in `THREAT_MODEL.md` and rely on Cloudflare Workers HTTP 429/400 metrics (rather than log-line counts alone) for flood alerting, or deduplicate `rate_limited` logging per visitor window.

---

### Finding 2
- **Title:** Header-vs-decoder parser gaps in `guard.js` (ISO BMFF 64-bit/EOF boxes, `avis` sequences, and multi-frame pre-filtering)
- **Severity:** Medium
- **Where & how to verify:** In `public/js/guard.js`:
  1. `isoSize()` rejects any top-level ISO BMFF box with `size < 8`, which mishandles valid `size === 1` (64-bit `largesize`) and `size === 0` (extends to EOF) boxes—causing false `bad_header` rejections on valid HEIC/AVIF files (verifiable in `test/guard.test.mjs` by inserting a 64-bit `free` box before `meta` or setting `meta` size to `0` at EOF).
  2. `sniff()` accepts `avis` (animated AVIF image sequences), even though the maker only uses single frames and `isoSize()` only inspects `meta -> iprp -> ipco -> ispe` rather than sequence track boxes (`moov`).
  3. `sizes["image/jpeg"]` returns on the first SOF marker and `sizes["image/webp"]` trusts `VP8X` canvas dimensions without inspecting the underlying frame chunk—meaning mismatched headers still reach `img.decode()` before `decode()` rejects them with `dimension_mismatch`.
- **Impact and suggested fix:** False positives on valid ISO BMFF files with 64-bit/EOF boxes, and unnecessary attack surface from `avis` sequences. Add `size === 1` (64-bit) and `size === 0` (EOF) handling in `isoSize()`, remove `avis` from `sniff()`, add unit tests in `test/guard.test.mjs`, and clarify in `THREAT_MODEL.md` (**T1**) that header parsing is a fast pre-filter backed by post-decode `dimension_mismatch`.

---

### Finding 3
- **Title:** Query-string requests to `/api/report` bypass `REPORT_LIMIT`
- **Severity:** Low
- **Where & how to verify:** In `src/worker.js`, `if (url.search) return reply(404);` runs before `env.REPORT_LIMIT.limit(...)`. Verify in `test/worker.test.mjs` by sending requests above the `REPORT_LIMIT` threshold to `/api/report?x=1`—every request returns `404` instead of `429`.
- **Impact and suggested fix:** Requests with query strings still invoke the Worker and consume daily Worker request quota without ever hitting `REPORT_LIMIT`. Move `REPORT_LIMIT` ahead of the `url.search` check, and return `reply(429, { "Retry-After": "60" })` *without calling `log()`* when `url.search` is present so arbitrary query strings still never reach Cloudflare Observability.

---

### Finding 4
- **Title:** Security header drift between static assets (`public/_headers`) and `/api/*` (`src/worker.js`)
- **Severity:** Low
- **Where & how to verify:** Compare `HEADERS` in `src/worker.js` against `public/_headers`. The Worker omits `Cross-Origin-Opener-Policy: same-origin` and sends a 3-feature `Permissions-Policy` instead of the 17-feature policy used on static files.
- **Impact and suggested fix:** Not exploitable on empty `204`/`4xx` responses, but weakens baseline consistency if `/api/*` ever serves content. Align `HEADERS` in `src/worker.js` with `public/_headers` and assert `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy` in `test/worker.test.mjs`.

---

### Note on What Held Up
- **XSS / DOM safety:** Strict CSP + Trusted Types (`require-trusted-types-for 'script'; trusted-types 'none'`), zero `innerHTML`, and `safeName` stripping all HTML/shell metacharacters (also preventing shell injection in `setup.js`'s `shasum` snippet).
- **Worker input & log hygiene:** Streaming 96-byte cap ignoring `Content-Length`, strict UTF-8, exact 2-key JSON schema, `invocation_logs: false`, `redact_query_string: true`, and stackless error logging.
- **Image math & memory caps:** Post-decode `w * h` / `Math.max(w, h)` comparison handles EXIF rotation cleanly, and `crop.js` `KEEP = 3600` bounds canvas allocation.
