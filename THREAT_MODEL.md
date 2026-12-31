# Threat model

Who might attack Tilde, how, what stops them, and what's still open.

Last reviewed 31 December 2026, for version 1.8.5 of the Mac app. [ARCHITECTURE.md](ARCHITECTURE.md) explains how each defence works, and [evidence](evidence) holds the test results.

## 1. What there is, and where the boundaries are

- **The static site**, on Cloudflare: https://tildechicken.com/. It serves the pages and short previews of the eight scenes.
- **The Mac app.** It has the eight wallpapers inside and hangs one behind the desktop icons. It runs in Apple's sandbox and can't go online. People get it from this repository's Releases page.
- **The visitor's browser.** "Snap your own" opens the picture, draws it and makes the video there. Pictures, file names and hidden words never leave the visitor's computer.
- **One endpoint**, `POST /api/report`. It accepts a reason from a fixed list, such as `file_too_large`, and nothing else.
- **Publishing:** this repository, GitHub's machine that builds the app from it, and the computer that deploys the site.

```
[Visitor's browser]
   |- pages, scenes, security headers   <-----------  Cloudflare, static files
   |- "Snap your own": opens, draws and saves here. Nothing is uploaded
   |- one word when something fails     ----------->  POST /api/report, with rate limits
   '- "Get tilde"                       <-----------  GitHub Releases, built from this code

[Visitor's Mac]
   '- tilde.app, in a sandbox: the eight, and any video they hand it. No network
```

### The eight scenes

Tree Run, Slow Ride, Deep Pulse, Fully Charged, Rich Soil, Look Closer, Last Light and No Stops. They changed with version 1.1, Slow Ride and Deep Pulse were redrawn for 1.2, and Tree Run got a new passenger in 1.6. Since 1.8 each has a second film, for the lock screen. Each has a folder in [mac/shelf](mac/shelf), and [list.json](mac/shelf/list.json) holds the SHA-256 of every film. Until 24 December 2026 the site offered them as separate files. Those addresses now answer 404.

## 2. What's worth protecting

1. **A visitor's picture**, and the location and camera details hidden in it
2. **A visitor's browser and computer**, which a hostile file could freeze or crash
3. **The app**, so people get the one we made, and it can't be used against them
4. **The log**, which should hold nothing about a visitor and nothing a stranger wrote, so it can be trusted when something goes wrong
5. **The endpoint and its daily allowance** of free requests
6. **The accounts that can change the site:** Cloudflare, GitHub, and the computer that deploys it

We expect people who hand a visitor a hostile picture, people who poke the endpoint with a script, people who'd like to swap the app for their own, and people who get into one of the accounts above.

## 3. Threats and controls

### In the visitor's browser

