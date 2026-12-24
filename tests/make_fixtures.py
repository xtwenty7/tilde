#!/usr/bin/env python3
"""
Makes three hostile pictures to drop on "Snap your own" by hand. Nothing in them can do any harm.

    python3 tests/make_fixtures.py        writes them to tests/fixtures, which git ignores

What should happen with each:

    spoofed_html.png                      refused: it's a web page wearing a picture's name
    huge_dimensions.png                   refused before it's opened: under 100 bytes, claims to be 50,000 by 50,000
    <img src=x onerror=alert(1)>.png      accepted: it's a real picture. Its name appears with the symbols stripped out, and no alert pops up

The automatic versions of these checks are in test/guard.test.mjs and test/browser.mjs.
"""
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent / "fixtures"


def chunk(kind: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


def png(width: int, height: int, rows: bytes) -> bytes:
    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)     # 8 bits a channel, red green blue
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")


def rings(size: int) -> bytes:
    """A soft ring pattern, so there's something to see. Each row starts with a zero: no filter."""
    out = bytearray()
    for y in range(size):
        out.append(0)
        for x in range(size):
            v = ((x - size // 2) ** 2 + (y - size // 2) ** 2) // 90 % 256
            out += bytes((v, v, v))
    return bytes(out)


OUT.mkdir(exist_ok=True)
for name, data in {
    "spoofed_html.png": b"<!DOCTYPE html><html><script>alert('xss')</script></html>",
    "huge_dimensions.png": png(50000, 50000, b"\0"),
    "<img src=x onerror=alert(1)>.png": png(512, 512, rings(512)),
}.items():
    (OUT / name).write_bytes(data)
    print(f"{len(data):>7,} bytes  {name}")
print(f"\nIn {OUT}")
