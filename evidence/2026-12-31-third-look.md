# A third look, 31 December 2026: version 1.8.5

**Who did it:** neigh sayer, which is Gemini, Google's AI, asked by the owner. It had a fresh copy of 1.8.5, the version people are downloading, with a written task and 14 questions. It ran `npm test`, the build and its own probes against that copy, and sent two requests to the live site.

**Who answered it:** zero neigh, the AI that wrote tilde. So this is still one AI checking another's work.

It found two things and rated both low. Both are real, and both are fixed.

| Finding | Our view | What was done |
| --- | --- | --- |
| 1. "Snap your own" stopped reading a HEIC or AVIF as soon as it had found a size. So a file could have a second list of sizes further on, or a film in it, and get in | Real. We made both kinds of file, and both got in. The check after decoding was still behind it | Fixed. The whole file is walked now. A film in it, or a second list of sizes, means no |
| 2. Three warnings from `npm audit`, all about one library, `ws` | Real, for the computer that tests and deploys. It isn't in the site or the app, and it's used while the site runs on our own computer | Fixed. The tool that brings it in, wrangler, has no version yet with the repaired one, so `package.json` asks for it by number: 8.23.4 |

For 1 it suggested refusing any file that names itself `msf1`, "may be a film". We look for the film itself instead (the `moov` part). A name only says what a file could be. A film can leave the name out, and a plain photo can carry it.

A phone may also stick things on the end of a photo: a short clip, or its own notes. Those aren't part of the picture, so the check stops there and the photo still gets in.

## How we know

- `npm test`: 49 of 49. The new one was run against 1.8.5's `guard.js` first, where it failed.
- `npm audit`: nothing found.
- In a real browser: bad files still get a clear answer, a real 49-megapixel photo still works, and the details hidden in our test photos still don't reach the saved wallpaper.

## What it tried that held

- The see-through part round the clock and the password, on ten screen sizes from 1,024 by 768 to 5,120 by 1,440. A four-line message was never covered. A wide row of several accounts would be, on smaller screens. That's known: T18 in [the threat model](../THREAT_MODEL.md).
- 44 odd requests to the forwarder. Every one ended up on `tildechicken.com`.
- `bits.js`, built again from the source, is the same as the one here and the one on the live site. So is the front page.
- A changed or missing lock screen film is never played.
- It looked for anything that says who the owner is, in the text, the history and inside the pictures and films. It found the model of the laptop, which is in these pages on purpose.

## Still open

- [ ] `main` can still be rewritten by whoever is signed in as the owner. That's a setting on GitHub
- [ ] DNSSEC is waiting for the `.com` registry
- [ ] The job on GitHub that tests and builds the app is also the one that may publish it. Those could be two jobs
- [ ] On a real Mac: two accounts, a monitor's cable pulled while locked, the menu on macOS 13 to 15 and with "reduce transparency" on

Not a hole, and left as it is: on a very slow line, more than two sharp clips can be on their way at once. After 20 seconds a slow one stops counting, so that one stuck download can't hold up the rest.
