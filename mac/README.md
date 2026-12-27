# tilde for mac

A menu bar app that hangs a wallpaper made of letters behind your desktop icons. Eight are inside it, and it can hang one you made on the site.

```sh
bash mac/build.sh            # builds and tests it, into mac/build
bash mac/build.sh install    # the same, then puts it in Applications and opens it
```

You need Apple's command line tools (`xcode-select --install`). A copy you build yourself opens without a warning.

| | |
| --- | --- |
| `Tilde.swift` | Does the work: the wall, the eyelids, the eight, your own |
| `Still.swift` | Gives macOS a still of what's hung, for swipes, previews and the lock screen, and puts your old wallpaper back after |
| `Lock.swift` | Keeps it moving on the lock screen |
| `Menu.swift` | Draws the menu |
| `shelf/` | The eight. For each: the wallpaper, a second film for the lock screen (`lock.mp4`), a still and an icon. `list.json` has the fingerprints of both films |
| `fonts/` | Geist and Science Gothic, cut down and renamed. Licences inside |
| `RELEASE.md` | What the Releases page says |

## What it can do, and what it can't

- It runs in Apple's sandbox. It can read a video you hand it and keep its own folder. Nothing else.
- **It can't go online.** It doesn't have macOS's permission to, so it can't send anything about you to anyone.
- It won't play one of the eight unless its SHA-256 fingerprint matches the list.
- It never asks for a password.
- It changes your Mac's wallpaper to a still of what you hang, and puts the old one back when you take it down or quit. An app can't put back one of Apple's moving wallpapers, so you'd pick that again yourself.
- It stops playing when the desktop is covered, the screen is asleep, or Low Power Mode is on.

`Tilde.entitlements` is the whole list of what it's allowed to do. To see it on a copy you downloaded: `codesign -d --entitlements - /Applications/tilde.app`

## If a desktop shows the wrong wallpaper, or it stops moving

```sh
/Applications/tilde.app/Contents/MacOS/Tilde --desktops
```

It says what macOS has on each desktop, and whether another live wallpaper app is running, in case that one is changing it. Under "the wall" it lists what happened lately: when it opened, how long your Mac slept, and whether the film had stopped and needed a new player. After a restart or a long sleep, `python3 tests/back.py` reads all that for you.

## Releasing a new version

1. Change `CFBundleShortVersionString` in `Info.plist`, and add one to `CFBundleVersion`.
2. Commit and push, then tag it with the same number: `git tag v1.1 && git push origin v1.1`

GitHub builds it from this code, signs a note saying so, and puts it on the Releases page, which is where the site's button points.

## The warning

It isn't signed with Apple's paid programme, so macOS blocks a downloaded copy until its owner allows it in System Settings. Say so plainly wherever it's offered. Never tell anyone to switch Gatekeeper off, or give them a command that skips the check.