| # | Threat | What stops it | How we know | What's left |
| --- | --- | --- | --- | --- |
| T1 | A hostile picture freezes the tab or attacks the browser's image decoder | `guard.js` checks size, real file type and dimensions before the decoder sees it, with a 20-second limit. For HEIC and AVIF it reads the whole list of what the file says it is, and every size in it | `test/guard.test.mjs`, including 20,000 damaged files. Try it by hand with `tests/make_fixtures.py` | **Medium.** It reads headers, not whole files. Until 26 December 2026 an animated AVIF could hide what it was at the end of a long list, and a second, bigger size went unread: [the write-up](evidence/2026-12-26-second-look.md). A file that lies about its size is caught only after the browser has decoded it (`dimension_mismatch`), and a decoder bug hidden in valid-looking data would get through. An up-to-date browser is the defence there |
| T2 | A saved wallpaper gives away where a photo was taken | The download is a new file made from drawn pixels, so nothing hidden is copied | `test/browser.mjs` fills photos with marked details, saves them and searches every byte | **Low.** The download is named after the visitor's own file |
| T3 | A file name or typed text runs as script | No `innerHTML`, a strict content policy, and Trusted Types | `test/browser.mjs`, "nasty names and words stay text" | **Low.** Older browsers lack Trusted Types. A browser extension can still change any page it's allowed to |
| T4 | Another site frames the page to trick people into clicking | `frame-ancestors 'none'` and `X-Frame-Options: DENY` | `tests/abuse_checks.py`, section 1 | None known |
| T5 | Someone skips the gate on exports | Nothing does. It runs in the visitor's own browser | Known by design | **Accepted.** Every export is free, so there's nothing to steal. Real enforcement needs a server: see [ARCHITECTURE.md](ARCHITECTURE.md#charging-for-exports-later) |

### At the endpoint

| # | Threat | What stops it | How we know | What's left |
| --- | --- | --- | --- | --- |
| T6 | A stranger writes into our log | The message has to match one exact shape, with a word from our own list. Anything else is refused and counted. Anything after a `?` gets a 404 and no log line | `tests/abuse_checks.py`, sections 3 and 4 | **Low.** This one was real: found and fixed on 23 December 2026. See [the write-up](evidence/2026-12-23-live-checks.md) |
| T7 | The endpoint is flooded | 96-byte limit, 10 requests a minute per visitor, and 60 log lines a minute per kind of event. All three counts are Cloudflare's, kept by each location and approximate | `tests/abuse_checks.py`, sections 4, 6 and 7 | **Low, and accepted.** Down one connection it stops at 10 or 11. Spread over new connections it may not stop at all: on 25 December 2026, 40 of 40 got through. An exact count needs a Durable Object, and we've left that out: it wouldn't save the allowance, and anyone with many addresses gets past a limit per visitor anyway. All they can add is words from our own list. Refused requests still use up the free daily allowance. A big flood could finish it, and then only the counting stops. The 60 lines are shared by everyone at one Cloudflare location, so one noisy visitor can use up that minute's `rate_limited` lines. To see how big a flood really is, use Cloudflare's own count of 429 and 400 answers and not the log. Blocking an attacker before they reach us needs our own domain |
| T8 | Another website uses its visitors' browsers to send us reports | The endpoint refuses any origin but our own | `tests/abuse_checks.py`, section 4 | **Low.** A script can claim any origin, so treat the counts as a hint and not as proof |

### The app and publishing

| # | Threat | What stops it | How we know | What's left |
| --- | --- | --- | --- | --- |
| T9 | Someone hands out a changed copy of the app | GitHub builds it from this code and signs a note saying so. It only builds code that's on `main` and passes `npm test`. Anyone can check theirs with `gh attestation verify`. A version's tag can't be moved or deleted once it's there. The page only links to our own Releases page | `test/site.test.mjs` checks the link and the build steps. On 25 December 2026 a tag was put on the wrong commit by mistake, and [GitHub refused to release it](https://github.com/xtwenty7/tilde/actions/runs/51814542048) | **Medium.** Most people won't check. A copy passed around elsewhere looks the same, and macOS gives both the same warning |
| T10 | Someone gets into the Cloudflare or GitHub account, or a token leaks | Two-step sign-in, which each account has to have switched on. The project holds no keys or tokens, and git ignores the files that usually do | Not tested. Nothing in this repository can check it | **High impact.** They could change the site and where its button points, or change the code and release a bad app with a genuine note. See [RUNBOOK.md](RUNBOOK.md), section A |
| T19 | Someone takes the name, or answers for it, and serves a copy of the site with a different download | The name is locked at Cloudflare and renews by itself. DNSSEC, CAA records, HTTPS only, and records that say we send no mail | [ARCHITECTURE.md](ARCHITECTURE.md) lists the settings and why each one is there | **Low**, as long as the Cloudflare account is safe (T10). A name that only looks like ours is always possible, and `gh attestation verify` still catches a changed app |
| T11 | A library or build tool turns hostile | The page loads nothing from other sites. The one bundled library, mp4-muxer, is kept in the repository. The app uses no libraries at all. Build tools are pinned by `package-lock.json`, and the two GitHub steps that build the app are pinned to exact commits | `npm audit` found no known problems on 31 December 2026. That morning it had three, all from one library that only runs while testing on our own computer. `package.json` now asks for its repaired version | **Medium.** 102 build packages run on the computer that deploys |
| T12 | A hostile video, opened in the app, attacks macOS's video player | The sandbox. A hijacked app still couldn't go online or read other files. It could change the wallpaper, as tilde does. Before that, `Store.copy` takes one ordinary file of up to 4 GB and nothing else. `Store.watchable` then turns away anything macOS can't play, anything with no length, and any picture over 8192 pixels. It looks at every picture in the file, before and after it's turned or stretched. A video may not point at another file or address | `npm test` checks the app has exactly two permissions and one place that opens videos. `Tilde --check` knocks with seven files at every build, and tries the sizes, lengths and copying. On a real Mac: [ten bad videos](evidence/2026-12-25-bad-videos.txt), from `tests/make_videos.py --try`. There are thirteen now | **Low.** It needs a bug in macOS, and a second one to get out of the sandbox. Our checks use the same player, so they can't stop a bug in the player itself |
| T14 | A video, or a macOS update, crashes the app, and it opens the same thing again at every login | The app notes that it's putting something up and clears the note three seconds later. If it finds the note when it opens, it leaves the wall empty and says so. If your own video was the one, it throws its copy away. Since 1.8 it also counts its starts, and forgets the count after ten minutes or when it's closed the normal way. After three bad ones in a row nothing goes up by itself, whatever the cause was. Since 1.7 the menu shows a still and no longer plays anything, so a video of yours is only ever played in one place, the wall and its copy on the lock screen | Read `applicationWillFinishLaunching`. Seen in a real crash on 25 December 2026, made on purpose with `tests/crash.py`, and the count the day after: see [the list](tests/BY_HAND.md), numbers 6 and 19 | **Low.** Something that crashes it more than ten minutes after it starts isn't counted, so it can happen again. That leaves time to open the menu and take it down |
| T15 | Another program swaps your video between the check and the copy | The app opens the file once, asks everything of that one open file, copies no more than it said it held, then checks its own copy, in a folder other apps are kept out of. It checks the copy again each time it goes up | Read `Store.copy` and `Store.adopt` | **Low.** A program outside the sandbox, running as you, can get into that folder if you let it. We don't store a fingerprint of your video, because it would sit in the same place and could be changed just as easily |
| T17 | A macOS update changes the undocumented calls that put the still on your other desktops, and the app crashes when it uses them | They're looked up by name, and if they've gone, the app does without. It never hands them an empty path. If one brings the app down while it's putting something up, T14 stops it happening at every login | Read `Backstage` in `mac/Still.swift`. `Tilde --desktops` says whether they were found | **Medium.** A call that keeps its name but changes its shape would crash the app each time you hang something, until we release a fix. Apple promises nothing about these calls |
| T16 | Your own video leaves something behind | It's by design: a copy stays in the app's folder so it still works after you tidy up, and its first frame becomes the still macOS shows, including on the lock screen | Known by design | **Accepted for now.** Taking it down removes it from the wall, not from the folder. Hanging a different one replaces it |
| T18 | Something we draw on the lock screen hides the password box, fools someone, or stays there after unlocking | It's off until you switch it on. The window is see-through over the clock and the password, can't be clicked or typed into, and never listens to keys. It goes when you unlock, just before a screen changes, when a screen saver starts, and when someone else signs in. The first two it also checks for itself; for the others it takes macOS's word. Any program can send that word, so before it draws anything it asks macOS whether the screen really is locked, and if macOS won't put it there it comes down. Since 1.8 "locked" also means that it's you at the screen, not another account | `Tilde --check` tests the see-through parts on six sizes of screen. `npm test` checks the window. `tests/shake_screen.py` changes the screen while it's locked, and `tests/fake_lock.py` lies about it. Tried on a real Mac with macOS 26.7, with one screen and with two. [Nine tests by hand](tests/BY_HAND.md), and [a second AI](evidence/2026-12-25-lock-screen-review.md) went through the code. Pulling the charger out while it's locked, and a long message on the lock screen, went fine too. Still to try: a second account, and a real monitor pulled out while it's locked | **Low.** This one was real: in 1.5, a monitor that came or went while the Mac was locked could leave the wallpaper over the password box. Found and fixed on 25 December 2026, in 1.5.3 and 1.5.4. See [the write-up](evidence/2026-12-25-lock-screen.md). It still rests on where macOS 14 to 26 put the password, and Apple could move it. The see-through part is made for one account. A long message of your own fits inside it, because macOS cuts one off after four lines. A row of accounts could reach past it and be partly covered. The box where you type sits in the middle, inside it. A program already running as you can send the wallpaper away, or bring it back over your screen saver, by pretending to be macOS. It can't unlock anything that way. A video of your own shows there too, to anyone who walks past: see T16. The calls are undocumented, as in T17. The app also keeps its last 24 notes about the lock screen, and since 1.7 its last 24 about the wall: when tilde opened, how many minutes your Mac was away, and whether the film was moving. They have the time but not the date, never say what you hung, and stay in its own settings |
| T13 | We teach people to click past Apple's warning, and someone else uses that habit against them | The page says why the warning is there, says to do it only for something you trust, and shows how to check. It never gives a command that skips the check, or says to turn Gatekeeper off | Read the page | **Accepted, and it's a real cost.** The fix is Apple's paid signing, at $99 a year |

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
- Giving the app permission to go online, for example to fetch new scenes
- Moving to our own domain
- Adding or swapping a scene
