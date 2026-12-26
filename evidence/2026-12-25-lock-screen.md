# The lock screen, and the live site, 25 December 2026

**Who did it:** zero neigh, the AI that wrote the app, looking for holes in its own work, and then the owner, trying the fix by hand on a real Mac. The first is a self-review and not an independent test. Nine of the ten on [the list](../tests/BY_HAND.md) are done.

## Found: the wallpaper could lie over the password box

**In:** version 1.5. **Fixed in:** 1.5.3. **How bad:** medium.

The moving wallpaper is see-through over the clock and the password box. Those holes were cut when you locked, for the screens you had at that moment, and never again. If a monitor came or went while the Mac was locked, the holes stayed where the old screen needed them. Monitors often drop out by themselves when a Mac sleeps, so nobody had to be doing anything odd.

Worked out from the app's own numbers, if the wallpaper stays where it was put:

| Cut for | The screen is now | Password box covered |
| --- | --- | --- |
| 3440 by 1440 | 1728 by 1117 | all of it |
| 2056 by 1329 | 3440 by 1440 | all of it |
| 1728 by 1117 | 2560 by 1440 | 70% |
| 2560 by 1440 | 1728 by 1117 | none, but 55% of the clock |

The box would still have taken your password, because the wallpaper can't be clicked or typed into. You just might not have seen it. Nothing was leaked, and nobody could have got in.

**Why it was missed:** the test tried six sizes of screen, one at a time. It never changed the screen halfway.

**What changed:** when a screen comes or goes, the wallpaper comes down first, and is then cut again for the new screen. It also compares its place with the real screens every second and a half, and leaves if they differ. It now leaves when someone else signs in, too, and it no longer plays while the screen is asleep.

### Tried on a real Mac

By the owner, on 25 December 2026. MacBook Pro with an M1 Max, macOS 26.7.

**Two screens at once,** with an iPad as the second. Both were covered, and both moved. The iPad was meant to be pulled away while the Mac was locked, but tilde never saw it go, so that part proved nothing.

**The screen changed size while it was locked,** with `tests/shake_screen.py` and the code that became 1.5.3. These are tilde's own notes:

```
15:55:24  cut for 1728x1117, macOS said [0]
15:55:25  moving, ready: [true]
15:55:30  a screen changed. down
15:55:30  cut for 1168x755, macOS said [0]
15:55:31  moving, ready: [true]
15:55:37  unlocked. down
```

It came down and was cut again within the same second. The Mac was unlocked before the screen went back to its first size, so only that one change counts.

**It also found something the notes couldn't show.** The owner saw "some silly copy" pop up on the screen at the moment it changed. See below.

## Found: a wrong-sized copy, for a moment

**In:** every version up to 1.5.3. **Fixed in:** 1.5.4. **How bad:** low.

macOS tells an app that a screen has changed once it's done. Until that word arrived, the wallpaper cut for the old screen was still up, in the wrong place and at the wrong size, on the desktop and on the lock screen alike. So 1.5.3 made the first problem short, and didn't quite end it.

There's a second, official way to be told, and that one comes just before the change. tilde now uses it to get out of sight first. What shows in between is macOS's own still of the same picture.

### Tried on a real Mac

By the owner, the same day and on the same Mac, with the same script. This time it was filmed, and it stayed locked throughout:

```
16:02:04  cut for 1728x1117, macOS said [0]
16:02:05  moving, ready: [true]. macOS has it as 1728x1117 at 0,0
16:02:10  a screen is about to change. down
16:02:10  cut for 1168x755, macOS said [0]
16:02:12  moving, ready: [true]. macOS has it as 1168x755 at 0,0
16:02:19  a screen is about to change. down
16:02:19  cut for 1728x1117, macOS said [0]
16:02:20  moving, ready: [true]. macOS has it as 1728x1117 at 0,0
16:02:23  noticed it was unlocked. down
```

zero neigh went through the film, frame by frame around both changes and the unlocking:

- No copy, either time. The lock screen's own words changed size from one frame to the next, and the picture behind them stayed where it was
- The clock and the place where you sign in were clear all the way through
- On unlocking, the wallpaper faded out with the lock screen in about a fifth of a second, and nothing stayed behind

The film shows the owner's screen, so it isn't published. It has 24 pictures a second, so anything shorter than that could have been missed.

**Still to try:** a real monitor pulled out while the Mac is locked. This test changes the size of one screen, which tilde treats the same way, but it isn't the same thing.

## Found: the wallpaper on top of the screen saver

**In:** 1.5 to 1.5.4. **Fixed in:** 1.5.5. **How bad:** low.

Found by the owner, by hand, with a photograph: Apple's lake with tilde's eye drawn over it, and see-through gaps where the clock and the password box would have been. macOS counts a Mac with its screen saver on as locked, so tilde took one for the lock screen. Nothing was hidden that mattered, nothing leaked, and nobody could have got in.

**What changed:** macOS also says when a screen saver starts and stops. tilde now leaves when one starts, stays away while it runs, and comes back if the lock screen follows.

### Tried on a real Mac

By the owner, the same day and on the same Mac, with `tests/saver.py`:

```
16:41:42  screen saver on
16:41:43  locked
16:41:43  windows on top: loginwindow (2001), loginwindow (2004)
16:42:01  windows on top: loginwindow (2004)
16:42:02  unlocked

What tilde wrote down:
  16:41:43  macOS says: a screen saver
  16:42:01  macOS says: no more screen saver
  16:42:01  cut for 1728x1117, macOS said [0]
  16:42:01  unlocked. down
```

tilde put nothing up while the screen saver ran. It started to come back once it was over, but the Mac was unlocked within the same second, so nobody has seen that part yet.

**And a check that couldn't have worked.** The version tried here had a backup: it looked for a window belonging to a screen saver, in case macOS forgot to say one had started. The list above shows that on macOS 26 a screen saver's window belongs to `loginwindow`. The backup was looking for a name that never comes up. It's been taken out, because a check that can't fire is worse than none: it looks like protection.

Looking for `loginwindow` instead would have been worse still. Later that day, with the lid test, the same two windows were there on an ordinary lock screen. The check would have fired every time, and switched the feature off for everyone.

## Found: a release that never came out

Version 1.5.2 was tagged, and GitHub's machine stopped while making the disk image. That step fails now and then on GitHub's Macs, and the script gave up on the first try without saying why. People kept getting 1.5. It now tries five times, and says out loud what stopped it.

## Worked: a mislabelled release was refused

Tag v1.5.1 was put on the commit for 1.5 by mistake. GitHub [stopped](https://github.com/xtwenty7/tilde/actions/runs/51814542048) at "The tag and the app have to agree on the version". That was the first time this guard met a real mistake.

## Checked on the live site, and fine

From a browser, after 1.5.2 went live:

- Nine addresses, including error pages: every one sends the content policy, HSTS, `nosniff`, `X-Frame-Options` and the referrer policy
- Seventeen addresses for things that should be private, such as `/.git/config`, `/.env`, `/wrangler.jsonc` and `/src/worker.js`: all 404
- `POST /api/report` took one real report and refused seven bad ones: a stranger's word, an extra field, the same field twice, `__proto__`, 200 letters, a form, and bytes that aren't text. Every answer was empty
- `/robots.txt` answers, though we never wrote one. It's Cloudflare's own default, about search engines and AI
- `security.txt` is up and good until 30 June 2027
- `npm audit`: no known problems
