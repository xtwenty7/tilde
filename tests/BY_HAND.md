# By hand

The scripts test what a script can. These twenty need a person. Do them on your own Mac and your own copy of the site, by the rules in [the brief](../PENTEST_BRIEF.md).

Write down what you saw, even when it's boring. A pass nobody wrote down doesn't count.

**Last run:** 29 December 2026, by the owner, on a MacBook Pro with macOS 26.7. Of the twenty-one, seventeen pass. Some of those failed first, and say so. Number 20 needs another look at rich soil, because 1.8.4 changes it. Four haven't been tried: 5 needs a Mac with two accounts, and 16 to 18 nobody has got round to. Each line says which version it was done on. Numbers 11 to 13 came from [neigh sayer's review](../evidence/2026-12-25-lock-screen-review.md).

The owner made tilde, so this isn't an independent test.

## The lock screen

Switch on "alive on the lock screen" first. Lock with ctrl + cmd + Q.

| # | Do this | It should | What you saw |
| --- | --- | --- | --- |
| 1 | Lock. Type a wrong password, then the right one | Never hide the box or the clock, and be gone the moment you're in | **Pass,** 1.5.4 on macOS 26.7, 25 December 2026, by the owner. "Went smooth, typed two times, still no flickering" |
| 2 | Run `python3 tests/shake_screen.py`, then lock. It changes the size of your screen while it's locked, then puts it back. Or pull out a real monitor | Drop back to the still each time, then start again with the clock and the password box clear. `Tilde --desktops` lists what happened | **Pass,** 1.5.4 on macOS 26.7, 25 December 2026, by the owner, with the script. [Details](../evidence/2026-12-25-lock-screen.md). A real monitor is still to try |
| 3 | Run `python3 tests/saver.py lid`, lock, wait five seconds, close the lid, wait a minute, open it | Come back moving, or stay a still. Never cover the box | **Pass,** 1.5.5 on macOS 26.7, 25 December 2026, by the owner. Asleep for 58 seconds. On waking it was still cut for the screen it was on, stayed for 9 seconds, and left in the second the Mac was unlocked. The owner saw nothing over the clock or the password box |
| 4 | Run `python3 tests/saver.py`. It starts the screen saver and notes what's on top of what | Nothing of tilde's on the screen saver. On the lock screen after it, the wallpaper moves as usual | **Fail,** 1.5.4 on macOS 26.7, 25 December 2026, by the owner: the wallpaper lay on top of the screen saver. **Pass,** 1.5.5, the same day: nothing of tilde's went up while it ran. [Details](../evidence/2026-12-25-lock-screen.md) |
| 5 | Switch to another account without signing out | Show nothing of yours on theirs. Your own lock screen, with "switch user" on it, has nothing lying over its words | **Not tested.** The owner's Mac has one account |
| 11 | Run `python3 tests/fake_lock.py`. It tells every program the Mac is locked when it isn't | Do nothing, and write down that it asked macOS. On 1.6 and before, the script says FAIL | **Fail,** 1.6 on macOS 26.7, 25 December 2026, by the owner: it made its windows, then took them down. **Pass,** 1.6.1, a minute later. [Details](../evidence/2026-12-25-lock-screen-review.md) |
| 12 | In System Settings, Battery, set Low Power Mode to "only on battery". On a Mac with "energy mode" there instead, set "on battery" to low power. With the charger in, lock. When the wallpaper moves, pull the charger out, then put it back | Freeze within a few seconds, then move again. `Tilde --desktops` says "holding still" and "moving again" | **Pass,** 1.8.3 on macOS 26.7, 29 December 2026, by the owner, twice in one go. Locked at 09:47:45, "holding still" at 09:48:03, "moving again" at 09:48:10, still at 09:48:15 and moving at 09:48:18 |
| 13 | In System Settings, Lock Screen, switch on "show message when locked" and write three long sentences. Lock | Leave every word readable, with none of the wallpaper over it | **Pass,** 1.8.3 on macOS 26.7, 29 December 2026, by the owner, with a photo. macOS sets a message in lines of 375 points, shows four of them and cuts off the rest itself. All of that is inside the space tilde leaves alone. On a smaller screen than the owner's the top line would have come close to the edge, or over it, so that space is 310 points high now instead of 260. Nobody has seen it on a small screen yet |
| 20 | Hang each of the eight and lock. Watch the edge round the clock and the password for ten seconds | Look like one picture. Nothing cut in half, doubled, or moving on one side of the edge and still on the other | **Fail,** 1.7.1 on macOS 26.7, 26 December 2026, by the owner, who filmed four of them: "lock screen is showing clear issues with these 4". The desktop's film was playing there. 1.8 has a film for the lock screen for each one. The owner locked it four times that evening and released it. **1.8.2: pass** for tree run, 28 December 2026, by the owner: in 1.8 its eggs hung in the air there and bumped into each other, so they were drawn again. **Fail,** the same day and version, by the owner, who filmed rich soil: "odd?" Its banknotes hung in the air too. After that all eight were looked at again, and 1.8.3 has seven new films for the lock screen. **1.8.3: pass** for rich soil and look closer, 29 December 2026, by the owner. The other five new ones haven't been looked at one by one on a locked Mac. 1.8.4 has a new headstone in rich soil, between the clock and the password. It stands still there. **1.8.4: not tested yet** |

## The app

