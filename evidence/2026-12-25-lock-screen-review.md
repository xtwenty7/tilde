# An outside look at the lock screen, 25 December 2026

**Who did it:** neigh sayer, which is Gemini, Google's AI, asked by the owner. It read the code of version 1.5.5. It didn't run the app or attack the site, and the report says so. So one AI checked another's work. Nobody who does this for a living has tried to break in yet, and [the brief](../PENTEST_BRIEF.md) is there for anyone who'd like to.

**Who answered it:** zero neigh, the AI that wrote the app. Fixed in version 1.6.1.

All four findings are real. We rate the first two lower than the report does, and say why.

| Finding | Report says | Our view | What was done |
| --- | --- | --- | --- |
| 1. macOS can refuse to put the wallpaper on the lock screen, and nobody looked at its answer | Medium | Real, but low. The window would have stayed with the ordinary ones, which nobody can see while the Mac is locked. The worst was a wallpaper over your desktop for up to a second and a half after you unlock. It can't be clicked, and it goes by itself. macOS has said yes every time we've looked | Fixed as suggested. If macOS says no for even one screen, it all comes down and you keep the still |
| 2. Any program can say "the screen is locked", and tilde believed it at first | Medium | Real, but low. It takes a program already running as you, and that could draw its own windows. What tilde made was invisible, and gone again in the same second when we tried it | Fixed, with a change. Checking once, the moment the message comes, could switch the feature off for good if macOS writes the lock down just after it says so. So tilde waits up to a second for macOS's own record to agree, and makes nothing until it does. The part that draws checks again |
| 3a. Low Power Mode didn't stop it, if it came on after you locked | Low | Agreed. Pull the charger out while it's locked and that can happen. The suggested line wasn't quite enough: waking the screen would have started it again | Fixed. One rule now decides whether it moves, on the desktop and on the lock screen |
| 3b. The see-through part is made for one account and a short message | Low | Agreed, and nobody has looked | Written down in T18. Two tests by hand are waiting for it: [5 and 13](../tests/BY_HAND.md) |
| 4. The threat model said 16 notes, the code keeps 24 | Informational | Agreed. The code changed and the page didn't | Fixed, and `npm test` now compares the two |

What's left of 2: a program running as you can still say "the screen saver started" or "unlocked". That only makes the wallpaper go away. And while the Mac really is locked, it could say the screen saver has stopped, and the wallpaper would lie on top of it again. None of it touches the lock: macOS decides when your Mac opens, and it doesn't ask tilde.

The line numbers the report gives for `Lock.swift` are a little off. The code it describes is 1.5.5's.

## How we know

- `npm test`: 42 of 42. It has checks for 1, 2, 3a and 4. The one for 4 was run before the page was put right, and it failed, as it should
- `tests/fake_lock.py` tells the whole Mac it's locked when it isn't. The owner ran it on macOS 26.7, before the fix and after:

```
1.6      17:59:37  cut for 1728x1117, macOS said [0]
         17:59:37  it wasn't locked after all. down

1.6.1    18:00:28  told it was locked, but it isn't. did nothing
```

## Not tested yet

- [x] The charger pulled out while it's locked: [test 12](../tests/BY_HAND.md), on 29 December 2026
- [x] A long message on the lock screen: test 13, on 29 December 2026
- [ ] A Mac with two accounts: test 5
- [ ] macOS saying no. We don't know how to make it, so that fix has only been read

---

The report, word for word.

# White-Box Audit Report — Tilde Lock Screen (v1.5.5)

**Scope reviewed:** `mac/Lock.swift`, `mac/Tilde.swift` (lock-screen wiring), `THREAT_MODEL.md` (T18)
**Method:** Static source code review (no local files modified)

---

### Finding 1
- **Title:** `sky.lift(pane)` return code is logged but never checked
- **Severity:** Medium
- **Steps to reproduce:** Inspect `Lock.show(_ film:after:)` in `mac/Lock.swift` (lines 104–113) alongside `Pane.init` (line 41). Each `Pane` is created at `NSWindow.Level.mainMenu.rawValue + 3` and ordered front with `orderFrontRegardless()`. `sky.lift(pane)` return codes are appended to `said` for `note(...)`, but never checked. If `SLSSpaceAddWindowsAndRemoveFromSpaces` returns a non-zero status, the window stays on the regular desktop space above the menu bar and fades in when `appear()` runs.
- **Impact and suggested fix:** Immediately after the `sky.lift(pane)` loop, check `guard said.allSatisfy({ $0 == 0 }) else { drop("macOS refused the lift (\(said)). down"); return }` so a failed lift tears the panes down instead of leaving an above-menu-bar window visible.

---

### Finding 2
- **Title:** `DistributedNotificationCenter` triggers `Lock.show()` before verifying `Lock.locked`
- **Severity:** Medium
- **Steps to reproduce:** Inspect `locked()`, `saverStopped()`, and `light(after:)` in `mac/Tilde.swift` (lines 403–406, 539–559) and `Lock.show()` in `mac/Lock.swift` (lines 100–113). Any process in the user's session can post `com.apple.screenIsLocked` via `DistributedNotificationCenter`. `light()` invokes `lock.show()` without checking `Lock.locked` first, so a spurious or spoofed notification allocates `Pane` windows, starts `AVPlayerLooper`, takes a `ProcessInfo.beginActivity` assertion, and invokes private SkyLight calls before `watch` checks `Lock.locked` 0.5 s later and drops them.
- **Impact and suggested fix:** Require `Lock.locked` in the `guard` at the top of `light(after:)` (and `Lock.show()`) so nothing is allocated or lifted unless `CGSessionCopyCurrentDictionary` confirms the session is actually locked.

---

### Finding 3
- **Title:** Low Power Mode doesn't pause the lock screen, and `Lock.veil()` assumes a single-user layout
- **Severity:** Low
- **Steps to reproduce:**
  1. In `mac/Tilde.swift` (line 534), `powerChanged()` calls `settle()`, which pauses desktop `walls` when `resting` is true, but does not pause or drop `lock`.
  2. In `mac/Lock.swift` (lines 142–150), `Lock.shows()` cuts a fixed centered bottom box (`max(230, 0.17 * width)` half-width, `max(260, 0.30 * height)` height). Multi-account avatar rows, long lock-screen messages, or password hint/error banners can extend outside that cutout.
- **Impact and suggested fix:** Call `lock.move(!asleep && !resting)` (or `lock.drop()` when `resting` is true) inside `settle()`, and document the multi-account / lock-message layout caveat under **T18** in `THREAT_MODEL.md`.

---

### Finding 4
- **Title:** Lock-screen note retention count mismatch in `THREAT_MODEL.md`
- **Severity:** Informational
- **Steps to reproduce:** `THREAT_MODEL.md` (**T18**) states Tilde keeps the last **16** lock-screen notes; `mac/Lock.swift` (line 129) keeps `.suffix(24)`.
- **Impact and suggested fix:** Align `THREAT_MODEL.md` and `mac/Lock.swift` on the same number.
