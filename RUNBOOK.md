# Runbook

What to do when something needs doing, or goes wrong. Run every command from this folder.

| | |
| --- | --- |
| Live site | https://tilde-wallpapers.tilde-live.workers.dev/ |
| Worker | `tilde-wallpapers` on Cloudflare |
| Reports from strangers | https://github.com/xtwenty7/tilde/security/advisories |
| `security.txt` runs out | 30 June 2027 |

**In trouble now?** [A: someone got in](#a-someone-got-into-an-account-or-a-token-leaked) · [B: the endpoint is being flooded](#b-the-endpoint-is-being-flooded) · [C: a download is wrong](#c-a-download-doesnt-match-its-checksum) · [D: someone reported a problem](#d-someone-reported-a-security-problem) · [Take the site down](#take-the-site-down)

## Everyday jobs

### Publish a change

```sh
npm test               # stops you if a checksum, header or policy is wrong
git add -A && git commit -m "What changed" && git push
npm run deploy         # runs the tests again, then publishes
```

Then check it from outside. It takes about three minutes, and the last line should say `0 failed`:

```sh
python3 tests/abuse_checks.py | tee evidence/$(date +%F)-abuse-checks-live.txt
```

### Undo a bad change

```sh
npx wrangler deployments list        # find the version before the bad one
npx wrangler rollback <version-id>   # pages, files and the Worker all go back together
```

Fix the code before you deploy again, or the problem comes straight back.

### Read the log

Live: `npx wrangler tail`. Older lines: Cloudflare dashboard, Workers, `tilde-wallpapers`, Observability.

Every line has four fields: `t`, `level`, `event` and `code`. **If you ever see anything else in one, treat it as a security problem.**

| Event | What it means | What to do |
| --- | --- | --- |
| `blocked_upload` | A picture was refused before it was opened | Nothing for a few. If one code jumps, a new phone or app may be making files the guard doesn't know |
| `client_error` | Something broke in a visitor's browser | Try the same thing yourself, in Safari too |
| `report_rejected` | Someone sent the endpoint something it doesn't accept | Nothing. It's working |
| `rate_limited` | Someone went over 10 a minute | Nothing, unless it lasts for hours. Then go to B |
| `worker_error` | Our own code failed | Look at it today. `limiter_missing` means the rate limits aren't set up, and the endpoint has shut itself |

Running `tests/abuse_checks.py` leaves about 70 lines. That's you.

### Regular jobs

| When | What |
| --- | --- |
| After every deploy | `python3 tests/abuse_checks.py`, and keep the output |
| Monthly | `npm audit`, and read through the log |
| Before 16 June 2027 | Move `Expires:` in `public/.well-known/security.txt` to a new date less than a year away. After that, `npm test` fails on purpose and blocks deploys |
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

1. **Check it isn't you.** `tests/abuse_checks.py` looks exactly like this for three minutes.
2. **Check nothing got through.** Every line should still have only the four fields.
3. **Decide if it matters.** The Worker's page in Cloudflare shows the number of requests. If it's nowhere near the daily allowance, leave it alone.
4. **If it does matter, switch the endpoint off.** This publishes the same site with no code behind it, so there's nothing left to flood:

   ```sh
   npx wrangler deploy -c wrangler.static.jsonc
   ```

   Pages, downloads and "Snap your own" all keep working. Only the counting stops.
5. **Keep the evidence.** Save some log lines in `evidence`. They're safe to publish as they are, because they never held an address.
6. **Switch it back on** with `npm run deploy` once it's quiet, then run `tests/abuse_checks.py`.
7. **Write down** when it started and stopped, and what you did.

**Three things that sound right and don't work here:**

- *Finding out who it is.* The log doesn't say, on purpose.
- *Blocking them with a firewall rule.* That needs our own domain. A `workers.dev` address can't have one.
- *Lowering the rate limit, or answering 503.* The request has already been counted by then.

## C: A download doesn't match its checksum

1. Compare the live file with the list: `shasum -a 256 ~/Downloads/"the file.mp4"` against `public/SHA256SUMS.txt` **in this repository**, not on the site.
2. Run `npm run manifest -- --check`. If it fails, your own copy changed. Put the right file back from git.
3. If your copy is fine and the live one is wrong, assume someone got into the Cloudflare account. Go to A.

## D: Someone reported a security problem

1. Answer within a week. That's what [SECURITY.md](SECURITY.md) promises.
2. Repeat it yourself before you change anything, and save the proof.
3. Fix it, and add a test that would have caught it.
4. Deploy, then confirm on the live site.
5. Write it up in `evidence`: what happened, why it mattered, the fix, the proof. The write-up of [23 December 2026](evidence/2026-12-23-live-checks.md) shows the shape.
6. Thank them, and ask if they'd like to be named.

## Take the site down

In the Cloudflare dashboard, open Workers, `tilde-wallpapers`, then the Domains tab, and turn off the workers.dev address.

Also set `"workers_dev": false` in `wrangler.jsonc`. If you don't, the next deploy puts the site back up.
