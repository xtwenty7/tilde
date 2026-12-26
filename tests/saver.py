#!/usr/bin/env python3
"""
Starts your screen saver, and watches whether tilde stays out of its way.

    python3 tests/saver.py            the screen saver
    python3 tests/saver.py lid        no screen saver: you lock, close the lid, and open it again

In tilde 1.5.4 and before, the lock screen's wallpaper was drawn on top of the screen saver, because macOS counts
a Mac with its screen saver on as locked. This notes which programs have windows up, once a second. It reads whose
windows they are and never what's in them. You do the looking.
"""
import ctypes
import subprocess
import sys
import time

from crash import APP, clock, notes, opened
from shake_screen import apple, call, lock_check, ptr, u32


def window_check(cg, cf):
    """Gives back a function that says whose windows are up above the ordinary ones, as {"name (layer)"}."""
    ask = call(cg, "CGWindowListCopyWindowInfo", ptr, u32, u32)
    who, layer = ptr.in_dll(cg, "kCGWindowOwnerName"), ptr.in_dll(cg, "kCGWindowLayer")
    count, at = call(cf, "CFArrayGetCount", ctypes.c_long, ptr), call(cf, "CFArrayGetValueAtIndex", ptr, ptr, ctypes.c_long)
    look, let_go = call(cf, "CFDictionaryGetValue", ptr, ptr, ptr), call(cf, "CFRelease", None, ptr)
    words = call(cf, "CFStringGetCString", ctypes.c_bool, ptr, ctypes.c_char_p, ctypes.c_long, u32)
    number = call(cf, "CFNumberGetValue", ctypes.c_bool, ptr, ctypes.c_long, ptr)

    def up():
        every = ask(1, 0)                             # 1: only what's on the screen
        if not every:
            return set()
        found = set()
        for n in range(count(every)):
            facts = at(every, n); name, level = look(facts, who), look(facts, layer)
            room, value = ctypes.create_string_buffer(200), ctypes.c_int(0)
            if name and level and words(name, room, 200, 0x08000100) and number(level, 9, ctypes.byref(value)) and value.value > 25:
                found.add(f"{room.value.decode(errors='replace')} ({value.value})")
        let_go(every); return found
    return up


def main(lid=False):
    if sys.platform != "darwin":
        sys.exit("This one needs a Mac.")
    cg, cf = apple(); locked, up = lock_check(cg, cf), window_check(cg, cf)
    if not opened():
        sys.exit("tilde isn't in Applications, or won't open.")
    before = notes()
    print("First, in the ~ menu: have a wallpaper up, and \"alive on the lock screen\" switched on.\n\n"
          + ("Then, in your own time:\n"
             "  1. lock: ctrl + cmd + Q. Wait 5 seconds\n"
             "  2. close the lid, count to 60, and open it\n"
             "  3. watch the clock and the password box for 5 seconds. Nothing should lie over them\n"
             "  4. unlock" if lid else
          "The screen saver starts in 5 seconds. Then:\n"
          "  1. hands off for 20 seconds. You should see the screen saver and nothing of tilde's\n"
          "  2. move the mouse. On the lock screen, your wallpaper should start moving within a few seconds\n"
          "  3. unlock"), flush=True)
    print()
    if not lid:
        time.sleep(5)
        print(f"{clock()}  screen saver on", flush=True)
        subprocess.run(["open", "-a", "ScreenSaverEngine"], check=True)
    was, saw_lock, last = None, False, None
    beat = time.time()
    for _ in range(600):                              # five minutes awake at most
        time.sleep(.5)
        now, names = locked(), sorted(up())
        if time.time() - beat > 5:
            print(f"{clock()}  the Mac was asleep for {time.time() - beat:.0f} seconds", flush=True)
        beat = time.time()
        if now != was and (was is not None or now):
            print(f"{clock()}  {'locked' if now else 'unlocked'}", flush=True)
        if names != last:
            print(f"{clock()}  windows on top: {', '.join(names) or 'none'}", flush=True)
        saw_lock, was, last = saw_lock or now, now, names
        if saw_lock and not now:
            break
    if not saw_lock:
        print("\nYour Mac never locked, so this wasn't a fair test." if lid else "\nYour Mac never locked, so this wasn't a fair test. In System Settings, Lock Screen, set \"require password\" to \"immediately\", and have another go.")
    time.sleep(2)
    print("\nWhat tilde wrote down:")
    for line in [n for n in notes() if n not in before] or ["nothing at all"]:
        print("  " + line)
    print("\nIt passes if " + ("nothing ever lay over the clock or the password box." if lid else "you never saw your wallpaper on top of the screen saver."))


if __name__ == "__main__":
    main(sys.argv[1:] == ["lid"])
