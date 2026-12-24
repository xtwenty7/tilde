# How Tilde is put together

## The short version

Tilde is static files on Cloudflare, plus one very small endpoint. "Snap your own" runs entirely in the visitor's browser. So there are three places worth defending, and most of the work is in the first.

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
- Animation stops when the tab is hidden or the window loses focus. Saving a video carries on.

HSTS can't be preloaded on a workers.dev address. Do that once there's a domain.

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

## Downloads

Every download's SHA-256 is in `public/SHA256SUMS.txt` and on the page, written by `npm run manifest` and checked by `npm test`, which runs before every deploy. That catches a broken or swapped file. It can't help if someone takes over the Cloudflare account, because they could change both. Publishing the checksums somewhere else too, such as a signed GitHub release, would cover that.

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
- For HEIC and AVIF the guard uses the biggest size listed in the file, including padding, so a picture right at the limit can be refused.
- Trusted Types needs a recent browser. In older ones the rest still applies.
- The rate limits are per Cloudflare location and approximate.
- A big enough flood on the endpoint could use up a day's free Worker requests. The site itself would stay up, because static files don't count towards that. Only the counting would stop.
