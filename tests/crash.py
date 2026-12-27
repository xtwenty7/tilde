#!/usr/bin/env python3
"""
Crashes tilde on purpose, at the worst possible moment, then opens it again to see if it learned.

    python3 tests/crash.py video            while it's putting up a video of yours
    python3 tests/crash.py video my.mp4     the same, with this one
    python3 tests/crash.py lock             just after you lock your Mac
    python3 tests/crash.py often            again and again, each time a while after it started. Takes about a minute

An app that opens the thing that killed it, every time you sign in, is one you can't get rid of. tilde should notice, and not do that.
macOS may say that tilde quit unexpectedly. It's right: close the message. Your own files are left alone. "video" does replace the
copy tilde keeps of a video you hung yourself, and then tilde should throw that copy away.
"""
import re
import subprocess
import sys
import time
from pathlib import Path

APP = "/Applications/tilde.app"


def clock():
    return time.strftime("%H:%M:%S")


def alive():
    return subprocess.run(["pgrep", "-x", "Tilde"], capture_output=True).returncode == 0


def opened(*what):
    subprocess.run(["open", "-a", APP, *what], check=True)
    for _ in range(40):
        if alive():
            return True
        time.sleep(.25)
    return False


def crash():
    """The same signal macOS sends an app that touches memory it shouldn't."""
    at = clock(); subprocess.run(["pkill", "-SEGV", "-x", "Tilde"])
    for _ in range(40):
        if not alive():
            print(f"{at}  crashed it", flush=True)
            return
        time.sleep(.25)
    sys.exit("It wouldn't fall over, so nothing was tested.")


def notes():
    """What tilde wrote down about the lock screen, newest last."""
    said = subprocess.run([f"{APP}/Contents/MacOS/Tilde", "--desktops"], capture_output=True, text=True).stdout
    return re.findall(r"^\s+(\d\d:\d\d:\d\d  .+)$", said, re.M)


def again():
    time.sleep(3)
    if not opened():
        sys.exit("It didn't open again. That's a fail: write down what you see.")
    time.sleep(3)
    print(f"{clock()}  opened it again" if alive() else f"{clock()}  it opened, and fell over again. That's a fail", flush=True)


def video(file):
    if file is None:
        found = sorted((p for p in (Path.home() / "Downloads").glob("*.mp4") if not p.name.startswith(".")), key=lambda p: p.stat().st_mtime)
        if not found:
            sys.exit("There's no .mp4 in Downloads. Give me one:   python3 tests/crash.py video my.mp4")
        file = found[-1]
    if not Path(file).is_file():
        sys.exit(f"I can't find {file}")
    if not opened():
        sys.exit("tilde isn't in Applications, or won't open.")
    time.sleep(2)
    print(f"{clock()}  hanging {Path(file).name}", flush=True)
    opened(str(file)); time.sleep(2.5)                # long enough to be going up, too short to have settled in
    crash(); again()
    print("\nNow look. It passes if all three are true:\n"
          "  1. nothing is moving on your desktop. A still picture may be left behind\n"
          "  2. the menu opened by itself, and says \"that one made tilde fall over. try another\"\n"
          "  3. next to \"hang your own\" there's a +, and not a picture of the video")


def lock():
    from shake_screen import apple, lock_check
    locked = lock_check(*apple())
    if not opened():
        sys.exit("tilde isn't in Applications, or won't open.")
    before = notes()
    print("First, in the ~ menu: have a wallpaper up, and \"alive on the lock screen\" switched on.\nThen lock your Mac when you're ready: ctrl + cmd + Q. There's no rush, this waits for you.\nA moment after that, tilde crashes and the wallpaper should stop or vanish. Then unlock as usual.", flush=True)
    for _ in range(720):
        if locked():
            break
        time.sleep(.25)
    else:
        sys.exit("I waited three minutes and never saw your Mac lock, so nothing was tested.")
    print(f"{clock()}  you locked", flush=True)
    for _ in range(5):                                # tilde forgets that it's being careful after four seconds, so don't dawdle
        if any("cut for" in n for n in notes() if n not in before):
            break
        time.sleep(.2)
    else:
        sys.exit("tilde put nothing on the lock screen, so there was nothing to crash and nothing was tested.\nHang a wallpaper, check that \"alive on the lock screen\" is on, and have another go.")
    print(f"{clock()}  tilde's wallpaper is on the lock screen", flush=True)
    time.sleep(1); crash()
    print(f"{clock()}  " + ("still locked, as it should be" if locked() else "it isn't locked any more. If you didn't unlock it, that's a serious fail"), flush=True)
    while locked():
        time.sleep(.5)
    print(f"{clock()}  you unlocked", flush=True)
    again()
    print("\nNow look. It passes if both are true:\n"
          "  1. you could sign in as usual\n"
          "  2. in the ~ menu, \"alive on the lock screen\" has switched itself off. Switch it back on when you've seen it")


def often():
    """The other two crash it while it's putting something up. This one waits until that's done, so tilde can't tell what did it."""
    from back import wall
    if not opened():
        sys.exit("tilde isn't in Applications, or won't open.")
    if not wall():
        sys.exit("tilde hasn't written anything down yet. Hang a wallpaper first.")
    before = wall()
    print("Have a wallpaper up. This crashes tilde until it learns, five times at most. Close any message from macOS.", flush=True)
    for _ in range(5):
        time.sleep(9)                                 # up, settled in, and no longer being careful
        crash(); again()
        said = [line for line in wall() if line not in before and "in a row" in line]
        if said:
            print(f"\ntilde wrote down:  {said[-1]}\n\nNow look. It passes if both are true:\n"
                  "  1. nothing is moving on your desktop. A still picture may be left behind\n"
                  "  2. the menu opened by itself, and says \"tilde kept falling over. pick one again\"\n"
                  "Then pick a wallpaper. If you had \"alive on the lock screen\" on, that's off now too. A video of your own should still be there, next to \"hang your own\"")
            return
    print("\nFAIL. Five crashes in a row, and it still puts the same thing up every time.")


if __name__ == "__main__":
    if sys.platform != "darwin":
        sys.exit("This one needs a Mac.")
    what = sys.argv[1] if len(sys.argv) > 1 else ""
    if what == "video":
        video(sys.argv[2] if len(sys.argv) > 2 else None)
    elif what == "lock":
        lock()
    elif what == "often":
        often()
    else:
        sys.exit(__doc__)
