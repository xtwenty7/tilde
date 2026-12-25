# A look at the Mac app, 25 December 2026

**Who did it:** zero neigh, the AI that wrote the app, reading its own code as an attacker would. That makes it a self-review and not an independent test. The independent one is still to come: see [the brief](../PENTEST_BRIEF.md).

**What was looked at:** version 1.2, commit `130fc95`: the three Swift files, the two permissions, the release steps, and the `tilde.dmg` people download.

## Found, and fixed in 1.2.1

None of these let anyone read files, go online or take over a Mac. The sandbox was never the thing that failed.

| # | What was wrong | How bad | What changed |
| --- | --- | --- | --- |
| 1 | The app remembered your video as "what's up" before it had played. One that crashed the app would be opened again at every launch, and at every login if that was switched on | Medium | It now notes that it's trying. If it finds that note when it opens, it leaves the wall empty and says why |
| 2 | It checked your file, then copied it. Another program could have swapped the file in between | Low | It copies first and checks its own copy |
| 3 | A `.mov` can say "my pictures are in that other file" or "at this web address". The sandbox already blocked the internet, but the app never said no | Low | Videos that point elsewhere aren't followed, and every video is opened in one place |
| 4 | There was no limit on size, so a giant video could fill the memory or the disk | Low | 8192 pixels and 4 GB |
| 5 | Two videos dropped quickly shared one temporary file and could get mixed up | Low | Each copy has its own name, and leftovers are swept up |

## Checked, and fine

- The released `tilde.dmg` for 1.2 holds the eight wallpapers that are in this repository, byte for byte, and has the two permissions and no more
- No folder paths, account names or email addresses inside the program
- The release steps are pinned to exact commits, and nothing typed by a stranger reaches a command
- `npm audit`: no known problems

## Known, and left alone

- Anyone who can change files inside the installed app can change its list of fingerprints too
- Your own video stays in the app's folder after you take it down, and its first frame can show on the lock screen (T16)
- A video that crashes the app after more than three seconds would still come back at the next launch (T14)

## Tried on a real Mac

By the owner, on 25 December 2026. Ten bad videos were opened with version 1.2.1, one after another. The output is in [2026-12-25-bad-videos.txt](2026-12-25-bad-videos.txt). The menu opened by itself with a message when one was refused.

## The site, the same day

`tests/abuse_checks.py` found that the rate limit can be walked around: 40 of 40 requests got through when each one made a new connection. The same test had stopped at 8 and 9 the day before, so passing it once had told us less than we thought. Down one connection it stopped at 11. The test now checks both ways, and [T7](../THREAT_MODEL.md) says why it's been left.

## Not tested yet

These need a real Mac, and a person:

- [ ] A real crash, to see it come back with an empty wall
- [ ] macOS 13, 14 and 15, and an Intel Mac
