# The wallpapers people make themselves, 28 December 2026

The eight that come with tilde were each checked by hand. The ones people make with "snap your own" weren't: nobody had followed one all the way to a locked Mac. The owner asked for that.

**Who did it:** zero neigh, the AI that wrote tilde, so this is its author checking its own work.

## What we did

Fourteen pictures of the kind people have, and some they shouldn't: a portrait, a man with a camera, a cat, a building under a bright sky, a cup of coffee, a flower, a rocket at night, stars, the moon, a screenshot of text, a logo on white, a flat cartoon, a white wall and a black one. Some were only 384 pixels wide. Each went through the maker's own engine at full Mac size, 3456 by 2234, and was laid out the way the lock screen lays it out.

Then one all the way through the page, from choosing the file to the download, and two that the owner had saved on a real Mac days before.

## What was wrong

A light circles slowly through every wallpaper the maker makes. On the desktop that's lovely. On the lock screen the film stops short of the clock and the password, where you see its first picture held still. So the light moved on everywhere except there, and left a patch behind.

The release notes for 1.8 said that wallpapers from "snap your own" hold still by themselves. They didn't. We hadn't checked.

This is how much the picture changes at that edge while the still doesn't, at its worst moment:

| | Before | Now |
| --- | --- | --- |
| Twelve test pictures, with rain | 14 to 79% | 7 to 11% |
| Ripple, on four of them | 47 to 66% | 6 to 10% |
| Quiet, on three of them | 50 to 73% | 7 to 9% |
| The owner's own, saved on a real Mac: two before, three new ones after | 5% and 47% | 6, 13 and 14% |
| Our own eight, to compare with | | 2 to 30% |

The white wall and the black picture come out as rain on black, and had nothing to show at that edge: 8% before.

Now the light keeps still near those two places and comes alive further out. It's one film for the desktop and the lock screen, and it fits other screens too: one made on a 16-inch MacBook Pro stays under 17% on screens from 1280 by 800 to 2560 by 1440, and under 29% on a very wide one.

## What was fine

- **The loop.** The drawing repeats without a seam. Packing it into a video drifts a little over 20 seconds and snaps back at the end. In the two films saved on a real Mac, the snap is 0.14 and 0.28 of 255 in broad brightness, where any other step is 0.10 to 0.16.
- **Small pictures.** 384 pixels wide is enough.
- **Size.** 20 to 42 MB for 20 seconds.

## What this doesn't cover

- A video that didn't come from the maker plays on the lock screen as it is. If a lot moves near the clock, you'll see the edge.
- Wallpapers made before today keep the old light. Make them again and they're smooth.
- It was seen on one Mac, a 16-inch MacBook Pro with macOS 26.7: that's number 21 in [the list](../tests/BY_HAND.md). The other screen sizes were only measured.

## How we know it stays fixed

`npm test` checks that the maker's idea of where the clock and the password are covers the app's on seven sizes of Mac screen. `npm run test:browser` draws a picture with each of the three motions and fails if the light changes there. Against the old engine it failed, with 70% round the clock.
