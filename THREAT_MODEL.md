# Threat model

Who might attack Tilde, how, what stops them, and what's still open.

Last reviewed 24 December 2026, against Worker version `7f68c413-d014-4767-aced-962be824891b`. [ARCHITECTURE.md](ARCHITECTURE.md) explains how each defence works, and [evidence](evidence) holds the test results.

## 1. What there is, and where the boundaries are

- **The static site**, on Cloudflare: https://tilde-wallpapers.tilde-live.workers.dev/. It serves the pages and eight downloadable scenes.
- **The visitor's browser.** "Snap your own" opens the picture, draws it and makes the video there. Pictures, file names and hidden words never leave the visitor's computer.
- **One endpoint**, `POST /api/report`. It accepts a reason from a fixed list, such as `file_too_large`, and nothing else.
- **Publishing:** this repository, and the computer that deploys it.

```
[Visitor's browser]
   |- pages, scenes, security headers   <-----------  Cloudflare, static files
   |- "Snap your own": opens, draws and saves here. Nothing is uploaded
   '- one word when something fails     ----------->  POST /api/report, with rate limits
```

### The eight scenes

Each scene is one MP4 and two stills, so there are 24 files to download. The SHA-256 of every one is in [public/SHA256SUMS.txt](public/SHA256SUMS.txt).

| Scene | Video | Stills |
| --- | --- | --- |
| Walk Home | `wallpapers/walk-home.mp4` | `stills/walk-home-wide.jpg`, `-tall.jpg` |
| Night Train | `wallpapers/night-train.mp4` | `stills/night-train-wide.jpg`, `-tall.jpg` |
| One Window | `wallpapers/one-window.mp4` | `stills/one-window-wide.jpg`, `-tall.jpg` |
| Drift | `wallpapers/drift.mp4` | `stills/drift-wide.jpg`, `-tall.jpg` |
| Lantern Boat | `wallpapers/lantern-boat.mp4` | `stills/lantern-boat-wide.jpg`, `-tall.jpg` |
| Quicksilver | `wallpapers/quicksilver.mp4` | `stills/quicksilver-wide.jpg`, `-tall.jpg` |
| Every Sea | `wallpapers/every-sea.mp4` | `stills/every-sea-wide.jpg`, `-tall.jpg` |
| Dead Stare | `wallpapers/dead-stare.mp4` | `stills/dead-stare-wide.jpg`, `-tall.jpg` |

Walk Home replaced Evergreen on 24 December 2026. Evergreen's old addresses answer 404.

## 2. What's worth protecting

1. **A visitor's picture**, and the location and camera details hidden in it
2. **A visitor's browser and computer**, which a hostile file could freeze or crash
3. **The downloads**, so people get the file we made
4. **The log**, which should hold nothing about a visitor and nothing a stranger wrote, so it can be trusted when something goes wrong
5. **The endpoint and its daily allowance** of free requests
6. **The accounts that can change the site:** Cloudflare, GitHub, and the computer that deploys it

We expect people who hand a visitor a hostile picture, people who poke the endpoint with a script, people who'd like to swap a download for their own file, and people who get into one of the accounts above.

## 3. Threats and controls

### In the visitor's browser

