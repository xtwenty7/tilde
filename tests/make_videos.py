#!/usr/bin/env python3
"""
Makes thirteen bad videos to throw at the Mac app, and listens in case one of them gets it to call out.

    python3 tests/make_videos.py            makes them in tests/fixtures/videos
    python3 tests/make_videos.py --try      makes them, opens each one with tilde, and says what happened. About a minute, on a Mac
                                            Add --then FILE to hang your own video again afterwards, and --save FILE to keep the results
    python3 tests/make_videos.py --listen   makes them, then waits. Drop them on the ~ one by one. Ctrl-C to stop

Every one is harmless anywhere else. What should happen: tilde says it can't play it, or plays what little there is, and stays
open. What should never happen: it quits, it freezes, or a line saying CAUGHT turns up here.
Needs nothing but Python 3.8 or newer.
"""
import argparse
import http.server
import re
import struct
import subprocess
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "tests" / "fixtures" / "videos"
BASE = ROOT / "public" / "previews" / "light-deep-pulse.mp4"
PORT = 8123
TRAP = f"http://127.0.0.1:{PORT}/caught.mp4"
APP = Path("/Applications/tilde.app")
CRASHES = Path.home() / "Library" / "Logs" / "DiagnosticReports"
BOXES = {b"moov", b"trak", b"mdia", b"minf", b"stbl", b"dinf", b"edts"}


def read(data):
    """An mp4 is boxes inside boxes: [name, contents or a list of more boxes]."""
    out, at = [], 0
    while at + 8 <= len(data):
        size, name = struct.unpack(">I4s", data[at:at + 8])
        if size < 8 or at + size > len(data):
            break
        inside = data[at + 8:at + size]
        out.append([name, read(inside) if name in BOXES else inside])
        at += size
    return out


def write(boxes):
    out = b""
    for name, inside in boxes:
        body = write(inside) if isinstance(inside, list) else inside
        out += struct.pack(">I4s", len(body) + 8, name) + body
    return out


def change(boxes, name, how):
    """Applies how(contents) to every box with this name."""
    return [[n, how(v) if n == name else change(v, name, how) if isinstance(v, list) else v] for n, v in boxes]


def giant(v):                                  # the picture claims to be 30,000 pixels across, in both places it says so
    return v[:-8] + struct.pack(">II", 30000 << 16, 30000 << 16)


def giant_entry(v):
    return v[:8 + 32] + struct.pack(">HH", 30000, 30000) + v[8 + 36:]


def swap_contents(boxes, new):                 # a new contents page at the end, and a blank where the old one was, so the pictures stay where it says they are
    blank = [b"free", bytes(len(write([b for b in boxes if b[0] == b"moov"])) - 8)]
    return [blank if b[0] == b"moov" else b for b in boxes] + [[b"moov", new]]


def second_giant(boxes):                       # a small picture in front, and a giant one behind it
    moov = next(v for n, v in boxes if n == b"moov")
    first = next(t for t in moov if t[0] == b"trak")
    behind = change(change([first], b"tkhd", lambda v: giant(v[:12] + struct.pack(">I", 99) + v[16:])), b"stsd", giant_entry)
    return swap_contents(boxes, moov + behind)


def stretched(v):                              # small, but it asks to be shown forty times bigger. The nine numbers before the size say how it's turned
    return v[:-44] + struct.pack(">9i", 40 << 16, 0, 0, 0, 40 << 16, 0, 0, 0, 1 << 30) + v[-8:]


def no_length(boxes):                          # every frame lasts no time at all
    def still(v):
        many = struct.unpack(">I", v[4:8])[0]
        return v[:8] + b"".join(v[8 + n * 8:12 + n * 8] + bytes(4) for n in range(many))
    boxes = change(boxes, b"stts", still)
    boxes = change(boxes, b"tkhd", lambda v: v[:20] + bytes(4) + v[24:])
    boxes = change(change(boxes, b"mdhd", lambda v: v[:16] + bytes(4) + v[20:]), b"mvhd", lambda v: v[:16] + bytes(4) + v[20:])
    moov = next(v for n, v in boxes if n == b"moov")
    return swap_contents(boxes, [[n, [b for b in v if b[0] != b"edts"]] if n == b"trak" else [n, v] for n, v in moov])


def elsewhere(target):                         # "the pictures aren't in this file, they're over there"
    entry = b"\x00\x00\x00\x00" + target.encode() + b"\x00"
    return lambda v: struct.pack(">II", 0, 1) + struct.pack(">I4s", len(entry) + 8, b"url ") + entry


