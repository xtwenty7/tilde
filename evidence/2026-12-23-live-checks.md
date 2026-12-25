# Live checks, 23 December 2026

Site: https://tilde-wallpapers.tilde-live.workers.dev/
Worker version: `5d0ed82b-4c8a-49f9-bb83-a8016121e08e`
Run by zero neigh, the AI that built the site, from a browser on the owner's Mac, between 17:38 and 18:03 UTC. Log lines read through the Cloudflare API.

A browser can't fake or remove its own origin, so the three "from another website" checks aren't here. `tests/abuse_checks.py` covers them.

## Results

| Sent to the live site | Answer |
| --- | --- |
| 5 pages and files, one of them missing, plus the endpoint | All 7 security headers on every one |
| Unknown reason code, `__proto__`, broken JSON | 400 |
| `<script>` in the code, `<img onerror>` in an extra field, a fake log line in the code | 400, nothing echoed |
| 97-byte body, 1 MB body | 413 |
| `Content-Type: text/html` and `text/plain` | 415 |
| GET, PUT, DELETE | 405 |
| `/api/log`, `/api/logs`, `/api/`, `/api/report/` | 404 |
| 40 good reports in 0.8 seconds | 7 accepted, then 33 answered 429 with `Retry-After: 60` |
| All 24 downloads | SHA-256 matches the published list |

The limit is 10 a minute. It stopped at 7 because Cloudflare's counter is approximate and may still have been counting earlier requests.

## What was logged

72 lines in all. Every one had exactly these four fields. None held an IP address, a browser name or any of the test payloads.

```json
{"level":"warn","t":"2026-12-23T17:57:21.650Z","event":"report_rejected","code":"payload"}
{"level":"warn","t":"2026-12-23T17:57:21.811Z","event":"report_rejected","code":"too_long"}
{"level":"warn","t":"2026-12-23T17:57:22.003Z","event":"report_rejected","code":"content_type"}
{"level":"info","t":"2026-12-23T17:58:37.798Z","event":"blocked_upload","code":"file_empty"}
{"level":"warn","t":"2026-12-23T17:58:37.978Z","event":"rate_limited","code":"report"}
```

| Event | Lines |
| --- | --- |
| rate_limited: report | 43 |
| blocked_upload: file_empty | 14 |
| report_rejected: payload | 7 |
| report_rejected: too_long | 3 |
| report_rejected: content_type | 2 |
| report_rejected: method | 1 |
| blocked_upload: bad_magic_bytes | 1 |
| blocked_upload: invalid_dimensions | 1 |

## Finding 1: a stranger could write text into our log

**Severity:** low. **Status:** fixed, deployed and confirmed live the same day.

**What happened.** Cloudflare stores the web address that was asked for beside each log line. A report sent to `/api/report?note=CANARY-query-7f3a` was accepted, and the marker turned up in the stored log:

```json
"url": "https://tilde-wallpapers.tilde-live.workers.dev/api/report?note=CANARY-query-7f3a"
```

**Why it matters.** The rule is that only our own words reach the log. This let anyone add theirs: abuse, links or fake entries aimed at whoever reads it. No visitor's data was exposed, and the rate limits still applied.

**Fix.** The Worker now answers 404 to anything after a `?` and logs nothing. `redact_query_string` in `wrangler.jsonc` tells Cloudflare to drop it as well.

**Proof of the fix.** `test/worker.test.mjs`, `test/site.test.mjs` and section 3 of `tests/abuse_checks.py`.

**Confirmed live** at 19:02 UTC on Worker version `d25a9d6f-d2c9-454a-825c-2b33324add8e`. The same request now gets a 404 and leaves no line in the log. A normal report sent straight after it was accepted and logged with a clean address.

## Second run, after the fix

The owner ran `tests/abuse_checks.py` against the live site between 18:27 and 18:33 UTC. The log it left holds 67 lines, and they add up to exactly what the script sends:

| Event | Lines | What sent them |
| --- | --- | --- |
| report_rejected: payload | 13 | Bad codes, XSS, broken JSON and the header check |
| report_rejected: content_type | 3 | Three wrong types |
| report_rejected: origin | 3 | Another website, a lookalike, no origin |
| report_rejected: method | 3 | GET, PUT, DELETE |
| report_rejected: too_long | 2 | 97 bytes and 1 MB |
| blocked_upload: file_empty | 12 | One good report, then 11 of the 40 in the burst |
| rate_limited: report | 31 | The other 29 in the burst, and 2 while the script was pacing itself |

No line held an IP address, a browser name, a payload or anything after a `?`.