| # | Threat | What stops it | How we know | What's left |
| --- | --- | --- | --- | --- |
| T1 | A hostile picture freezes the tab or attacks the browser's image decoder | `guard.js` checks size, real file type and dimensions before the decoder sees it, with a 20-second limit | `test/guard.test.mjs`, including 20,000 damaged files. Try it by hand with `tests/make_fixtures.py` | **Medium.** It reads headers, not whole files. A file that lies about its size is caught only after the browser has decoded it (`dimension_mismatch`), and a decoder bug hidden in valid-looking data would get through. An up-to-date browser is the defence there |
| T2 | A saved wallpaper gives away where a photo was taken | The download is a new file made from drawn pixels, so nothing hidden is copied | `test/browser.mjs` fills photos with marked details, saves them and searches every byte | **Low.** The download is named after the visitor's own file |
| T3 | A file name or typed text runs as script | No `innerHTML`, a strict content policy, and Trusted Types | `test/browser.mjs`, "nasty names and words stay text" | **Low.** Older browsers lack Trusted Types. A browser extension can still change any page it's allowed to |
| T4 | Another site frames the page to trick people into clicking | `frame-ancestors 'none'` and `X-Frame-Options: DENY` | `tests/abuse_checks.py`, section 1 | None known |
| T5 | Someone skips the gate on exports | Nothing does. It runs in the visitor's own browser | Known by design | **Accepted.** Every export is free, so there's nothing to steal. Real enforcement needs a server: see [ARCHITECTURE.md](ARCHITECTURE.md#charging-for-exports-later) |

### At the endpoint

| # | Threat | What stops it | How we know | What's left |
| --- | --- | --- | --- | --- |
| T6 | A stranger writes into our log | The message has to match one exact shape, with a word from our own list. Anything else is refused and counted. Anything after a `?` gets a 404 and no log line | `tests/abuse_checks.py`, sections 3 and 4 | **Low.** This one was real: found and fixed on 23 December 2026. See [the write-up](evidence/2026-12-23-live-checks.md) |
| T7 | The endpoint is flooded | 96-byte limit, 10 requests a minute per visitor, and 60 log lines a minute per kind of event | `tests/abuse_checks.py`, sections 4 and 6 | **Low.** Refused requests still use up the free daily allowance. A big flood could finish it, and then only the counting stops. The 60 lines are shared by everyone at one Cloudflare location, so one noisy visitor can use up that minute's `rate_limited` lines. To see how big a flood really is, use Cloudflare's own count of 429 and 400 answers and not the log. Blocking an attacker before they reach us needs our own domain |
| T8 | Another website uses its visitors' browsers to send us reports | The endpoint refuses any origin but our own | `tests/abuse_checks.py`, section 4 | **Low.** A script can claim any origin, so treat the counts as a hint and not as proof |

### Downloads and publishing

| # | Threat | What stops it | How we know | What's left |
| --- | --- | --- | --- | --- |
| T9 | A download is swapped or damaged | Published checksums, checked by `npm test` before every deploy | `test/site.test.mjs` | **Medium.** The checksums sit on the same site as the files, so they prove nothing if T10 happens |
| T10 | Someone gets into the Cloudflare or GitHub account, or a token leaks | Two-step sign-in, which each account has to have switched on. The project holds no keys or tokens, and git ignores the files that usually do | Not tested. Nothing in this repository can check it | **High impact.** They could change the site, the files and the checksums together. See [RUNBOOK.md](RUNBOOK.md), section A |
| T11 | A library or build tool turns hostile | The page loads nothing from other sites. The one bundled library, mp4-muxer, is kept in the repository. Build tools are pinned by `package-lock.json` | `npm audit` found no known problems on 24 December 2026 | **Medium.** 102 build packages run on the computer that deploys |
| T12 | The Mac app we point people to goes bad | We link to Wallpaper Play in the Mac App Store and to Wallper's own site | Not tested | **Low.** Both are made by other people, and we can't check their updates |

## 4. Out of scope

Tilde doesn't have these yet, so there's nothing to defend:

- User accounts, sign-in and sessions
- Payments and payment messages from a provider
- Email from our own domain (SPF, DKIM and DMARC)

And these are beyond what a small site can do:

- Cloudflare or GitHub itself being broken into
- A visitor's computer that's already infected
- Bugs in browsers that nobody has found yet

## 5. When to review this again

Do it before any of these ship, because each one changes the answers above:

- Taking payments, or locking anything
- Accepting uploads
- Adding accounts, cookies, analytics or anything loaded from another site
- Releasing the Mac app, which has to be signed and notarized by Apple before strangers should trust it. MP4s and JPGs don't need that
- Moving to our own domain
- Adding or swapping a scene
