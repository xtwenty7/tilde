# Runbook

What to do when something needs doing, or goes wrong. Run every command from this folder.

| | |
| --- | --- |
| Live site | https://tildechicken.com/ |
| Worker | `tilde` on Cloudflare. A second one, `tilde-wallpapers`, only forwards the old address and `www` |
| The app | https://github.com/xtwenty7/tilde/releases |
| Reports from strangers | https://github.com/xtwenty7/tilde/security/advisories |
| The name | `tildechicken.com`, registered and renewed at Cloudflare |
| `security.txt` runs out | 20 December 2027 |

**In trouble now?** [A: someone got in](#a-someone-got-into-an-account-or-a-token-leaked) · [B: the endpoint is being flooded](#b-the-endpoint-is-being-flooded) · [C: the app is wrong](#c-something-is-wrong-with-the-app) · [D: someone reported a problem](#d-someone-reported-a-security-problem) · [Take the site down](#take-the-site-down)

## Everyday jobs

### Publish a change

```sh
npm test               # stops you if a header, a policy or the app's list is wrong
git add -A && git commit -m "What changed" && git push
npm run deploy         # runs the tests again, then publishes
```

Then check it from outside. It takes about five minutes, and the last line should say `0 failed`:

```sh
python3 tests/abuse_checks.py | tee evidence/$(date +%F)-abuse-checks-live.txt
```

### Release a new version of the app

Change the version in `mac/Info.plist`, commit and push. Then tag it with the same number. A tag can't be moved or deleted afterwards (GitHub, settings, rules), so if something's wrong with a release, give the next one a new number:

```sh
git tag v1.1 && git push origin v1.1
```

GitHub builds and publishes it in a few minutes. Watch it at https://github.com/xtwenty7/tilde/actions, then download it the way a stranger would and open it. The site's button always points at the newest release.

### Undo a bad change

```sh
npx wrangler deployments list        # find the version before the bad one
npx wrangler rollback <version-id>   # pages, files and the Worker all go back together
```

Fix the code before you deploy again, or the problem comes straight back.

### Read the log

Live: `npx wrangler tail`. Older lines: Cloudflare dashboard, Workers, `tilde`, Observability.

Every line has four fields: `t`, `level`, `event` and `code`. **If you ever see anything else in one, treat it as a security problem.**

| Event | What it means | What to do |
| --- | --- | --- |
| `blocked_upload` | A picture was refused before it was opened | Nothing for a few. If one code jumps, a new phone or app may be making files the guard doesn't know |
| `client_error` | Something broke in a visitor's browser | Try the same thing yourself, in Safari too |
| `report_rejected` | Someone sent the endpoint something it doesn't accept | Nothing. It's working |
| `rate_limited` | Someone went over 10 a minute | Nothing, unless it lasts for hours. Then go to B |
| `worker_error` | Our own code failed | Look at it today. `limiter_missing` means the rate limits aren't set up, and the endpoint has shut itself |

Running `tests/abuse_checks.py` leaves about 100 lines. That's you.

### Regular jobs

| When | What |
| --- | --- |
| After every deploy | `python3 tests/abuse_checks.py`, and keep the output |
| Monthly | `npm audit`, and read through the log |
| Before 6 December 2027 | Move `Expires:` in `public/.well-known/security.txt` to a new date less than a year away. After that, `npm test` fails on purpose and blocks deploys |
| Before anything big changes | Review [THREAT_MODEL.md](THREAT_MODEL.md) |

---

## A: Someone got into an account, or a token leaked

**Signs:** a deploy you didn't make, code you don't recognise, an unfamiliar entry in Cloudflare's audit log, or a password or token that ended up on GitHub.

Do these in order, from a computer you trust. **Cut off access first and investigate second.**

1. **Cut off access.** In Cloudflare, open your profile:
   - Under API Tokens, delete any you don't recognise, and any that leaked.
   - Under Access Management, Connected Applications, remove Wrangler. That's what lets a computer deploy. You sign in again at step 6.
2. **Lock the accounts.** Change the password, check that two-step sign-in is on, and sign out every other session. Do your email first, then Cloudflare, then GitHub. On GitHub, also delete SSH keys you don't recognise.
3. **If the live site is serving something harmful, [take it down](#take-the-site-down) now.**
4. **See what they did.** In Cloudflare, Manage Account, Audit Logs. Then the commits on GitHub.
5. **Write down the times:** when it started, when you cut them off, and what changed.
6. **Put back a version you trust.** Run `npx wrangler login`, go back to a commit you know is good, run `npm test`, then `npm run deploy`. If only the live version is bad, `npx wrangler rollback` is quicker.
7. **If a token was committed to git**, deleting the file isn't enough, because it stays in the history. It must already be dead from step 1. Then remove it with `git filter-repo` and force-push.
8. **Tell people.** If anyone could have downloaded a changed file, say so in public, with the exact hours.
9. **Write it up** in `evidence`: the timeline, the cause and what changed so it can't happen again.

The project has no keys or tokens in it today. If one is ever needed, use `npx wrangler secret put` and never a file.

## B: The endpoint is being flooded

**Signs:** `rate_limited` or `report_rejected` lines that don't stop, or a Cloudflare email about usage.

The site itself is safe. Static files don't run our code, and the log can't fill up, because it takes 60 lines a minute of each kind. What a flood can use up is the free daily allowance of Worker requests, and **refused requests count towards it too**.

1. **Check it isn't you.** `tests/abuse_checks.py` looks exactly like this for five minutes.
2. **Check nothing got through.** Every line should still have only the four fields.
3. **Decide if it matters.** The Worker's page in Cloudflare shows the number of requests. If it's nowhere near the daily allowance, leave it alone.
4. **If it does matter, block it at the door.** In Cloudflare, open `tildechicken.com`, then Security, and make a rule: when the path equals `/api/report`, block. What a rule blocks never reaches the Worker, so it doesn't use up the allowance.

   If you can't get into the dashboard, this does the same from a terminal. It publishes the same site with no code behind it, so there's nothing left to flood:

   ```sh
   npx wrangler deploy -c wrangler.static.jsonc
   ```

   Pages, previews and "Snap your own" all keep working. Only the counting stops.
5. **Keep the evidence.** Save some log lines in `evidence`. They're safe to publish as they are, because they never held an address.
6. **Switch it back on** once it's quiet: delete the rule, or run `npm run deploy`. Then run `tests/abuse_checks.py`.
7. **Write down** when it started and stopped, and what you did.

**Two things that sound right and don't work here:**

- *Finding out who it is.* The log doesn't say, on purpose.
- *Lowering the rate limit, or answering 503.* The request has already been counted by then.

## C: Something is wrong with the app

**Signs:** a copy that fails `gh attestation verify`, a release you didn't make, or someone saying it did something strange.

1. **Take it away first.** On the Releases page, open the release and delete it, or mark it as a pre-release. The site's button then goes to the one before.
2. **Check the copy people had.** `gh attestation verify tilde.dmg -R xtwenty7/tilde`
   - *It fails:* the file didn't come from us. If it was on our Releases page, someone got into the GitHub account. Go to A.
   - *It passes:* the file came from our code, so the problem is in the code. The note names the commit. Look at what changed.
3. **Fix it and release a new version.** Never reuse a version number.
4. **Tell people.** The app can't go online, so it can't warn them or update itself. Say it on the site, in the release and wherever you posted it, with the exact versions affected.

## D: Someone reported a security problem

1. Answer within a week. That's what [SECURITY.md](SECURITY.md) promises.
2. Repeat it yourself before you change anything, and save the proof.
3. Fix it, and add a test that would have caught it.
4. Deploy, then confirm on the live site.
5. Write it up in `evidence`: what happened, why it mattered, the fix, the proof. The write-up of [23 December 2026](evidence/2026-12-23-live-checks.md) shows the shape.
6. Thank them, and ask if they'd like to be named.

## Take the site down

In the Cloudflare dashboard, open Workers, `tilde`, then the Domains tab, and remove `tildechicken.com`.

Also take the `routes` line out of `wrangler.jsonc`. If you don't, the next deploy puts the site back up.
