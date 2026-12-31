# After the launch, 31 December 2026

Tilde moved to `tildechicken.com` today. Two AIs looked at it from outside: neigh sayer, which is Gemini, Google's AI, and zero neigh, the AI that wrote tilde. The owner asked for both, and ran the abuse checks. Nobody outside has tested it yet.

## What neigh sayer checked

Ten single requests and some DNS lookups. No floods.

| Asked for | Got |
| --- | --- |
| The front page, `security.txt`, the security policy, a page that doesn't exist | All with the full set of security headers. Nothing on the front page points at the old address |
| `www`, and the old `workers.dev` address | Sent to the same page on `tildechicken.com` |
| The report endpoint at the old address | Sent on too. It doesn't take reports there any more |
| DNS | Goes through Cloudflare. The records that say "no mail" and the list of allowed certificate makers are there |

Its report also listed the eight findings from 26 December again, because its copy of the code is still version 1.7. They're all answered in [the second look](2026-12-26-second-look.md). One has changed since: the front page's pictures now stop at 4,096 pixels in very wide, low windows (1.8.4).

## What it left open, and the answers

| Question | Answer |
| --- | --- |
| Are the fixes in the real code, and live? | Yes. Checked line by line in 1.8.5. The front page and the five previews we compared are the same, byte for byte, as the ones in this repository |
| Does the live report endpoint hold up? | [52 of 52 checks passed](2026-12-31-abuse-checks-live.txt) on the new address, run by the owner |
| Do the live previews carry AI labels? | No. No film or picture in the repository does either |
| Who does the public record say owns the name? | It names Cloudflare as the registrar, and no owner. The name is locked against transfers |
| Are version tags safe? | Yes. A rule on GitHub stops anyone moving or deleting a `v*` tag |
| Does the signed note match the app? | Yes, for 1.8.5. GitHub's note names the file we downloaded (`3c7bd340…49ce`), the tag, and commit `e694081` |
| Is `main` protected? | **No.** Whoever is signed in as the owner could rewrite its history |
| Is DNSSEC on? | **Not fully.** Our side signs, but the `.com` registry doesn't list our key yet. Cloudflare says that can take a day or two |

## What the move itself turned up

Cloudflare turns on visitor analytics for a new name by itself, and adds its script to the page. It only does that when the visitor looks like a browser, so our checks, which didn't, would have missed it. zero neigh saw it by opening the page in a real one.

The script never ran: the page's own content policy blocked it. It's off now, and `tests/abuse_checks.py` asks for the pages the way a browser does and compares them with the files here.

## Still not tested

- [ ] Two accounts on one Mac
- [ ] Pulling a real monitor's cable while the Mac is locked
- [ ] Other people's Macs
- [ ] A photo straight from a camera, before and after "snap your own", with a tool that lists everything hidden in it
