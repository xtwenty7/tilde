# How Tilde is put together

## The short version

Tilde is static files on Cloudflare, plus one very small endpoint, plus a Mac app that GitHub builds. "Snap your own" runs entirely in the visitor's browser. So there are four places worth defending, and most of the work is in the first.

```
 visitor's picture                      Cloudflare
 -----------------                      ----------
        |                               static files  ->  _headers (CSP, HSTS and so on)
        v
 [1] guard.js  size, type, pixels       [3] POST /api/report
        |  refused: one word  --------->    whitelist, size cap, origin, rate limit
        v                                       |
     the browser's own decoder                  v
        |                                   one line of JSON: time, level, event, code
        v
 [2] the page  text only, never HTML
        |
     WebGL drawing -> video encoder -> the visitor's Downloads folder
```

The picture, its name and any hidden words never cross to the right-hand side.

## 1. Pictures: `public/js/guard.js`

The danger with a hostile picture is to the person opening it: a frozen or crashed tab, or a bug in the browser's image decoder. Every file is checked before the decoder sees it, cheapest check first.

| Check | Limit | Stops |
| --- | --- | --- |
| Size | 30 MiB, checked before reading | Running out of memory |
| First bytes | JPEG, PNG, WebP, HEIC and still AVIF only. The name and claimed type are ignored | SVG with scripts, HTML, renamed files, formats it has no need for |
| Width and height, read from the file's own header | 16 to 12,000 a side, 50 megapixels in all | Decompression bombs: a 200-byte PNG can claim 2.5 billion pixels |
| The parser itself | 400 small reads, 1 MiB of metadata, 4,096 boxes | Files built to keep the checker looping |
| After decoding | No bigger than the header promised | Files that lie about their size |
| Time | 20 seconds to decode | Files that are slow on purpose |

A 48-megapixel phone photo fits. The tests throw 20,000 damaged files at the parser, and every one gets a clean yes or no.

**Hidden details.** Photos carry location, camera and owner information. None of it is copied, because nothing is copied: the picture is drawn to a canvas, the canvas is read as pixels, and a new file is made from a drawing of those pixels. `npm run test:browser` proves it with a JPEG, a PNG and a WebP stuffed with marked details, by saving each one and searching every byte of the result. Two things do carry over: the download is named after your file, and hidden words are in the picture because you asked for them.

## 2. The page

- Text goes in as text. There's no `innerHTML` or anything like it, and `require-trusted-types-for 'script'; trusted-types 'none'` makes browsers that support it refuse even if one slips in later.
- The policy starts from `default-src 'none'` and allows only this site's own files, plus `blob:` for pictures and video made on the page. No inline script or style, no other hosts, no framing, no forms.
- A file name is only used to name the download, cut down to letters, digits, spaces, `-` and `_`.
- There are no cookies, no accounts, no analytics and no third-party scripts. Fonts are hosted here.
- Animation stops when the tab is hidden or the window loses focus. On a phone or tablet only the first counts, because Safari there often says a page has no focus while you're looking at it. Saving a video carries on.

### The address

`tildechicken.com` is the only address. `www` and the old `workers.dev` address send you there (`src/moved.js`). Most of what protects an address isn't code, so it's written down here:

| Set in Cloudflare | Why |
| --- | --- |
| HTTP/3 off | Safari on the Mac sometimes froze while it loaded several previews over HTTP/3. A site this size loses nothing by using HTTP/2 |
| HTTP goes to HTTPS, TLS 1.2 or newer | Nobody reads or changes the page on its way |
| Browser cache follows our own headers | The default makes browsers keep old files for four hours after an update |
| Email hiding off | It rewrites the page and adds a script we didn't write |
| Network error reports and visitor analytics off | Both have visitors' browsers send reports to Cloudflare. Analytics is on by default for a new name, and adds a script to the page. Our content policy blocks that script, but it shouldn't be there at all |
| DNSSEC | Nobody can answer for our name with a different address |
| CAA records | Only the certificate authorities Cloudflare uses may make a certificate for our name |
| SPF, DKIM, DMARC and MX records that say "no mail" | We send none, so anything that claims to come from us gets refused |
| Registrar lock and auto-renew | Nobody moves the name away, and it doesn't run out |