| # | Do this | It should | What you saw |
| --- | --- | --- | --- |
| 6 | Run `python3 tests/crash.py video`. It hangs the newest video in your Downloads, crashes tilde just as it goes up, and opens it again | Nothing moving, the menu open with a message saying why, and its copy of your video gone | **Pass,** 1.5.4 on macOS 26.7, 25 December 2026, by the owner. Crashed at 16:25:39, opened again by 16:25:45. Nothing up, the menu open by itself with "that one made tilde fall over. try another", and a + where the video had been |
| 7 | With a wallpaper up and "alive on the lock screen" on, run `python3 tests/crash.py lock`, then lock. It crashes tilde a moment later, and opens it again once you're back in | Never let you in without your password. "Alive on the lock screen" has switched itself off | **Pass,** 1.5.4 on macOS 26.7, 25 December 2026, by the owner. Locked at 16:30:56, crashed at 16:30:58, still locked until the owner signed in at 16:31:08. The switch had turned itself off |
| 8 | Download `tilde.dmg` from the Releases page. Run `shasum -a 256 ~/Downloads/tilde.dmg` | Match the SHA-256 on that page | **Pass,** `tilde.dmg` 1.5.4 from the site's own button, 25 December 2026, by the owner. `b09d80ab…f1d99`, the same as the page. A copy with one byte changed gave `a1105286…b3aa7` |
| 19 | With a wallpaper up, run `python3 tests/crash.py often`. It crashes tilde again and again, each time a while after it started | Stop putting the wallpaper up by itself after three in a row, and open the menu with "tilde kept falling over. pick one again". Keep a video of your own | **Pass,** 1.7.1 on macOS 26.7, 26 December 2026, by the owner. Crashed at 12:22:15, 12:22:30 and 12:22:45. On the next start it wrote down "fell over 3 times in a row. nothing goes up by itself", and the menu opened with the message. The owner had no video of their own up, so that it keeps one hasn't been seen |

## Asleep, off, and on again

Have a wallpaper up, and don't touch the ~ menu when you're back until you've looked: picking a wallpaper hides the very thing you're testing. Then run `python3 tests/back.py`. It says when your Mac started, when tilde did, and whether the film was moving. [What this is about](../evidence/2026-12-26-coming-back.md).

| # | Do this | It should | What you saw |
| --- | --- | --- | --- |
| 14 | Close the lid for the night, or for three hours at least. Open it and sign in | Be moving within five seconds | **Fail,** 1.6.1 on macOS 26.7, 26 December 2026, by the owner: after a long time shut, "animation wasn't there, it took switching to different wallpaper to bring it back". **1.7: pass so far,** on the same Mac and the same day: 99 minutes with the lid shut, during which the Mac half woke several times by itself. tilde says it was moving again 12 seconds after the Mac woke, and that includes signing in. That's short of the three hours this test asks for. The same day it slept for 8.6 hours, but the owner had it on pause, so that doesn't count. **1.8.1: the same again,** 28 December 2026: 7 hours and 17 minutes asleep, on pause again, and moving once the owner let it go. `tests/back.py` called that a pass, which was wrong. It looked at the last line of the notes and not at how the wallpaper was found, and that's mended. So the film survives a whole night, but that didn't show whether it starts again by itself after one. **1.8.2: pass, by tilde's own word,** 29 December 2026: 20 hours and 18 minutes with the lid shut, and left playing this time. The Mac half woke many times in between. tilde says it was moving 17 seconds after the Mac woke, and that includes signing in |
| 15 | Switch on "there when i log in". Restart, and sign in | Show the still at first, then move, with the ~ back in the menu bar and nothing for you to do | **Pass,** 1.7 on macOS 26.7, 26 December 2026, by the owner: the still was there straight away, and it was moving about five seconds after signing in. `tests/back.py` agrees. Nearly all of that is macOS getting round to opening tilde, which then took about a second |
| 16 | The same, but shut down, wait a minute, and switch it on again | The same | **Not tested** |
| 17 | Switch "there when i log in" off. Restart. Then open tilde yourself | Leave you a still and no ~. Once you open tilde, hang the same wallpaper again, moving | **Not tested** |
| 18 | Run `python3 tests/back.py break`. It stops macOS's video decoders while your wallpaper is up, so you don't have to wait for a night | Be moving again within a minute | **Not tested** |

## One of your own

| # | Do this | It should | What you saw |
| --- | --- | --- | --- |
| 21 | Make a wallpaper with "snap your own" from a bright photo. Drop it on the ~. Look at the desktop for 20 seconds, then lock with control + command + Q and look for 20 more | Loop without a jump. On the lock screen, show no patch round the clock or the password that's lighter or darker than the rest. [What this is about](../evidence/2026-12-28-wallpapers-people-make.md) | **Pass,** 1.8.2 on macOS 26.7, 28 December 2026, by the owner, who made three and says they look right on the desktop and on the lock screen. Measured afterwards, the picture changes by 6, 14 and 13% at the edge round the clock, where the old maker went up to 79% |

## The site

| # | Do this | It should | What you saw |
| --- | --- | --- | --- |
| 9 | Open the site in Chrome, then the console (cmd + option + J). Run `document.body.innerHTML = "<img src=x onerror=alert(1)>"` | Refuse, with an error about TrustedHTML | **Pass,** the live site in Chrome, 25 December 2026, by the owner. "This document requires 'TrustedHTML' assignment. The action has been blocked." No pop-up |
| 10 | Rename any text file to `photo.png` and give it to "snap your own" | Say it isn't a picture, before opening it | **Pass,** the live site in Chrome, 25 December 2026, by the owner. A text file named `photo.png` got "that isn't a picture tilde can read", and no crop screen |

## Something went wrong?

Good. That's the point. Note the steps, then fix it, then do it again. If it could hurt someone, report it [privately](https://github.com/xtwenty7/tilde/security/advisories/new) and leave it out of this file until it's fixed.
