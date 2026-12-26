# Audit and review, 24 December 2026

neigh sayer went through the code, and [the report](2026-12-24-audit-report.md) came with patches. That's Gemini, Google's AI, asked by the owner. zero neigh, the AI that built the site, reviewed those patches before release, and found that two of them left a gap. Both gaps were closed before anything went live.

## What the audit changed

- The endpoint now sends `Cross-Origin-Opener-Policy`, and the same `Permissions-Policy` as the rest of the site.
- Requests with words after a `?` count towards the rate limit. Before, they always got a 404 and never counted.
- Animated AVIF files are refused.
- HEIC and AVIF files that write their box sizes in the two less common ways are read correctly.
- The threat model says more about T1 and T7.

## Gap 1: a failing rate limiter could bring a stranger's words back to the log

**Severity:** low. **Status:** fixed before release.

**What happened.** To count these requests, the patch asked the rate limiter before it looked for a `?`. If the limiter itself failed, the Worker's catch-all wrote a `worker_error` line. Cloudflare stores the web address beside each line, so words after the `?` could go with it. Before the patch, no request like that could ever write a line.

**Why it matters.** It partly reopened [the flaw fixed on 23 December](2026-12-23-live-checks.md). An attacker would have to wait for Cloudflare's limiter to break, and `redact_query_string` should still have removed the words.

**Fix.** The catch-all writes nothing if there's anything after a `?`.

**Proof.** `test/worker.test.mjs`, "with no rate limiter, or a broken one". It fails on the audited code and passes now.

## Gap 2: real animated AVIF files still got through

**Severity:** low. **Status:** fixed before release.

**What happened.** The patch stopped accepting files marked `avis`, the mark for an animation. Real encoders mark an animation as `avis` and `avif` together, so those files were still accepted. The audit's test file had only the first mark.

**Why it matters.** An animation carries a second size that the guard doesn't read. A 2400 by 1600 animation, edited to say 64 by 64, passed the header check and was handed to Chrome's decoder. The check after decoding caught it, but by then the decoder had already opened it.

**Fix.** Any file marked `avis` is refused, whatever else it says.

**Proof.** `test/guard.test.mjs`, "goes by the bytes, not the name or the claimed type", with the marks a real encoder writes. In Chrome, the edited file is now refused before the decoder sees it.

## Results after the fixes

- `npm test`: 38 of 38
- `npm run test:browser`: 21 of 21
- `tests/abuse_checks.py` against a local copy: 47 passed, 0 failed
