#!/usr/bin/env python3
"""
Knocks on the live site the way an attacker would, and checks that every door stays shut.

    python3 tests/abuse_checks.py                                  the live site
    python3 tests/abuse_checks.py --base http://127.0.0.1:8787     a local copy, after: npm run dev

Needs nothing but Python 3.8 or newer. Takes three to five minutes, nearly all of it waiting for the
rate limit to reset. Only run it against a site you own. It sends about 120 small requests. Add --burst for the rate limit alone.

It never prints your address, and the log entries it causes hold a reason code and nothing else.
"""
import argparse
import http.client
import json
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
from urllib.parse import urlsplit
from datetime import datetime, timezone
from pathlib import Path

LIVE = "https://tildechicken.com"

# The Worker has exactly one route. REPORT_LIMIT and LOG_LIMIT in wrangler.jsonc are not addresses:
# they are the two counters behind this route (10 requests a minute per visitor, and 60 log lines a
# minute per kind of event). See src/worker.js.
LOG_ENDPOINT = "/api/report"

AGENT = "tilde-abuse-checks/1.0"
# Cloudflare can add a script of its own, but only when something that looks like a browser asks
BROWSER = {"Accept": "text/html,application/xhtml+xml", "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15"}
PAGES = Path(__file__).resolve().parent.parent / "public"
CANARY = "CANARY-7f3a"                    # goes in every bad payload, so we can spot one being echoed back
GOOD = {"v": 1, "code": "file_empty"}
CUT = 0
passed = failed = warned = 0


