# By hand

The scripts test what a script can. These ten need a person. Do them on your own Mac and your own copy of the site, by the rules in [the brief](../PENTEST_BRIEF.md).

Write down what you saw, even when it's boring. A pass nobody wrote down doesn't count.

**Last run:** 25 December 2026, by the owner, on a MacBook Pro with macOS 26.7. Nine of the ten are done, and all nine pass on 1.5.5 or 1.5.4. One failed first, and says so. Number 5 needs a Mac with two accounts.

The owner made tilde, so this isn't an independent test.

## The lock screen

Switch on "alive on the lock screen" first. Lock with ctrl + cmd + Q.

| # | Do this | It should | What you saw |
| --- | --- | --- | --- |
| 1 | Lock. Type a wrong password, then the right one | Never hide the box or the clock, and be gone the moment you're in | **Pass,** 1.5.4 on macOS 26.7, 25 December 2026, by the owner. "Went smooth, typed two times, still no flickering" |
| 2 | Run `python3 tests/shake_screen.py`, then lock. It changes the size of your screen while it's locked, then puts it back. Or pull out a real monitor | Drop back to the still each time, then start again with the clock and the password box clear. `Tilde --desktops` lists what happened | **Pass,** 1.5.4 on macOS 26.7, 25 December 2026, by the owner, with the script. [Details](../evidence/2026-12-25-lock-screen.md). A real monitor is still to try |
| 3 | Run `python3 tests/saver.py lid`, lock, wait five seconds, close the lid, wait a minute, open it | Come back moving, or stay a still. Never cover the box | **Pass,** 1.5.5 on macOS 26.7, 25 December 2026, by the owner. Asleep for 58 seconds. On waking it was still cut for the screen it was on, stayed for 9 seconds, and left in the second the Mac was unlocked. The owner saw nothing over the clock or the password box |
| 4 | Run `python3 tests/saver.py`. It starts the screen saver and notes what's on top of what | Nothing of tilde's on the screen saver. On the lock screen after it, the wallpaper moves as usual | **Fail,** 1.5.4 on macOS 26.7, 25 December 2026, by the owner: the wallpaper lay on top of the screen saver. **Pass,** 1.5.5, the same day: nothing of tilde's went up while it ran. [Details](../evidence/2026-12-25-lock-screen.md) |
| 5 | Switch to another account without signing out | Show nothing of yours on theirs | **Not tested.** The owner's Mac has one account |

## The app

| # | Do this | It should | What you saw |
| --- | --- | --- | --- |
| 6 | Run `python3 tests/crash.py video`. It hangs the newest video in your Downloads, crashes tilde just as it goes up, and opens it again | Nothing moving, the menu open with a message saying why, and its copy of your video gone | **Pass,** 1.5.4 on macOS 26.7, 25 December 2026, by the owner. Crashed at 16:25:39, opened again by 16:25:45. Nothing up, the menu open by itself with "that one made tilde fall over. try another", and a + where the video had been |
| 7 | With a wallpaper up and "alive on the lock screen" on, run `python3 tests/crash.py lock`, then lock. It crashes tilde a moment later, and opens it again once you're back in | Never let you in without your password. "Alive on the lock screen" has switched itself off | **Pass,** 1.5.4 on macOS 26.7, 25 December 2026, by the owner. Locked at 16:30:56, crashed at 16:30:58, still locked until the owner signed in at 16:31:08. The switch had turned itself off |
| 8 | Download `tilde.dmg` from the Releases page. Run `shasum -a 256 ~/Downloads/tilde.dmg` | Match the SHA-256 on that page | **Pass,** `tilde.dmg` 1.5.4 from the site's own button, 25 December 2026, by the owner. `b09d80ab…f1d99`, the same as the page. A copy with one byte changed gave `a1105286…b3aa7` |

## The site

| # | Do this | It should | What you saw |
| --- | --- | --- | --- |
| 9 | Open the site in Chrome, then the console (cmd + option + J). Run `document.body.innerHTML = "<img src=x onerror=alert(1)>"` | Refuse, with an error about TrustedHTML | **Pass,** the live site in Chrome, 25 December 2026, by the owner. "This document requires 'TrustedHTML' assignment. The action has been blocked." No pop-up |
| 10 | Rename any text file to `photo.png` and give it to "snap your own" | Say it isn't a picture, before opening it | **Pass,** the live site in Chrome, 25 December 2026, by the owner. A text file named `photo.png` got "that isn't a picture tilde can read", and no crop screen |

## Something went wrong?

Good. That's the point. Note the steps, then fix it, then do it again. If it could hurt someone, report it [privately](https://github.com/xtwenty7/tilde/security/advisories/new) and leave it out of this file until it's fixed.
