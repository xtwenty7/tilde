#!/usr/bin/env python3
"""
Tells every program on your Mac that the screen is locked, when it isn't, and watches whether tilde falls for it.

    python3 tests/fake_lock.py

Any program can send that message, so tilde shouldn't act on it alone. In 1.6 and before it did: it made its windows, saw a moment later
that nothing was locked, and took them down. You couldn't see them. From 1.6.1 it makes nothing. Your Mac isn't locked by this,
but other programs that listen for the same words may be, such as a password manager. Unlock it as you always do.
"""
import re
import subprocess
import sys
import time

from crash import alive, clock, notes, opened
from shake_screen import apple, lock_check

SAY = ('ObjC.import("Foundation"); '
       '$.NSDistributedNotificationCenter.defaultCenter.postNotificationNameObjectUserInfoDeliverImmediately("com.apple.screenIsLocked", $(), $(), true)')


def main():
    if sys.platform != "darwin":
        sys.exit("This one needs a Mac.")
    locked = lock_check(*apple())
    if not (alive() or opened()):                     # opening it twice opens its menu, and that's in the way
        sys.exit("tilde isn't in Applications, or won't open.")
    print("First, in the ~ menu: have a wallpaper up, and \"alive on the lock screen\" switched on.\n", flush=True)
    time.sleep(2)
    if locked():
        sys.exit("Your Mac is locked. Unlock it first.")
    before = notes()
    print(f"{clock()}  said: the screen is locked. It isn't", flush=True)
    subprocess.run(["osascript", "-l", "JavaScript", "-e", SAY], check=True, capture_output=True)
    time.sleep(5)
    new = [line for line in notes() if line not in before]
    print("\nWhat tilde wrote down:")
    for line in new or ["nothing"]:
        print(f"  {line}")
    if any(re.search(r"\bcut for\b", line) for line in new):
        print("\nFAIL. It made its windows because somebody said so.")
    elif any("told it was locked" in line for line in new):
        print("\nPASS. It asked macOS, and did nothing.")
    else:
        print("\nIt never got the message, so nothing was tested. Is \"alive on the lock screen\" on?")


if __name__ == "__main__":
    main()