HSTS is on, but the name isn't on the browsers' preload list. That's hard to undo, so it can wait until we're sure we're staying.

## 3. The endpoint: `src/worker.js`

`POST /api/report` takes `{"v":1,"code":"file_too_large"}` and answers 204. It exists to show when people are being blocked, or when something is being probed.

| Rule | Answer if broken |
| --- | --- |
| At most 10 requests a minute from one visitor (an IPv6 home counts as one) | 429 |
| POST | 405 |
| Nothing after a `?` in the address | 404, never logged, but it counts towards the 10 |
| From this site's own pages | 403 |
| JSON | 415 |
| 96 bytes at most, counted while reading, whatever the header claims | 413 |
| Exactly those two fields, and a code from the list | 400 |

If the rate limiter is missing or broken, the endpoint refuses to work rather than run without it.

The origin check stops other websites using a visitor's browser to send reports. It doesn't stop someone with a script, who can claim any origin. So treat the counts as a hint, not evidence. The worst they can do is add words from our own list to our own log, at a limited rate.

**What's logged:** `{"t":"2026-12-23T09:41:00.000Z","level":"info","event":"blocked_upload","code":"file_too_large"}`. No visitor's address, browser, file name, message or stack. The log is written from words in the source, not from what was sent. Cloudflare's own per-request logs are switched off (`invocation_logs: false`), because they'd include addresses and headers. Cloudflare still stores a few things beside each line: the method, the web address asked for, the account and Worker IDs, and its own request IDs. A web address can carry text, so the Worker refuses anything after a `?` without logging it, and `redact_query_string` removes it as a second line of defence. That gap was found by testing the live site on 23 December 2026: see [evidence](evidence/2026-12-23-live-checks.md). Everyone together can write at most 60 lines a minute of each kind.

The visitor's address is used as a counter key for the rate limit and isn't stored by us. Cloudflare still sees it, as any host does. Browsers with Global Privacy Control on don't send reports at all.

## 4. The Mac app: `mac/`

Four Swift files, no libraries. It draws a window behind the desktop icons and plays a video in it.

**What it's allowed to do** is in `mac/Tilde.entitlements`, and there are two lines: run inside Apple's sandbox, and read a file the user hands it. It has no permission to use the network, so it can't download, update itself or report anything, whatever a bug or a hostile video made it try. macOS enforces that, not our code. `npm test` fails if a third permission turns up.

**The eight wallpapers are inside it,** each with a second film for the lock screen. The SHA-256 of both is in `mac/shelf/list.json`, and the app checks it before it plays the file. That catches damage. It isn't protection from someone who can already change files inside the app, because they could change the list too.

**Your own video** is copied into the app's own folder and opened by macOS's video player. A hostile one is the biggest risk the app takes, and the sandbox is what limits it. Everything from outside comes through one door, `Store.adopt`: it opens one ordinary file of up to 4 GB, copies it, then checks the copy, so what was checked is what gets played. The video has to be playable and have a length, and may not point at any other file or address. Every picture in it has to fit in 8192 pixels, after it's been turned or stretched too. If the app goes down while putting something up, or while showing your own video in the menu, it doesn't try that again by itself. If your own video did it, tilde's copy is thrown away.

**The still underneath.** While you swipe between desktops, in the previews at the top and on the lock screen, macOS shows its own wallpaper and not an app's window. So `mac/Still.swift` sets that to a still of whatever is hung, on every desktop, notes what was there, and puts it back when you take it down or quit. Three things to know:

