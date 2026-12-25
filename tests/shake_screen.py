#!/usr/bin/env python3
"""
Changes the size of your screen while your Mac is locked, then puts it back.

    python3 tests/shake_screen.py

In tilde 1.5, a screen that changed while the Mac was locked could leave the wallpaper lying over the
clock or the password box. This makes that happen without a second monitor. Lock when it tells you to,
and watch. macOS puts the screen back by itself when this ends, even if it's stopped halfway.
"""
import ctypes
import sys
import time

WAIT, HOLD = 15, 12                                   # seconds to lock in, and seconds at the other size


def pick(now, modes):
    """The smallest size of the same shape that macOS would offer you. (width, height, handle) in, one of them out, or None."""
    w, h = now
    fits = [m for m in modes if m[0] >= 1000 and m[0] <= .85 * w and abs(m[0] / m[1] - w / h) < .05 * w / h]
    return min(fits, key=lambda m: m[0]) if fits else None


def main():
    if sys.platform != "darwin":
        sys.exit("This one needs a Mac.")
    where = "/System/Library/Frameworks/{0}.framework/{0}"
    cg, cf = ctypes.CDLL(where.format("CoreGraphics")), ctypes.CDLL(where.format("CoreFoundation"))
    ptr, u32, size = ctypes.c_void_p, ctypes.c_uint32, ctypes.c_size_t

    def call(lib, name, gives, *takes):
        f = getattr(lib, name); f.restype, f.argtypes = gives, list(takes); return f

    screen = call(cg, "CGMainDisplayID", u32)()
    mode_now = call(cg, "CGDisplayCopyDisplayMode", ptr, u32)(screen)
    wide, tall = call(cg, "CGDisplayModeGetWidth", size, ptr), call(cg, "CGDisplayModeGetHeight", size, ptr)
    usable = call(cg, "CGDisplayModeIsUsableForDesktopGUI", ctypes.c_bool, ptr)
    change = call(cg, "CGDisplaySetDisplayMode", ctypes.c_int32, u32, ptr, ptr)
    session = call(cg, "CGSessionCopyCurrentDictionary", ptr)
    word = call(cf, "CFStringCreateWithCString", ptr, ptr, ctypes.c_char_p, u32)(None, b"CGSSessionScreenIsLocked", 0x08000100)
    look, true, let_go = call(cf, "CFDictionaryGetValue", ptr, ptr, ptr), call(cf, "CFBooleanGetValue", ctypes.c_bool, ptr), call(cf, "CFRelease", None, ptr)

    def locked():
        facts = session()
        if not facts:
            return False
        found = look(facts, word); answer = bool(found and true(found)); let_go(facts); return answer

    every = call(cg, "CGDisplayCopyAllDisplayModes", ptr, u32, ptr)(screen, None)
    count, at = call(cf, "CFArrayGetCount", ctypes.c_long, ptr)(every), call(cf, "CFArrayGetValueAtIndex", ptr, ptr, ctypes.c_long)
    modes = [(wide(m), tall(m), m) for m in (at(every, n) for n in range(count)) if usable(m)]
    now = (wide(mode_now), tall(mode_now)); other = pick(now, modes)
    if not other:
        sys.exit(f"Your screen is {now[0]} by {now[1]}, and macOS offers no smaller size of that shape. Pick \"default\" or \"more space\" in the Displays settings and try again.")

    clock = lambda: time.strftime("%H:%M:%S")
    print(f"Lock your Mac now: ctrl + cmd + Q. Then keep your eyes on the clock and the password box.\nIn {WAIT} seconds the screen goes from {now[0]} by {now[1]} to {other[0]} by {other[1]}, and {HOLD} seconds later it goes back.\nUnlock after that.", flush=True)
    time.sleep(WAIT)
    if not locked():
        sys.exit("You weren't locked, so nothing was changed and nothing was tested. Have another go.")
    try:
        said = change(screen, other[2], None)
        print(f"{clock()}  changed to {other[0]} by {other[1]}" if said == 0 else f"{clock()}  macOS wouldn't change it ({said}). Nothing was tested", flush=True)
        time.sleep(HOLD if said == 0 else 0); still_locked = locked()
    finally:
        change(screen, mode_now, None)
    print(f"{clock()}  back to {now[0]} by {now[1]}", flush=True)
    time.sleep(6)                                     # let tilde cut it again before you sign in
    if said == 0:
        print("Locked the whole time: a fair test." if still_locked else "You unlocked before it went back, so only the first change counts.")
    print("What tilde did:   /Applications/tilde.app/Contents/MacOS/Tilde --desktops")
    sys.exit(0 if said == 0 else 1)


if __name__ == "__main__":
    main()
