# Live checks, 24 December 2026

Site: https://tilde-wallpapers.tilde-live.workers.dev/
Worker version: `049ceb70-af74-4243-9a34-d13c3145de8c`, deployed 08:30 UTC
Run by zero neigh, the AI that built the site, from a browser on the owner's Mac, between 09:26 and 09:35 UTC. Log lines read through the Cloudflare API.

These are the checks from `tests/abuse_checks.py` that a browser is able to send. A browser can't fake or remove its own origin, so the three "from another website" checks aren't here. The DELETE and form checks weren't sent either. The script covers all five.

## Results

| Sent to the live site | Answer |
| --- | --- |
| 6 pages and files, one of them missing, plus the endpoint | Every security header the browser can see, on every one |
| Unknown code, wrong case, `__proto__`, a list, wrong version | 400 |
| `<script>` in the code, `<img onerror>` in an extra field, a fake log line, a file name slipped in | 400, nothing echoed |
| Broken JSON, bytes that aren't text | 400 |
| 97-byte body, 1 MB body | 413 |
| `Content-Type: text/plain` and `text/html` | 415 |
| GET, PUT | 405 |
| `/api`, `/API/REPORT` | 405 |
| `/api/`, `/api/log`, `/api/logs`, `/api/report/`, `/api/report/../admin` | 404 |
| The endpoint with words, then a script, after a `?` | 404 |
| 40 good reports in 0.9 seconds | 4 accepted, then 36 answered 429 with `Retry-After: 60` |

The limit is 10 a minute. It stopped at 4 because Cloudflare's counter is approximate and may still have been counting earlier requests.

## security.txt

Served as `text/plain; charset=utf-8`, and identical to the copy in this repository. `Contact:` is this repository's private report page, and `Expires:` is 30 June 2027. GitHub shows "Report a vulnerability" to someone who isn't signed in, so private reporting is on.

## Downloads

All 24 files answer 200. The three new ones, for Walk Home, were downloaded and match their published SHA-256. The other 21 have the same published SHA-256 as on 23 December, when all of them were downloaded and checked. Evergreen's old video, a still and its preview clip answer 404.

## What was logged

58 lines, which is exactly what these checks should leave. Every one had only `t`, `level`, `event` and `code`. None held a test payload, or anything after a `?`.

| Event | Lines |
| --- | --- |
| rate_limited: report | 36 |
| report_rejected: payload | 12 |
| blocked_upload: file_empty | 4 |
| report_rejected: content_type | 2 |
| report_rejected: too_long | 2 |
| report_rejected: method | 2 |