def make():
    if not BASE.exists():
        sys.exit(f"Run this inside the repository. It starts from {BASE.relative_to(ROOT)}")
    real = BASE.read_bytes()
    boxes = read(real)
    names = [n for n, _ in boxes]
    assert b"moov" in names and b"mdat" in names, "the starting video isn't laid out as expected"
    deep = b""
    for _ in range(20000):
        deep = struct.pack(">I4s", len(deep) + 8, b"moov") + deep
    noise = bytes((n * 197 + (n >> 7)) & 255 for n in range(200_000))
    films = {
        "01 cut in half.mp4": real[:len(real) // 2],
        "02 no contents page.mp4": write([b for b in boxes if b[0] != b"moov"]),
        "03 thirty thousand pixels.mp4": write(change(change(boxes, b"tkhd", giant), b"stsd", giant_entry)),
        "04 four billion frames.mp4": write(change(boxes, b"stsz", lambda v: v[:8] + b"\xff\xff\xff\xff" + v[12:])),
        "05 boxes in boxes.mp4": boxes and write(boxes[:1]) + deep,
        "06 a box that ends before it starts.mp4": write(boxes[:1]) + struct.pack(">I4s", 1, b"moov") + b"\x00" * 7 + b"\x01" + noise[:4096],
        "07 points at the internet.mov": write(change(boxes, b"dref", elsewhere(TRAP))),
        "08 points at your files.mov": write(change(boxes, b"dref", elsewhere("file:///etc/hosts"))),
        "09 a playlist in disguise.mp4": f"#EXTM3U\n#EXT-X-TARGETDURATION:10\n#EXTINF:10,\n{TRAP}\n#EXT-X-ENDLIST\n".encode(),
        "10 noise.mp4": real[:32] + noise,
        "11 a giant behind a small one.mp4": write(second_giant(boxes)),
        "12 asks to be stretched.mp4": write(change(boxes, b"tkhd", stretched)),
        "13 no length.mp4": write(no_length(boxes)),
    }
    OUT.mkdir(parents=True, exist_ok=True)
    for name, data in films.items():
        (OUT / name).write_bytes(data)
    print(f"{len(films)} bad videos in {OUT.relative_to(ROOT)}")


caught = []


class Trap(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        caught.append(self.path)
        print(f"CAUGHT: something asked for {self.path}   ({self.headers.get('User-Agent', 'no name given')})", flush=True)
        self.send_response(404)
        self.end_headers()
    do_HEAD = do_GET

    def log_message(self, *_):
        pass


def said(*command):
    return subprocess.run(command, capture_output=True, text=True).stdout


def running():
    return said("pgrep", "-x", "Tilde").split()


def crashes():
    try:
        return {p.name for p in CRASHES.iterdir() if p.name.lower().startswith("tilde")}
    except OSError:
        return set()


def on_the_wall():
    """The sizes of the videos whose stills macOS has up. The app names its stills after the video's date and size."""
    return set(re.findall(r"tilde-still-yours-\d+-(\d+)\.jpg", said(str(APP / "Contents" / "MacOS" / "Tilde"), "--desktops")))


def attack(then, save):
    lines = []

    def tell(line):
        lines.append(line)
        print(line, flush=True)
    if sys.platform != "darwin" or not APP.exists():
        sys.exit(f"This part needs a Mac with {APP}")
    version = said("plutil", "-extract", "CFBundleShortVersionString", "raw", str(APP / "Contents" / "Info.plist")).strip()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Trap)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    if not running():
        subprocess.run(["open", str(APP)])
        time.sleep(5)
    before, bad = crashes(), 0
    tell(f"tilde {version}, on macOS {said('sw_vers', '-productVersion').strip()}. The menu should pop open by itself with an orange message each time one is refused.\n")
    for film in sorted(OUT.iterdir()):
        was, calls = running(), len(caught)
        subprocess.run(["open", "-a", str(APP), str(film)])
        time.sleep(6.5)
        now, up = running(), str(film.stat().st_size) in on_the_wall()
        wrong = []
        if not was or was[0] not in now:
            wrong.append("TILDE WENT DOWN")
        if len(caught) > calls:
            wrong.append("SOMETHING CALLED OUT")
        if up and film.name[:2] in {"03", "11", "12", "13"}:
            wrong.append("IT SHOULDN'T HAVE GONE UP")
        bad += bool(wrong)
        tell(f"  {'FAIL' if wrong else 'PASS'}  {film.name:<44} {'its picture went up' if up else 'nothing went up'}{'.  ' + ', '.join(wrong) if wrong else ''}")
        if not now:
            subprocess.run(["open", str(APP)])
            time.sleep(5)
    new = crashes() - before
    bad += bool(new)
    tell(f"  {'FAIL' if new else 'PASS'}  {len(new)} new crash report{'' if len(new) == 1 else 's'}")
    if then:
        subprocess.run(["open", "-a", str(APP), str(then)])
        print("\nPutting yours back up.")
    tell(f"\n{'All good' if not bad else str(bad) + ' went wrong'}: {len(caught)} calls to the outside.")
    if save:
        save.write_text("\n".join(["$ python3 tests/make_videos.py --try", ""] + lines) + "\n")
    return 1 if bad else 0


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--try", dest="attack", action="store_true")
    p.add_argument("--then", type=Path)
    p.add_argument("--save", type=Path)
    p.add_argument("--listen", action="store_true")
    a = p.parse_args()
    if a.then and not a.then.exists():
        sys.exit(f"Can't find {a.then}")
    make()
    if a.attack:
        sys.exit(attack(a.then, a.save))
    if a.listen:
        print(f"Listening on 127.0.0.1:{PORT}. Drop the videos on the ~ one by one. Quiet here means nothing got out. Ctrl-C to stop.")
        try:
            http.server.HTTPServer(("127.0.0.1", PORT), Trap).serve_forever()
        except KeyboardInterrupt:
            print("\nStopped.")
