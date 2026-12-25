#!/bin/bash
# Builds tilde.app and tilde.dmg on this Mac, then tests them.      bash build.sh
# The same, then puts it in Applications and opens it:              bash build.sh install
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build
exec > >(tee build/log.txt) 2>&1
stopped() {      # on GitHub, say why where anyone can read it. The full log there is only for people who are signed in
  echo; echo "RESULT: stopped at line $1"; sleep 0.3
  if [ -n "${GITHUB_ACTIONS:-}" ]; then echo "::error title=build.sh stopped at line $1::$(tail -6 build/log.txt | tr '\n' ' ' | cut -c1-400)"; sleep 0.3; fi
}
trap 'stopped $LINENO' ERR

xcrun --find swiftc >/dev/null 2>&1 || { echo "Apple's command line tools are missing. Run this, then try again:   xcode-select --install"; echo "RESULT: no compiler"; exit 1; }
echo "macOS $(sw_vers -productVersion), $(uname -m)"; xcrun swiftc --version 2>&1 | head -1

APP=build/tilde.app; BIN="$APP/Contents/MacOS/Tilde"; SDK="$(xcrun --sdk macosx --show-sdk-path)"
rm -rf "$APP" build/disk build/look build/tilde.dmg build/arm64 build/x86_64
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" build/disk build/look

for CHIP in arm64 x86_64; do
  echo "Compiling for $CHIP"
  xcrun swiftc -O -swift-version 5 -parse-as-library -module-name TildeApp -sdk "$SDK" -target "$CHIP-apple-macos13.0" Tilde.swift Still.swift Lock.swift Menu.swift -o "build/$CHIP"
done
lipo -create build/arm64 build/x86_64 -output "$BIN"
rm -f build/arm64 build/x86_64

cp Info.plist "$APP/Contents/Info.plist"; cp -R AppIcon.icns shelf fonts "$APP/Contents/Resources/"
chmod -R a+rX "$APP"
plutil -lint "$APP/Contents/Info.plist" Tilde.entitlements
xattr -cr "$APP"
codesign --force --options runtime --entitlements Tilde.entitlements --sign "${SIGN_AS:--}" "$APP"
codesign --verify --strict --verbose=2 "$APP"
echo "Allowed to:"; codesign -d --entitlements - --xml "$APP" 2>/dev/null | plutil -convert json -o - - || true; echo

echo "Testing the app itself"
"$BIN" --check
"$BIN" --draw 2>/dev/null | while read -r WORD NAME DATA; do if [ "$WORD" = PICTURE ]; then echo "$DATA" | base64 -D > "build/look/$NAME.png"; echo "drew  the menu: $NAME"; fi; done || echo "The menu's pictures didn't come out. The app itself is fine."

cp -R "$APP" build/disk/; ln -s /Applications build/disk/Applications
# GitHub's Macs sometimes say "resource busy" here. It passes if you give it a moment
for TRY in 1 2 3 4 5; do
  if hdiutil create -volname tilde -srcfolder build/disk -ov -format UDZO build/tilde.dmg >/dev/null; then break; fi
  if [ "$TRY" = 5 ]; then echo "macOS wouldn't make the disk image, five times over"; false; fi
  echo "The disk image didn't work. Trying again"; sleep $((TRY * 4))
done
rm -rf build/disk
echo "tilde.dmg  $(du -h build/tilde.dmg | cut -f1 | tr -d ' ')  sha256 $(shasum -a 256 build/tilde.dmg | cut -d' ' -f1)"

if [ "${1:-}" = install ]; then
  pkill -x Tilde 2>/dev/null && sleep 1 || true
  rm -rf /Applications/tilde.app
  mv "$APP" /Applications/                      # moved, not copied: a second tilde lying around is confusing to get rid of
  open /Applications/tilde.app
  echo "Installed and opened. Look for the ~ at the top of your screen."
  sleep 6; echo "What macOS has on each desktop now:"; /Applications/tilde.app/Contents/MacOS/Tilde --desktops || true
fi
echo; echo "RESULT: built"
sleep 0.3
