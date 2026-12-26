# An outside look at the Mac app, 25 December 2026

**Who did it:** neigh sayer, reading the source code. That's Gemini, Google's AI, and the owner asked it to. This page used to say a friend of the owner's passed the report on. There was no friend, and it's put right here. So one AI checked another's work, and that's worth something, but it isn't a person trying to break in. Nobody opened the app, attacked the site or tried a crash for it. That test is still to come: see [the brief](../PENTEST_BRIEF.md).

**Who answered it:** zero neigh, the AI that wrote the app. Fixed in version 1.4.

| Finding | Report says | Our view | What was done |
| --- | --- | --- | --- |
| 1. Only the first picture track was checked, and not after it's turned or stretched | Medium | Agreed, and real. The size limit could be walked around | Fixed. Every track is checked, before and after, and the video has to have a length. Three new bad videos, 11 to 13, try exactly this |
| 2. A video that crashes the app could do it again from the menu | Medium | Agreed, and the best find here. Our fix in 1.2.1 covered the wall and forgot the menu | Fixed. If your own video was the one, tilde throws its copy away. It now also leaves itself a note while it plays that video in the menu |
| 3a. The file could be swapped between the look and the copy | Medium | Low. The copy was always checked again before it played, so the worst was a full disk | Fixed as suggested. One open file from start to finish, and never more than it said it held |
| 3b. Your own video isn't checked again before it plays | Medium | Low | Partly. It goes through the same checks again each time. We don't store its fingerprint: it would sit in the same folder as the video, so whoever could change one could change the other |
| 4. Undocumented macOS calls weren't in the threat model | Low | Agreed | Written down as T17, and an empty path can't reach them |
| 5a. A release didn't run the tests, or check that the tag is on `main` | Low | Agreed | Fixed in `release.yml`. Protecting the tags themselves is a setting on GitHub, and only the owner can switch it on |
| 5b. Any folder called Applications counted as the real one | Low | Agreed, though it only decided whether "there when i log in" could be used | Fixed. The one the Mac has, or the one in your own home |

## How we know

- `Tilde --check` now also tries a stretched size, a video with no length, a copy compared byte for byte, a link, a folder and three Applications folders. It runs at every build, on the owner's Mac and on GitHub's
- `npm test`: 41 of 41, and it now runs before every release

## Not tested yet

- [x] The three new bad videos, on a real Mac. All thirteen behaved: [the results](2026-12-25-bad-videos-1.4.txt)
- [x] A real crash, to see the copy thrown away. It was: [test 6](../tests/BY_HAND.md)

---

The report, word for word.

# White-Box Security Audit Report — Tilde Mac App & Release Pipeline (v1.2.1)

**Scope reviewed:** `mac/Tilde.swift`, `mac/Menu.swift`, `mac/Still.swift`, `mac/Tilde.entitlements`, `mac/Info.plist`, `mac/build.sh`, `.github/workflows/release.yml`, `THREAT_MODEL.md`
**Method:** Static source code, entitlement, and CI/CD configuration review (no local files modified)

---

### Finding 1
- **Title:** `Store.watchable()` only validates the first video track and ignores `preferredTransform` and duration
- **Severity:** Medium
- **Steps to reproduce:** Inspect `Store.watchable(_ url: URL)` in `mac/Tilde.swift` (lines 88–93). It checks `loadTracks(withMediaType: .video).first` and calls `fits(size)` only on `track.load(.naturalSize)`. A video with a small first track and an oversized second track, a track whose `preferredTransform` scales `naturalSize` past 8192 px, or a zero/non-finite duration track passes `watchable()`.
- **Impact and suggested fix:** Crafted multi-track or transform-scaled videos bypass the 8192 px guard and reach `AVPlayerLooper`. Iterate over all `.video` tracks in `watchable()`, check both `naturalSize` and `naturalSize.applying(preferredTransform)` against `fits()`, verify `duration.seconds.isFinite && duration.seconds > 0`, and add a regression case to `Tilde --check`.

---