- The public call only reaches the desktop you're on. The others need calls Apple doesn't document (`DesktopPictureSetDisplayForSpace` and three more), looked up by name. If an update removes them, each desktop gets its still when you visit it.
- An app can't put back a moving wallpaper, only a picture. The page and the menu both say so.
- The note is the old picture's path and how it fitted the screen. It stays in the app's own folder, and the picture itself is never opened.

**The lock screen.** macOS hides every app's windows there and shows the still. With "alive on the lock screen" switched on, `mac/Lock.swift` lays a film over that still, moving. For the eight, the still is the first frame of that film. Eight things to know:

- It starts when macOS says you've locked. Any program can send those words, so it waits for macOS's own record to agree before it makes anything, and takes it all down again if macOS won't put it on the lock screen.
- It never covers the clock, the menu bar or the place where you type your password. Those parts are see-through, and `Tilde --check` tests that on six sizes of screen at every build.
- Its window can't be clicked or typed into, and the code has nothing in it that listens to keys. `npm test` fails if that changes.
- Those see-through parts are cut for one size of screen. macOS says so just before a screen changes, so everything comes down first, and is cut again once the new screen has settled.
- Nothing moves near the clock and the password, so nothing there may be caught in mid-air. Each of the eight has a scene for the lock screen where whatever is in the middle can stand still, and anything that falls or flies does it at the sides.
- A wallpaper from "snap your own" is one film for both places. Its light keeps still where those see-through parts are, on every size of screen. `engine/engine.js` has the numbers, and `npm test` compares them with the app's.
- It goes when macOS says you've unlocked, when a screen saver starts, or when someone else signs in. It also checks for itself every second and a half, in case that word never comes.
- It uses five calls Apple doesn't document. macOS 27 closed that door, so the switch is only offered on macOS 14 to 26. It's off until you switch it on, and if it ever brings the app down it switches itself off.

**The download.** A version tag makes GitHub build the app from this repository, on its own machine, and publish it on the Releases page with a signed note that says which commit it came from. Anyone can check theirs:

```sh
gh attestation verify ~/Downloads/tilde.dmg -R xtwenty7/tilde
```

This is stronger than a checksum on our own site, because someone who breaks into the site can't forge it. It proves where the file came from. It doesn't prove the code is good, and it doesn't help if someone gets into the GitHub account and changes the code.

**It isn't signed with Apple.** That costs $99 a year and we've chosen not to pay it, so macOS warns each new person once and makes them allow the app by hand. The page says so before they download. What's lost is real: Apple hasn't scanned it, and can't switch it off everywhere if it ever went bad.

## Charging for exports later

`authorize()` in `public/js/exports.js` is asked before every save. All exports are free today. Changing one word locks one, and the page already knows what to say.

**This is not enforcement.** The code that makes the full-size video is already on the visitor's machine. They can change `authorize` to always say yes, or call the engine from the browser's console. Hiding or scrambling the code only slows that down. Three ways to make it real, cheapest first:

1. **Sell something the free version doesn't contain.** Extra scenes or a better engine, sent only after a server has checked the payment. Once someone has it they can share it, as with any download.
2. **Do the paid part on a server.** Then pictures have to be uploaded, which breaks the promise that they never leave the device, and brings storage, deletion, moderation and much tougher file checks. `guard.js` would need repeating on the server, because the browser's copy can be skipped.
3. **Trust people.** Keep the soft gate and price it so that most don't bother getting round it.

Whichever it is, prices and purchases have to be checked on the server and never taken from the page.

## Known limits

- The guard reads headers, not whole files. A decoder bug triggered by valid-looking data would still reach the decoder. Keeping browsers up to date is the defence there.
- HEIC opens only where the system supports it, mainly Safari.
- For HEIC and AVIF the guard goes by the biggest size listed in the file, including padding, so a picture right at the limit can be refused. If any size in the list is over the limit, it's refused too.
- Trusted Types needs a recent browser. In older ones the rest still applies.
- The rate limits are per Cloudflare location and approximate.
- A big enough flood on the endpoint could use up a day's free Worker requests. The site itself would stay up, because static files don't count towards that. Only the counting would stop.
