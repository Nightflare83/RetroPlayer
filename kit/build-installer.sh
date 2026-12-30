#!/bin/bash
# Builds "Install Retro Player.app" (and a zip of it) on a Mac: an AppleScript app that carries the kit.
#   kit/build-installer.sh   ->  build/Install Retro Player.app, build/Install Retro Player.zip
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAME="Install Retro Player"
OUT="$ROOT/build/$NAME.app"
[[ "$(uname)" == "Darwin" ]] || { echo "error: build the installer on a Mac" >&2; exit 1; }
rm -rf "$ROOT/build" && mkdir -p "$ROOT/build"
osacompile -o "$OUT" "$ROOT/kit/installer/$NAME.applescript"
P="$OUT/Contents/Resources/retroplayer"
mkdir -p "$P/dist" "$P/spicetify"
cp -R "$ROOT/kit" "$P/kit"; rm -rf "$P/kit/installer"
cp "$ROOT/dist/retroplayer.js" "$ROOT/dist/retroplayer-v2.js" "$P/dist/"
cp -R "$ROOT/dist/3d" "$P/dist/3d"
for f in THIRD_PARTY.txt LICENSE; do [[ -f "$ROOT/$f" ]] && cp "$ROOT/$f" "$P/"; done
cp -R "$ROOT/spicetify/customapp" "$P/spicetify/customapp"
cp -R "$ROOT/app" "$P/app"; mkdir -p "$P/kit/installer"; cp "$ROOT/kit/installer/icon.png" "$P/kit/installer/"
# the cassette icon, in every size macOS asks for
ICONSET="$ROOT/build/icon.iconset"; mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
	sips -z $s $s "$ROOT/kit/installer/icon.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
	d=$((s*2)); sips -z $d $d "$ROOT/kit/installer/icon.png" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$OUT/Contents/Resources/applet.icns"
rm -rf "$ICONSET"
codesign --force --deep -s - "$OUT"
(cd "$ROOT/build" && ditto -c -k --keepParent "$NAME.app" "$NAME.zip")
echo "built: $OUT  (Retro Player $(cat "$ROOT/kit/VERSION"))"
