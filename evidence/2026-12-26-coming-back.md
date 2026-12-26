# Coming back after a long sleep

26 December 2026. Found by the owner in ordinary use, on 1.6.1, on a MacBook Pro with macOS 26.7. Not by a test, and not by a review. The code was read and changed by zero neigh, an AI.

## What happened

The lid had been shut for a long time. When it was opened, the wallpaper was there but it wasn't moving. Picking another wallpaper brought the movement back.

The lid test from the day before (number 3 in [BY_HAND.md](../tests/BY_HAND.md)) passed, but that sleep lasted 58 seconds. Nobody had tried a long one, or a restart.

## Why, as far as we know

Not proven yet. There are two suspects, and 1.7 deals with both and writes down which one it met.

**1. tilde lost sight of its own window.** This one is more likely. Just before a screen changes, tilde makes its window invisible, and brings it back once the change is over. When the screens differ from what it knew, it throws the window away and makes a new one. A sleeping Mac has no screen for a while, and wakes for moments in the dark. If the word that the screen was back went missing, there'd be no window, or an invisible one, and all you'd see is the still that macOS has underneath. Picking a wallpaper mends either.

macOS's own record of that night fits. The evening before, tilde's player left a line in it every twenty seconds, each time the film went round. After ten hours asleep it left nothing: no errors, and no film going round, until another wallpaper was picked.

**2. The video player stopped working.** Picking a wallpaper mends that too, because it makes a new player. Other live wallpaper apps have met this: [one of them](https://github.com/laobamac/MirageWallpaper/pull/92) found that macOS's video decoder is no longer valid after a sleep, and that a player made while macOS is only half awake, with the screen off, doesn't work either. But a broken player usually complains, and this one didn't.

Either way, tilde told its players to play and never looked whether the picture was really moving.

## What changed in 1.7

| Before | Now |
| --- | --- |
| The same player carried on after any sleep | After more than a minute away, every wall gets a new player, and only once the screen is really on |
| Nobody looked whether the film was moving | While it should be moving, tilde looks a second after it starts and then twice a minute. If it's standing still, it gets a new player. On the lock screen it's looked at every second and a half |
| Unlocking only took the lock screen's wallpaper down | On waking and on unlocking it checks that there's a wall on every screen, in view and moving. It does that four times in eight seconds, because macOS may still be sorting out its screens |
| With no screen at all, it took its window down | It keeps the window until there's a screen again |
| Nothing was written down about the wall | `Tilde --desktops` lists what happened lately. Times only, and it stays on your Mac |
| If macOS took tilde off the list of apps that open when you sign in, the switch was quietly off | The menu says "your mac switched this off". tilde never switches it back on by itself, because it may have been you |

## Still open

- 1.7 hasn't been through a whole night yet, which is where this was found, or a shutdown. Those are numbers 14 and 16. What it has been through: 99 minutes with the lid shut, with several half wakes in the dark along the way. Its own notes say "awake after 99 min. new players", then "you're back: moving" 12 seconds later, and that includes signing in. It also came back by itself after a restart (number 15), with the still up straight away and moving about five seconds after signing in.
- tilde isn't signed with Apple's paid programme. Apple's own engineers [say](https://developer.apple.com/forums/thread/799910) that can cause trouble with opening at login. It opened on the one Mac it was tried on. That doesn't say much about others.
- A player whose clock runs on while its picture stands still would fool the check. The new players after a sleep are there for that.