### Finding 2
- **Title:** Crash-loop guard leaves a crashing `"yours"` video playable on menu hover
- **Severity:** Medium
- **Steps to reproduce:** Inspect `applicationDidFinishLaunching` in `mac/Tilde.swift` (lines 253–264) and `Peep.start()` in `mac/Menu.swift` (lines 225–238). When `memory.bool(forKey: "trying")` trips after a crash, Tilde clears `"trying"` and `"hung"` and opens the menu (`openMenu(keep: true)`), but leaves `yours.mp4`/`yours.mov` and `yours.jpg` in `Application Support/Tilde/`. Hovering over `"hang your own"` invokes `Peep.start()`, which plays `Store.yourFilm` directly in `AVQueuePlayer` without setting `"trying"`.
- **Impact and suggested fix:** A video that crashes Tilde on launch can re-crash the app as soon as the user hovers over `"hang your own"` in the menu. When the `"trying"` crash guard triggers and the previous `"hung"` value was `Store.yours`, remove or quarantine `yours.mp4`, `yours.mov`, and `yours.jpg` (and clear `poster`) before opening the menu.

---

### Finding 3
- **Title:** Pre-copy TOCTOU window in `Store.adopt()` and missing re-verification in `Store.find("yours")`
- **Severity:** Medium
- **Steps to reproduce:** Inspect `Store.adopt(_ url: URL)` (lines 95–110) and `Store.find(_ slug: String)` (line 67) in `mac/Tilde.swift`:
  1. `adopt()` calls `plain(url)` and then `FileManager.default.copyItem(at: url, to: new)`. Swapping the source path between those two calls lets `copyItem` write unbounded bytes into the sandbox container before `watchable(new)` runs.
  2. `find(Store.yours)` returns `yourFilm` directly without verifying a stored SHA-256 or re-running `watchable()`, unlike the 8 bundled wallpapers which are checked with `genuine()` every time.
- **Impact and suggested fix:** An unsandboxed process modifying the source during adoption or modifying `yours.mp4` inside Tilde's container later bypasses size/validation checks. In `adopt()`, open the source with `O_RDONLY | O_NOFOLLOW`, verify `S_ISREG` and `st_size <= heaviest` via `fstat()`, and copy at most `heaviest` bytes from that descriptor into `new`. Save the adopted file's SHA-256 in `UserDefaults` and verify it in `Store.find(Store.yours)` before playback.

---

### Finding 4
- **Title:** Private macOS SPI usage (`dlopen`/`unsafeBitCast`) in `Still.swift` is undocumented in `THREAT_MODEL.md`
- **Severity:** Low
- **Steps to reproduce:** Inspect `Backstage` and `Still.full()` in `mac/Still.swift` (lines 14–28, 135–140). `Still` dynamically loads `_CGSDefaultConnection`, `CGSCopyManagedDisplaySpaces`, `DesktopPictureCopyDisplayForSpace`, and `DesktopPictureSetDisplayForSpace` via `dlopen`/`dlsym` and casts them with `unsafeBitCast`.
- **Impact and suggested fix:** Missing symbols fall back cleanly to `visit()`, but an ABI/signature change in a future macOS release would crash rather than fall back. Document this private-SPI dependency and risk in `THREAT_MODEL.md`, and guard `Still.full()` against empty paths before calling `backstage.write`.

---

### Finding 5
- **Title:** `release.yml` builds on any `v*` tag without running `npm test`, and `settled` uses `.contains("/Applications/")`
- **Severity:** Low
- **Steps to reproduce:** Inspect `.github/workflows/release.yml` (lines 4–27) and `mac/Tilde.swift` (line 216). The workflow triggers on any `v*` tag without running `npm test` (which checks entitlements and repo invariants) or checking that the tag is on `main`. In `Tilde.swift`, `Bundle.main.bundlePath.contains("/Applications/")` matches nested paths like `~/Downloads/Applications/tilde.app`.
- **Impact and suggested fix:** Run `npm test` inside `release.yml` (and protect `v*` tags on `main` via GitHub Rulesets), and change `settled` to `Bundle.main.bundlePath.hasPrefix("/Applications/")`.

---

### What Held Up Well
- **Sandbox & zero network:** `mac/Tilde.entitlements` grants only `app-sandbox` and `files.user-selected.read-only` (no network entitlements).
- **External reference blocking:** `Store.sealed` applies `AVAssetReferenceRestrictions.forbidAll` consistently across all playback and thumbnail paths.
- **Release provenance:** `.github/workflows/release.yml` uses `permissions: {}`, full commit-SHA pinning, `persist-credentials: false`, version-vs-`Info.plist` check, and `actions/attest-build-provenance`.
- **Shelf integrity:** All 8 bundled scenes are size + SHA-256 verified against `shelf/list.json` before playback.