class Quiet(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None                       # a redirect should be reported, not followed


def request(base, path, method="GET", body=None, headers=None):
    """Returns (status, headers with lower-case names, body bytes). Never raises for a 4xx or 5xx."""
    req = urllib.request.Request(base + path, data=body, method=method)
    for k, v in {"User-Agent": AGENT, **(headers or {})}.items():
        if v is not None:
            req.add_header(k, v)
    if body is not None and not any(k.lower() == "content-type" for k in (headers or {})):
        req.add_unredirected_header("Content-type", "")
    opener = urllib.request.build_opener(Quiet, urllib.request.ProxyHandler({}) if "127.0.0.1" in base else urllib.request.ProxyHandler())
    try:
        with opener.open(req, timeout=30) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read()
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read()
    except (urllib.error.URLError, ConnectionError) as e:
        if isinstance(getattr(e, "reason", e), ConnectionError):
            return CUT, {}, b""           # hung up on us part-way through, which is a fair answer to a huge body
        raise


def check(name, ok, detail=""):
    global passed, failed
    if ok:
        passed += 1
    else:
        failed += 1
    print(f"  {'PASS' if ok else 'FAIL'}  {name}{'  ' + detail if detail else ''}", flush=True)


def warn(name, detail=""):
    global warned
    warned += 1
    print(f"  WARN  {name}{'  ' + detail if detail else ''}", flush=True)


def section(title):
    print(f"\n{title}", flush=True)


def pause(seconds):
    print(f"  ....  waiting {seconds}s for the rate limit to reset", flush=True)
    time.sleep(seconds)


def report(base, path=LOG_ENDPOINT, **over):
    """POST to the endpoint. A 429 here only means we've used up this minute, so wait and ask again."""
    args = {"method": "POST", "body": json.dumps(GOOD).encode(), "headers": {}}
    args.update(over)
    args["headers"] = {"Content-Type": "application/json", "Origin": base, **args["headers"]}
    for _ in range(3):
        status, headers, body = request(base, path, **args)
        if status != 429:
            return status, headers, body
        pause(61)
    return status, headers, body


def security_headers(where, h, page):
    csp = {d.split()[0]: d.split()[1:] for d in h.get("content-security-policy", "").split(";") if d.strip()}
    age = re.search(r"max-age=(\d+)", h.get("strict-transport-security", ""))
    want = {
        "CSP starts from 'none'": csp.get("default-src") == ["'none'"],
        "CSP has no unsafe-* or wildcard": bool(csp) and not re.search(r"unsafe|\*", h["content-security-policy"]),
        "can't be framed": csp.get("frame-ancestors") == ["'none'"] and h.get("x-frame-options") == "DENY",
        "HSTS is a year or more": bool(age) and int(age.group(1)) >= 31536000,
        "nosniff": h.get("x-content-type-options") == "nosniff",
        "Referrer-Policy": h.get("referrer-policy") == "no-referrer",
        "Permissions-Policy": all(f"{p}=()" in h.get("permissions-policy", "") for p in ("camera", "microphone", "geolocation")),
        "no CORS": "access-control-allow-origin" not in h,
        "no cookies": "set-cookie" not in h,
    }
    if page:
        want["scripts only from this site"] = csp.get("script-src") == ["'self'"]
        want["Trusted Types on"] = csp.get("require-trusted-types-for") == ["'script'"]
    missing = [k for k, ok in want.items() if not ok]
    check(where, not missing, f"{len(want)} of {len(want)}" if not missing else "missing: " + ", ".join(missing))


def seen_as(base, times=8):
    """How many visitors, at how many Cloudflare locations, we look like when every request makes a new connection. Neither is named."""
    who, where = set(), set()
    for _ in range(times):
        status, _, body = request(base, "/cdn-cgi/trace")
        facts = dict(line.split("=", 1) for line in body.decode("utf-8", "replace").splitlines() if "=" in line) if status == 200 else {}
        if "ip" in facts:
            ip = facts["ip"]
            who.add(":".join(ip.split(":")[:4]) if ":" in ip else ip)       # a home's IPv6 /64 is one visitor, as in src/worker.js
            where.add(facts.get("colo", "?"))
    return len(who), len(where)


def one_line(base, times):
    """The same request again and again down one connection, the way a browser does it."""
    at = urlsplit(base)
    line = (http.client.HTTPSConnection if at.scheme == "https" else http.client.HTTPConnection)(at.netloc, timeout=30)
    got = []
    for _ in range(times):
        line.request("POST", LOG_ENDPOINT, json.dumps(GOOD), {"User-Agent": AGENT, "Content-Type": "application/json", "Origin": base})
        r = line.getresponse()
        r.read()
        got.append((r.status, r.getheader("Retry-After")))
    line.close()
    return got


def burst(base):
    section("6. A rapid burst trips the rate limit")
    pause(61)
    t = time.time()
    got = one_line(base, 25)
    codes = [c for c, _ in got]
    ok, no = codes.count(204), codes.count(429)
    print(f"  ....  25 requests down one connection in {time.time() - t:.1f}s: " + " ".join(map(str, codes)))
    check("the first ones get through", codes[0] == 204, f"{ok} accepted")
    check("then it answers 429", no > 0, f"{no} refused, starting at request {codes.index(429) + 1}" if no else "never refused")
    check("nothing but 204 and 429", ok + no == len(codes))
    check("still refusing at the end", codes[-1] == 429)
    check("429 says when to come back", no > 0 and all(after == "60" for c, after in got if c == 429), "Retry-After: 60")
    if ok > 20:
        warn("more got through than expected", "Cloudflare's limit is approximate, but 10 is the target")

    section("7. The same burst, with a new connection every time")
    visitors, places = seen_as(base)
    if visitors:
        print(f"  ....  Cloudflare sees you as {visitors} visitor{'' if visitors == 1 else 's'}, at {places} location{'' if places == 1 else 's'}")
    pause(61)
    t = time.time()
    codes = [request(base, LOG_ENDPOINT, "POST", json.dumps(GOOD).encode(), {"Content-Type": "application/json", "Origin": base})[0] for _ in range(40)]
    ok, no = codes.count(204), codes.count(429)
    print(f"  ....  40 requests in {time.time() - t:.1f}s: " + " ".join(map(str, codes)))
    check("nothing but 204 and 429", ok + no == len(codes))
    if ok > 20:
        warn(f"{ok} of 40 got through", "known, and accepted: Cloudflare doesn't always add up separate connections. See T7 in THREAT_MODEL.md")
    else:
        check("then it answers 429", no > 0, f"{ok} accepted, {no} refused")


def everything_else(base):
    section("1. Security headers on live responses")
    for path, status, page in (("/", 200, True), ("/js/app.js", 200, True), ("/previews/share.jpg", 200, True), ("/previews/last-light.mp4", 200, True), ("/no-such-page", 404, True)):
        s, h, _ = request(base, path, method="HEAD" if path.endswith((".mp4", ".jpg")) else "GET")
        security_headers(f"{path} ({s})", h, page) if s == status else check(path, False, f"expected {status}, got {s}")
    s, h, _ = report(base, body=b"{}")
    security_headers(f"{LOG_ENDPOINT} ({s})", h, False)
    for path, name in (("/", "index.html"), ("/no-such-page", "404.html")):
        _, _, body = request(base, path, headers=BROWSER)
        ours, added = (PAGES / name).read_bytes(), re.findall(rb"<script[^>]+src=[\"'](https?://[^/\"']+)", body)
        check(f"{path} reaches a browser just as we wrote it", body == ours, "" if body == ours else "someone added a script from " + ", ".join(sorted({a.decode() for a in added})) if added else "it differs from public/" + name + ". Deployed the latest?")
    if base.startswith("https://"):
        s, h, _ = request("http://" + base[8:], "/humans.txt?a=1")
        check("http goes to https", s in (301, 308) and h.get("location") == base + "/humans.txt?a=1", f"{s} {h.get('location', '')}")

    section("2. security.txt")
    s, h, b = request(base, "/.well-known/security.txt")
    text = b.decode("utf-8", "replace")
    check("served as plain text", s == 200 and h.get("content-type", "").startswith("text/plain"), f"{s} {h.get('content-type')}")
    contact = re.search(r"^Contact: (\S+)$", text, re.M)
    if contact and re.search(r"github\.com/(username|user|owner)/|/repo/security", contact.group(1), re.I):
        check("Contact is a private GitHub advisory link", False, "it points at the example name, which could be a stranger's account")
    elif contact and "__OWNER__" in contact.group(1):
        warn("Contact is still the placeholder", "fix with: npm run set-repo -- owner/repo")
    else:
        check("Contact is a private GitHub advisory link", bool(contact) and bool(re.fullmatch(r"https://github\.com/[\w-]+/[\w.-]+/security/advisories/new", contact.group(1))))
    exp = re.search(r"^Expires: (\S+)$", text, re.M)
    when = datetime.strptime(exp.group(1)[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc) if exp else None
    days = (when - datetime.now(timezone.utc)).days if when else -1
    check("Expires is in the future and under a year away", 0 < days < 366, f"{days} days left")

    section("3. Nothing else answers under /api, and the address can't carry messages")
    for path in ("/api", "/api/", "/api/log", "/api/logs", "/api/report/", "/api/report/../admin", "/API/REPORT"):
        s, _, _ = request(base, path, "POST", json.dumps(GOOD).encode(), {"Content-Type": "application/json", "Origin": base})
        check(f"POST {path}", s in (404, 405), str(s))

    for name, tail in (("words after a ?", f"?note={CANARY}"), ("a script after a ?", f"?%3Cscript%3E{CANARY}")):
        s, _, _ = report(base, LOG_ENDPOINT + tail)
        check(f"POST {LOG_ENDPOINT} with {name}", s == 404, f"{s}" + ("" if s == 404 else ", so a stranger's words can reach the log. Deploy the latest Worker"))

    section("4. Bad reports are refused, with an empty answer")
    js = lambda x: json.dumps(x).encode()
    xss = f"<script>alert('{CANARY}')</script>"
    cases = [
        ("unknown reason code", 400, {"body": js({"v": 1, "code": CANARY})}),
        ("right word, wrong case", 400, {"body": js({"v": 1, "code": "FILE_EMPTY"})}),
        ("built-in name: __proto__", 400, {"body": js({"v": 1, "code": "__proto__"})}),
        ("code is a list", 400, {"body": js({"v": 1, "code": ["file_empty"]})}),
        ("wrong version", 400, {"body": js({"v": 2, "code": "file_empty"})}),
        ("XSS in the code", 400, {"body": js({"v": 1, "code": xss})}),
        ("XSS in an extra field", 400, {"body": js({**GOOD, "n": f"<img src=x onerror={CANARY}>"})}),
        ("fake log line in the code", 400, {"body": js({"v": 1, "code": f'x"}}\n{{"event":"{CANARY}'})}),
        ("a file name slipped in", 400, {"body": js({**GOOD, "file": f"{CANARY}.jpg"})}),
        ("broken JSON", 400, {"body": b'{"v":1,"code":'}),
        ("bytes that aren't text", 400, {"body": b'{"v":1,"code":"\xff\xfe"}'}),
        ("empty body", 400, {"body": b""}),
        ("body of 97 bytes, one too many", 413, {"body": js(GOOD).ljust(97)}),
        ("body of 1 MB", 413, {"body": CANARY.encode() * 95000}),
        ("Content-Type: text/plain", 415, {"headers": {"Content-Type": "text/plain"}}),
        ("Content-Type: a form", 415, {"headers": {"Content-Type": "application/x-www-form-urlencoded"}}),
        ("Content-Type: text/html", 415, {"headers": {"Content-Type": "text/html"}}),
        ("from another website", 403, {"headers": {"Origin": "https://evil.example"}}),
        ("from a lookalike website", 403, {"headers": {"Origin": base + ".evil.example"}}),
        ("no Origin at all", 403, {"headers": {"Origin": None}}),
        ("GET", 405, {"method": "GET", "body": None}),
        ("PUT", 405, {"method": "PUT"}),
        ("DELETE", 405, {"method": "DELETE", "body": None}),
    ]
    for name, want, over in cases:
        s, h, b = report(base, **over)
        leak = CANARY.encode() in b or CANARY in str(h)
        cut = s == CUT and want == 413
        check(name, (s == want or cut) and not b and not leak, ("connection cut off" if cut else f"{s}") + ("" if s == want or cut else f", expected {want}") + (", answer wasn't empty" if b else "") + (", ECHOED THE PAYLOAD" if leak else ""))

    section("5. A good report is accepted")
    s, _, b = report(base)
    check("known reason code", s == 204 and not b, str(s))


def main():
    ap = argparse.ArgumentParser(description="Abuse checks for Tilde")
    ap.add_argument("--base", default=LIVE)
    ap.add_argument("--burst", action="store_true", help="only the rate limit, sections 6 and 7")
    a = ap.parse_args()
    base = a.base.rstrip("/")
    print(f"Tilde abuse checks\n  target    {base}\n  endpoint  POST {LOG_ENDPOINT}\n  started   {datetime.now(timezone.utc):%Y-%m-%d %H:%M:%S} UTC")

    if not a.burst:
        everything_else(base)
    burst(base)

    print(f"\n{passed} passed, {failed} failed, {warned} warning{'' if warned == 1 else 's'}   finished {datetime.now(timezone.utc):%H:%M:%S} UTC")
    return 1 if failed else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except urllib.error.URLError as e:
        if isinstance(e.reason, ssl.SSLCertVerificationError):
            sys.exit("\nPython can't find its certificates. If you installed it from python.org, open Applications > Python and run Install Certificates.command, then try again.")
        sys.exit(f"\nCouldn't reach the site: {e.reason}")
    except KeyboardInterrupt:
        sys.exit("\nStopped.")
