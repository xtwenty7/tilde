# Launch checks, 24 December 2026

The day tilde became a Mac app. App: version 1.0, build 5. Site: Worker version `8a23432d-6825-4206-b784-114d3d546f83`, deployed 23:12 UTC.

## The site

Run by the owner: `tests/abuse_checks.py` against the live site, 23:12 to 23:15 UTC. **47 passed, 0 failed.** The output is in [2026-12-24-abuse-checks-live.txt](2026-12-24-abuse-checks-live.txt). In the burst test, 8 of 40 requests got through before it started answering 429. The limit is 10 a minute, and Cloudflare's counter is approximate.

Checked by zero neigh, the AI that built the site, in a browser, just after:

- The page has one download, and it leads to this repository's own release.
- The old wallpaper, still, checksum and manifest addresses answer 404.
- No errors on the page.

## The app

GitHub built it from commit `ba35116`, on its own machine, in 4 minutes 30 seconds. The first two tries never started, because GitHub had no free Apple silicon Mac within 15 minutes. It builds on an Intel one now, for both kinds of Mac.

zero neigh downloaded the released `tilde.dmg` and unpacked it:

| Checked | Result |
| --- | --- |
| SHA-256 | `efaa4f4cab977972f8a9ce5a667ecc8f347d8919ee5ff6b1358635349c59458a`, the same as on the release page |
| Permissions | Two: Apple's sandbox, and reading a file you hand it |
| The eight wallpapers | All match their fingerprints |
| Built for | Apple silicon and Intel |
| Home folders or personal names in the program | None found |
| GitHub's signed note | It's listed for this file. Not yet checked with `gh attestation verify` |

## Opening it as a stranger

The owner deleted their own copy, downloaded the release in Chrome on macOS 26.7 and opened it. Two things on our page were wrong, and both were fixed before the site went live:

- macOS makes "Move to Bin" the bright button. Our drawing had made "Done" the bright one.
- After "Open Anyway" there's a second window that asks again. Our steps didn't mention it.

## Not tested yet

Safari, a real phone, macOS 13 to 15, an Intel Mac, a hostile video, and a person trying to break in.
