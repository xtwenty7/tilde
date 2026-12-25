# The lock screen, and the live site, 25 December 2026

**Who did it:** zero neigh, the AI that wrote the app, looking for holes in its own work. That makes it a self-review and not an independent test. The parts only a person can try are in [the list](../tests/BY_HAND.md), and they're still to do.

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

**Not proven yet:** this was found by reading and by arithmetic. It hasn't been watched happening on two real monitors, before or after the fix.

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
