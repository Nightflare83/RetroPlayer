#!/bin/bash
# Builds "Retro Player.app" on a Mac. Needs Apple's command line tools (xcode-select --install).
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"
VERSION="3.0-prototype"
BUILD="$(date +%Y%m%d%H%M)"
OUT="build/Retro Player.app"
rm -rf build && mkdir -p "$OUT/Contents/MacOS" "$OUT/Contents/Resources/web"

[ -f "$ROOT/player/dist/retroplayer.js" ] || python3 "$ROOT/player/build.py"
cp "$ROOT/player/dist/retroplayer.js" web/app-glue.js web/index.html "$OUT/Contents/Resources/web/"
cp "$ROOT/bridge/retrobridge.template.js" "$OUT/Contents/Resources/"
sed -e "s/__VERSION__/$VERSION/" -e "s/__BUILD__/$BUILD/" Info.plist > "$OUT/Contents/Info.plist"

# the icon: one 1024 px picture, made into every size macOS asks for
ICONSET="build/AppIcon.iconset"; mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
  sips -z $s $s icon.png --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  d=$((s*2)); sips -z $d $d icon.png --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$OUT/Contents/Resources/AppIcon.icns"

swiftc -O -swift-version 5 -target arm64-apple-macos13 -o "build/RetroPlayer-arm64" RetroPlayer.swift -framework Cocoa -framework WebKit -framework Network
swiftc -O -swift-version 5 -target x86_64-apple-macos13 -o "build/RetroPlayer-x86_64" RetroPlayer.swift -framework Cocoa -framework WebKit -framework Network
lipo -create -output "$OUT/Contents/MacOS/RetroPlayer" build/RetroPlayer-arm64 build/RetroPlayer-x86_64

codesign --force --deep --sign - "$OUT"
codesign --verify --verbose "$OUT"
(cd build && ditto -c -k --keepParent "Retro Player.app" "Retro Player.zip")
echo "version $VERSION build $BUILD from $(git -C "$ROOT" rev-parse --short HEAD 2>/dev/null || echo local)" > build/build-info.txt
echo "Built: $OUT"
