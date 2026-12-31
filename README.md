# Tilde

Free live wallpapers for Mac, drawn entirely in letters, in a menu bar app, and a web page that turns your own picture into one. Live at https://tildechicken.com/

- **The Mac app** lives in your menu bar and hangs one of eight scenes behind your desktop icons. It can't go online. The code is in [mac](mac), and GitHub builds the download from it.
- **Snap your own** turns a visitor's own picture into a wallpaper, in the browser. Pictures are never uploaded. Drop the result on the app and it hangs that too.

Everything is free, with no account and nothing to follow.

It's also a security exercise: a small real site, hardened on purpose, so it can be tested and written about.

## Security

| Read this | To find out |
| --- | --- |
| [THREAT_MODEL.md](THREAT_MODEL.md) | Who might attack it, what stops them, and what's still open |
| [ARCHITECTURE.md](ARCHITECTURE.md) | How each defence works, and why |
| [RUNBOOK.md](RUNBOOK.md) | How to publish, undo, read the log, and what to do in a break-in or a flood |
| [SECURITY.md](SECURITY.md) | How to report a problem, and what's fair game to test |
| [tests/abuse_checks.py](tests/abuse_checks.py) | The checks that knock on the live site the way an attacker would |
| [evidence](evidence) | Results from real runs, including a flaw that was found and fixed |

One person had the eye. The typing was done by zero neigh, an AI: the scenes, the site, the app and the tests. neigh sayer, another AI, went looking for what zero neigh got wrong. That one is Gemini, by Google, and [what it found](evidence) is all here.

## Run it

You need [Node](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev            # the real Worker and headers, on your own machine
npm test               # 41 checks, a few seconds
npm run test:browser   # the whole site in Chrome, about five minutes
bash mac/build.sh      # the Mac app, on a Mac
```

To check the live site from outside, the way an attacker would: `python3 tests/abuse_checks.py`

## Put it online

```sh
npx wrangler login     # once. Opens Cloudflare in your browser
npm run deploy         # runs the tests, then publishes
```

If Wrangler says the Worker was last changed in the dashboard, that's the old drag-and-drop upload. Answer yes to replace it.

## Change things

| To do this | Do this |
| --- | --- |
| Release a new version of the app | [mac/README.md](mac/README.md#releasing-a-new-version) |
| Swap a scene | Change its folder in `mac/shelf` and its line in `mac/shelf/list.json`. It needs two films: `wallpaper.mp4`, and `lock.mp4` for the lock screen, which hardly moves near the clock and the password. Its first frame is the still that macOS keeps, so nothing in the middle of it may look as if it's falling. Then change its previews in `public/previews` (`tiny-` and `light-` are what a slow connection sees first, `big-` is for "see it big"), its words in `public/js/scenes.js` and its icon in `public/js/dom.js`. `npm test` says if they disagree |
| Change the drawing engine | Edit `engine/engine.js`, then `npm run build` |
| Change where security reports go | `npm run set-repo -- owner/repo`. That repo has to be public, with private vulnerability reporting on |
| See what's being blocked | Cloudflare dashboard, Workers, tilde, Observability. Or `npx wrangler tail` |
| Charge for an export later | Change `access` in `public/js/exports.js`, and read the next section first |

## About charging for "Snap your own"

Every save already goes through one function, `authorize` in `public/js/exports.js`, so locking an export is a one-word change and the page already handles "no".

**That lock would be easy to get past.** The maker runs in the visitor's own browser, so they can edit the page and skip the check. It's fine for being clear about what's paid, and it isn't enforcement. Real enforcement needs a server to do something the browser can't do alone. The options are in [ARCHITECTURE.md](ARCHITECTURE.md#charging-for-exports-later).

## What's here

```
mac/             the Mac app: four Swift files, the eight wallpapers, and the script that builds it
.github/         builds and signs a release of the app when a version is tagged
public/          everything visitors can fetch
  _headers       security headers, applied by Cloudflare
  js/guard.js    checks a picture before the browser opens it
  js/ring.js     the front page scene, in 3D: the hand, the black sun, the dunes and the eight cubes
  js/fingers.js  the hand's 21 bones, its poses, and the snap
  js/hero.js     runs that scene: pointer, keyboard, the snap, and the real buttons on top of the cubes
  models/        the hand (its licence is beside it)
  js/crop.js     the crop frame, always the shape of the visitor's screen
  js/maker.js    "Snap your own"
  js/setup.js    the app's menu, working on a desktop drawn on the page
  js/glass.js    bends what's behind a glass button at its edge, where the browser can
  js/exports.js  the one gate for exports
  js/report.js   sends one word when something fails
  js/bits.js     built from engine/
src/worker.js    the only code that runs on the server: POST /api/report
engine/          the picture engine, and the libraries it bundles
scripts/         build, set-repo
test/            unit tests, browser tests, test pictures
tests/           abuse_checks.py, which runs against the live site, and make_fixtures.py and make_videos.py, which make hostile pictures and videos to try by hand
wrangler.static.jsonc   the site with no code behind it, for emergencies (see RUNBOOK.md)
```

## Licences

No licence has been chosen for Tilde's own code and scenes yet, so all rights are reserved. mp4-muxer is MIT (`engine/mp4-muxer.LICENSE`). Geist, Science Gothic and JetBrains Mono are under the SIL Open Font License (`public/fonts/LICENSES.txt`). Walk Home is made from a photo by David Werbrouck on Unsplash. The hand is made from the MakeHuman base mesh, which is CC0 (`public/models/LICENSE.txt`). The skull in Rich Soil is by Vladimir Petkovic, from the [glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ScatteringSkull), and it's CC0 too.
