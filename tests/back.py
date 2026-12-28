#!/usr/bin/env python3
"""
Did your wallpaper come back by itself, after your Mac was asleep, off or restarted?

    python3 tests/back.py             run it once you're back in, before you touch the ~ menu
    python3 tests/back.py break       doesn't wait for a long sleep: stops macOS's video decoders while your wallpaper is up,
                                      which is what a long sleep can do, and watches whether tilde notices

"break" can also stop a video that's playing in another app for a moment, so close those first. Nothing else is touched.
tilde says for itself whether it's moving. Your own eyes are the second opinion, so look at the wall as well.
"""
import re
import subprocess
import sys
import time

from crash import APP, alive, clock, opened


def said(*what):
    return subprocess.run(what, capture_output=True, text=True).stdout


def wall():
    """What tilde wrote down about the wall, newest last."""
    parts = said(f"{APP}/Contents/MacOS/Tilde", "--desktops").split("the wall:")
    if len(parts) < 2:
        sys.exit("This tilde doesn't keep notes about the wall. It needs 1.7 or later.")
    return re.findall(r"^\s+(\d\d:\d\d:\d\d  .+)$", parts[1], re.M)


def started():
    """When the Mac was switched on, and when tilde was opened."""
    boot = re.search(r"sec = (\d+)", said("sysctl", "-n", "kern.boottime"))
    pid = said("pgrep", "-x", "Tilde").split()
    since = said("ps", "-o", "lstart=", "-p", pid[0]).strip() if pid else ""
    at = time.mktime(time.strptime(" ".join(since.split()), "%a %b %d %H:%M:%S %Y")) if since else None
    return int(boot.group(1)) if boot else None, at


def naps():
    """The last times the Mac slept and woke. A dark wake is macOS doing chores with the screen off."""
    lines = [line.split(None, 3) for line in said("pmset", "-g", "log").splitlines() if re.match(r"\S+ \S+ [+-]\d{4} (Sleep|Wake|DarkWake)\s", line)]
    return [f"{line[1]}  {line[3].split()[0].replace('DarkWake', 'dark wake').lower()}" for line in lines]


def verdict(lines):
    """What the notes say about the last time you came back. It's the first look after the sleep that counts, not the ones after you've had a hand in it."""
    looks = [n for n, line in enumerate(lines) if re.search(r"(you're back|put up what you had): ", line)]
    if not looks:
        return "It hasn't said how it came back yet. Lock and unlock, or restart, then run this again."
    from_ = max((n for n, line in enumerate(lines) if "awake after" in line or "put up what you had" in line), default=looks[-1])
    first = next((n for n in looks if n >= from_), None)
    if first is None:
        return "It woke, but it hasn't said how you found it. Lock and unlock, then run this again."
    nap = re.search(r"awake after (\d+) min", lines[from_])
    slept = f" after {nap.group(1)} minutes asleep" if nap else ""
    later = next((lines[n].split()[0] for n in looks if n > first and lines[n].endswith("moving")), None)
    if lines[first].endswith(": moving"):
        return f"PASS{slept}, by its own word. Is it moving on your screen too?"
    if "stopped" in lines[first]:
        return f"It had stopped when you got back{slept}. If \"moving again\" comes after that, tilde fixed it. If it doesn't, that's a FAIL."
    if lines[first].endswith("holding still"):
        return f"Not a fair test: you had it on pause when you came back{slept}, so it wasn't meant to move." + (f" It did move once you let it go ({later})." if later else "") + "\nTo test it, leave it playing when you shut the lid."
    return f"Not a fair test: it wasn't meant to be moving when you came back{slept}. Close or move what's in front of it, and look again."


def look():
    boot, at = started()
    if boot:
        print(f"your Mac was switched on   {time.strftime('%H:%M:%S', time.localtime(boot))}, {(time.time() - boot) / 3600:.1f} hours ago")
    if not at:
        print("tilde                      isn't running")
        print("\nIt didn't come back. That's right if \"there when i log in\" is off, and a FAIL if it was on.")
        return
    print(f"tilde was opened           {time.strftime('%H:%M:%S', time.localtime(at))}" + (f", {at - boot:.0f} seconds after that" if boot and at - boot < 3600 else ""))
    print("\nWhen your Mac slept and woke, newest last:")
    for line in naps()[-10:] or ["no sleep on record"]:
        print(f"  {line}")
    lines = wall()
    print("\nWhat it wrote down, newest last:")
    for line in lines[-16:] or ["nothing yet"]:
        print(f"  {line}")
    print("\n" + verdict(lines))


def broken():
    if not (alive() or opened()):
        sys.exit("tilde isn't in Applications, or won't open.")
    before = wall()
    print("Show your desktop, so nothing covers the wallpaper. Starting in 5 seconds.", flush=True)
    time.sleep(5)
    hit = [name for name in ("VTDecoderXPCService", "mediaplaybackd") if subprocess.run(["pkill", "-x", name], capture_output=True).returncode == 0]
    print(f"{clock()}  stopped: {', '.join(hit) or 'nothing, macOS had no decoder of yours running'}", flush=True)
    time.sleep(50)                                    # tilde looks twice a minute
    new = [line for line in wall() if line not in before]
    print("\nWhat tilde wrote down:")
    for line in new or ["nothing"]:
        print(f"  {line}")
    if not hit:
        print("\nNothing was tested.")
    elif any("moving again" in line for line in new):
        print("\nPASS. It noticed, and it's moving again. Is it, on your screen?")
    elif any("new player" in line for line in new):
        print("\nIt noticed, but hasn't said it's moving again. Give it a minute, then run: python3 tests/back.py")
    else:
        print("\nIt noticed nothing. If your wallpaper is moving, macOS mended it alone and tilde had nothing to do. If it's standing still, that's a FAIL.")


if __name__ == "__main__":
    if sys.platform != "darwin":
        sys.exit("This one needs a Mac.")
    broken() if sys.argv[1:] == ["break"] else look()
