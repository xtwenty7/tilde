#!/usr/bin/env python3
"""
Changes the size of your screen while your Mac is locked, then puts it back.

    python3 tests/shake_screen.py

In tilde 1.5, a screen that changed while the Mac was locked could leave the wallpaper lying over the
clock or the password box. This makes that happen without a second monitor. Lock whenever you're ready,
and watch. macOS puts the screen back by itself when this ends, even if it's stopped halfway.
"""
import ctypes
import sys
import time

PATIENCE, SETTLE, HOLD = 180, 6, 8                    # seconds to wait for you to lock, for the wallpaper to start, and at the other size


def pick(now, modes):
    """The best size to jump to, from (width, height, sharpness, handle) in points, or None. A smaller screen of the same shape
    is the hardest test, because everything moves the furthest. If there isn't one, a bigger one, and then anything different."""
    w, h = now
    other = [m for m in modes if m[0] >= 900 and m[1] >= 560 and abs(m[0] - w) > .05 * w]
    same = [m for m in other if abs(m[0] / m[1] - w / h) < .05 * w / h]
    offered = [m for m in same if 1000 <= m[0] < w and m[2] > 1.5 * m[0]]          # sharp, like the ones in the Displays settings
    for some, order in ((offered, lambda m: (m[0], abs(m[0] / m[1] - w / h))), ([m for m in same if m[0] < w], lambda m: (m[0], -m[2])), (same, lambda m: (-m[0], -m[2])), (other, lambda m: (m[0], -m[2]))):
        if some:
            return min(some, key=order)
    return None


ptr, u32, size = ctypes.c_void_p, ctypes.c_uint32, ctypes.c_size_t


def apple():
    where = "/System/Library/Frameworks/{0}.framework/{0}"
    return ctypes.CDLL(where.format("CoreGraphics")), ctypes.CDLL(where.format("CoreFoundation"))


def call(lib, name, gives, *takes):
    f = getattr(lib, name); f.restype, f.argtypes = gives, list(takes); return f


def lock_check(cg, cf):
    """Gives back a function that says whether the Mac is locked right now."""
    session = call(cg, "CGSessionCopyCurrentDictionary", ptr)
    word = call(cf, "CFStringCreateWithCString", ptr, ptr, ctypes.c_char_p, u32)(None, b"CGSSessionScreenIsLocked", 0x08000100)
    look, true, let_go = call(cf, "CFDictionaryGetValue", ptr, ptr, ptr), call(cf, "CFBooleanGetValue", ctypes.c_bool, ptr), call(cf, "CFRelease", None, ptr)

    def locked():
        facts = session()
        if not facts:
            return False
        found = look(facts, word); answer = bool(found and true(found)); let_go(facts); return answer
    return locked


def main():
    if sys.platform != "darwin":
        sys.exit("This one needs a Mac.")
    cg, cf = apple()
    screen = call(cg, "CGMainDisplayID", u32)()
    mode_now = call(cg, "CGDisplayCopyDisplayMode", ptr, u32)(screen)
    wide, tall = call(cg, "CGDisplayModeGetWidth", size, ptr), call(cg, "CGDisplayModeGetHeight", size, ptr)
    dots = call(cg, "CGDisplayModeGetPixelWidth", size, ptr)
    usable = call(cg, "CGDisplayModeIsUsableForDesktopGUI", ctypes.c_bool, ptr)
    change = call(cg, "CGDisplaySetDisplayMode", ctypes.c_int32, u32, ptr, ptr)
    locked = lock_check(cg, cf)

    # macOS leaves the scaled sizes out unless you ask, and on a MacBook those are the ones in the Displays settings
    key, yes = ptr.in_dll(cg, "kCGDisplayShowDuplicateLowResolutionModes"), ptr.in_dll(cf, "kCFBooleanTrue")
    rules = [ctypes.addressof(ctypes.c_char.in_dll(cf, f"kCFTypeDictionary{kind}CallBacks")) for kind in ("Key", "Value")]
    ask = call(cf, "CFDictionaryCreate", ptr, ptr, ctypes.POINTER(ptr), ctypes.POINTER(ptr), ctypes.c_long, ptr, ptr)(None, ctypes.byref(key), ctypes.byref(yes), 1, *rules)
    every = call(cg, "CGDisplayCopyAllDisplayModes", ptr, u32, ptr)(screen, ask)
    count, at = call(cf, "CFArrayGetCount", ctypes.c_long, ptr)(every), call(cf, "CFArrayGetValueAtIndex", ptr, ptr, ctypes.c_long)
    modes = [(wide(m), tall(m), dots(m), m) for m in (at(every, n) for n in range(count)) if usable(m)]
    now = (wide(mode_now), tall(mode_now)); other = pick(now, modes)
    if not other:
        sys.exit(f"Your screen is {now[0]} by {now[1]}, and macOS offers nothing else. It said: {sorted({m[:2] for m in modes}) or 'nothing at all'}")

    clock = lambda: time.strftime("%H:%M:%S")
    print(f"Lock your Mac when you're ready: ctrl + cmd + Q. There's no rush, this waits for you.\nKeep your eyes on the clock and the password box. {SETTLE} seconds after you lock, the screen goes from {now[0]} by {now[1]}\nto {other[0]} by {other[1]}. {HOLD} seconds later it goes back. Give it a few seconds more, then unlock.", flush=True)
    for _ in range(PATIENCE * 4):
        if locked():
            break
        time.sleep(.25)
    else:
        sys.exit(f"I waited {PATIENCE} seconds and never saw your Mac lock, so nothing was changed and nothing was tested.")
    print(f"{clock()}  you locked", flush=True)
    time.sleep(SETTLE)
    if not locked():
        sys.exit(f"{clock()}  you unlocked before it could start, so nothing was tested. Stay locked for about 20 seconds.")
    try:
        said = change(screen, other[3], None)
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
