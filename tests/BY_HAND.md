# By hand

The scripts test what a script can. These ten need a person. Do them on your own Mac and your own copy of the site, by the rules in [the brief](../PENTEST_BRIEF.md).

Write down what you saw, even when it's boring. A pass nobody wrote down doesn't count.

**Tested by:**
**Date, version and macOS:**

## The lock screen

Switch on "alive on the lock screen" first. Lock with ctrl + cmd + Q.

| # | Do this | It should | What you saw |
| --- | --- | --- | --- |
| 1 | Lock. Type a wrong password, then the right one | Never hide the box or the clock, and be gone the moment you're in | |
| 2 | Run `python3 tests/shake_screen.py`, then lock. It changes the size of your screen while it's locked, then puts it back. Or pull out a real monitor | Drop back to the still each time, then start again with the clock and the password box clear. `Tilde --desktops` lists what happened | **Pass,** 1.5.4 on macOS 26.7, 25 December 2026, by the owner, with the script. [Details](../evidence/2026-12-25-lock-screen.md). A real monitor is still to try |
| 3 | Lock, close the lid, wait a minute, open it | Come back moving, or stay a still. Never cover the box | |
| 4 | Let the screen saver start, then lock | Not draw over the screen saver | |
| 5 | Switch to another account without signing out | Show nothing of yours on theirs | |

## The app

| # | Do this | It should | What you saw |
| --- | --- | --- | --- |
| 6 | Run `sleep 8; pkill -SEGV -x Tilde`, count to six, then hang a video of your own, so it crashes just as the video goes up. Open tilde again | Leave the wall empty, say why, and have thrown its copy of your video away | |
| 7 | Run `sleep 5; pkill -SEGV -x Tilde`, count to three, then lock, so it crashes just after locking. Sign in and open tilde again | Have switched "alive on the lock screen" off by itself | |
| 8 | Download `tilde.dmg` from the Releases page. Run `shasum -a 256 ~/Downloads/tilde.dmg` | Match the SHA-256 on that page | |

## The site

| # | Do this | It should | What you saw |
| --- | --- | --- | --- |
| 9 | Open the site in Chrome, then the console (cmd + option + J). Run `document.body.innerHTML = "<img src=x onerror=alert(1)>"` | Refuse, with an error about TrustedHTML | **Pass,** the live site in Chrome, 25 December 2026, by the owner. "This document requires 'TrustedHTML' assignment. The action has been blocked." No pop-up |
| 10 | Rename any text file to `photo.png` and give it to "snap your own" | Say it isn't a picture, before opening it | **Pass,** the live site in Chrome, 25 December 2026, by the owner. A text file named `photo.png` got "that isn't a picture tilde can read", and no crop screen |

## Something went wrong?

Good. That's the point. Note the steps, then fix it, then do it again. If it could hurt someone, report it [privately](https://github.com/xtwenty7/tilde/security/advisories/new) and leave it out of this file until it's fixed.
