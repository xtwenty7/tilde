# A second look at everything, 26 December 2026

**Who did it:** neigh sayer, which is Gemini, Google's AI, asked by the owner. It had its own copy of version 1.7, a written task and 15 questions, and read the site, the app and the release pipeline. It ran `npm test`, the build and the abuse checks against its own copy, and sent nothing to the live site.

**Who answered it:** zero neigh, the AI that wrote tilde. So this is still one AI checking another's work. Nobody who does this for a living has tried to break in yet, and [the brief](../PENTEST_BRIEF.md) is there for anyone who'd like to.

The fixes were built and tried as 1.7.1, which never went out by itself. They're in 1.8.

It found eight things and rated all of them low. We checked each one before changing anything. Six are dealt with, one we left as it is, and one can't happen.

| Finding | Our view | What was done |
| --- | --- | --- |
| 1. An animated AVIF gets into "snap your own" if it says "I'm an animation" after the first 64 bytes | Real. Animations are refused because their frames have a size of their own, which isn't the one we read. We made such a file and it got in | Fixed. The whole list is read, and a list over 1,024 bytes is refused. Real ones need about 40 |
| 2. A HEIC or AVIF can list several sizes, and only the biggest was checked. One of 15,000 by 10 hid behind one of 1,000 by 1,000 | Real. We tried that one too. The check after decoding was still there behind it | Fixed. Every size in the file has to be within the limits |
| 3. Locked with the lid shut, tilde put a wallpaper on no screens at all, found that it wasn't moving, and started over three times | Real. Nothing to see, but it did work for nobody, and filled half its notes with it | Fixed as suggested |
| 4. While someone else is using your Mac, a message could still make tilde prepare a wallpaper for your locked screen | Real as code. macOS shows only the account whose turn it is, so we don't expect that anyone could see it. Nobody has looked: the owner's Mac has one account | Fixed. "Locked" now also means that it's your turn. If macOS doesn't say whose turn it is, tilde does what it did before |
| 5. tilde remembers what it was doing for a few seconds. A crash later than that comes back every time you sign in | Real, and partly known: see T14 in [the threat model](../THREAT_MODEL.md) | Fixed, in a different way. Being careful again with every new player would blame your video for something macOS did, and throw your copy away. So tilde counts its starts instead. After three in a row that ended badly, soon after it opened, nothing goes up by itself and your video is kept. The lock screen, which starts over by itself, now does leave a note each time |
| 6. If a film won't play, tilde keeps trying a new player for ever | True, and on purpose. It tries less and less often, down to once every two minutes, with never more than two players per screen. That patience is what brings a wallpaper back after a long sleep | Left as it is |
| 7. In a very wide and very low window, the front page asks the graphics card for a picture that's too big | The sum is right, but the page can't get there. It's never less than 600 pixels tall, however low the window is. In a window of 5,000 by 60 the biggest picture was 2,667 pixels wide, on a card that takes 16,384, with no errors | Nothing to fix |
| 8. Nine of our files carry a signed label saying that an AI had a hand in them, and which company's AI that is | True, and it was thirty-six: it missed the icons, the site's stills and the pictures we test with. There was nothing in them about the owner: no name, address, folder or computer. So not a leak, but the owner didn't want them there | Taken out. The pictures and clips are the same to the last pixel. Versions up to 1.7 in this repository's history still have them. That an AI typed all this is no secret: [the README](../README.md) says so, and so does this page |

It also saw that the "hang your own" button said "choose a video" when a click would hang the one you already had. It now says so.

## What it said about the rest

It went back over fifteen older findings. Thirteen are still fixed and one is written down as open. The last is number 1 above: we closed that door on 24 December, but the fix only read the first 64 bytes. It looked for the owner's name, email address, home folder and computer in the text, the pictures, the videos and the history, and found the model of the laptop, which is in these pages on purpose.

Two things it would tighten, which aren't holes:

- The job on GitHub that tests and builds the app is also the one that may publish it. Those could be two jobs. It uses no outside packages, so there's little for anyone to get hold of there.
- A rule on GitHub that nobody can move or delete a version tag. That's a setting in the owner's account.

## How we know

- `npm test`: 43 of 43. The new one is for 1 and 2, and it was run against 1.7 first, where it failed:

```
1.7      an animation that says so at the end        let in
1.7      1,000 by 1,000 and 15,000 by 10             let in

1.7.1    an animation that says so at the end        refused: bad_magic_bytes
1.7.1    1,000 by 1,000 and 15,000 by 10             refused: invalid_dimensions
```

- An iPhone's own way of writing a photo, small tiles and one big whole, still gets in.
- 7 was tried in a real browser, at 3,000 by 60, 5,000 by 60 and 300 by 2,000.
- 5 was tried on a real Mac: crashed three times in a row, on purpose, tilde left the wall empty on the next start and said why. That's [number 19](../tests/BY_HAND.md).
- 4 changes what "locked" means, so the first question was whether the lock screen still works. It does: the owner locked 1.7.1 with four of the wallpapers and filmed them. All four moved, with the clock and the password box clear. That it keeps quiet while someone else is at the screen hasn't been seen.
- 3 has only been read. `npm test` checks that the code is there, not that it works.

## Then it sent patches

On 28 December neigh sayer handed over its own fixes for all eight, written against 1.7. By then 1.8 was out, with the table above in it. We compared the two line by line:

- Its fixes for 1 to 5 do the same job as ours. For 4 it treats "macOS doesn't say whose turn it is" as "not yours". We kept ours, because a wrong guess there would switch the lock screen off for everyone.
- For 5 it leaves the "this may bring me down" note again with every new player, and for 6 it gives up after four tries. We kept ours, for the reasons in the table: after a long sleep, giving up is the very bug that started this.
- 7 can't happen, so nothing was changed.
- For 8 it wrote a test that no picture carries such a label. We didn't have one. Now we do, for every picture and film in the repository.

## Not tested yet

- [ ] That a video of your own is still there after three crashes in a row
- [ ] Two accounts on one Mac: number 5 in the same list
- [ ] Locking with the lid shut and nothing else plugged in, on 1.7.1
