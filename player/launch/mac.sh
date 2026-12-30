#!/bin/bash
# A stranger's Mac: runs on GitHub's clean Macs (.github/workflows/launch.yml), never on the owner's.
# Installs, updates and removes Retro Player the way a stranger would, with the real Spotify and the real Spicetify,
# and when things go wrong: no Spotify, no Spicetify, no internet, a download cut short. Prints ok / FAIL lines.
set -u
[[ "${CI:-}" == true ]] || { echo "only for a throwaway Mac (CI=true)"; exit 2; }
REPO="$(cd "$(dirname "$0")/../.." && pwd)"; OUT="${OUT:-$PWD/launch-out}"; mkdir -p "$OUT"; n=0; bad=0
t() { local what="$1"; shift; n=$((n+1)); if "$@"; then echo "  ok  $what"; else bad=$((bad+1)); echo "FAIL  $what"; fi; }
note() { echo "      $*"; }
snap() { (cd "$HOME" && find . \( -path ./Library/Caches -o -path ./Library/Logs -o -path ./actions-runner -o -path ./work -o -path ./Library/Metadata -o -path "./Library/Application Support/Spotify" -o -path ./hostedtoolcache -o -path ./.npm -o -path "./Library/Application Support/com.apple*" -o -path ./Library/Trial -o -path ./Library/Biome \) -prune -o -print 2>/dev/null | sort); }
lim() { perl -e 'alarm shift; exec @ARGV or exit 127' "$@"; }      # nothing here may wait for a click for ever: macOS asks before it opens an app from the internet, and nobody is there to answer
shot() { screencapture -x "$OUT/$1.png" 2>/dev/null; }
show() { sips -Z 900 -s format jpeg -s formatOptions 45 "$OUT/$1.png" --out "$OUT/$1.jpg" >/dev/null 2>&1 && base64 -i "$OUT/$1.jpg" | fold -w 200 | sed "s/^/PIC $1 /"; }      # the picture, readable from the log alone
sw_vers; uname -m
export PATH="$HOME/.spicetify:$HOME/.local/bin:$PATH"

echo "== without Spotify"
r="$(lim 400 bash "$REPO/kit/install.sh" 2>&1)"; c=$?; note "$(tail -3 <<<"$r")"
t "stops and names Spotify" bash -c "[[ $c -ne 0 ]] && grep -qi 'spotify is not installed' <<<\"\$0\"" "$r"
t "nothing was installed" test ! -e "$HOME/.config/retroplayer"

echo "== the real Spotify"
brew install --cask spotify >"$OUT/brew.txt" 2>&1 || tail -3 "$OUT/brew.txt"
SV="$(defaults read /Applications/Spotify.app/Contents/Info CFBundleShortVersionString 2>/dev/null)"; note "Spotify $SV"
r="$(lim 400 bash "$REPO/kit/install.sh" 2>&1 </dev/null)"; c=$?; note "$(tail -2 <<<"$r")"
t "Spotify never opened: it stops and says so" bash -c "[[ $c -ne 0 ]] && grep -qi 'never been opened' <<<\"\$0\"" "$r"
xattr -dr com.apple.quarantine /Applications/Spotify.app; (open /Applications/Spotify.app &) ; sleep 25; shot 1-spotify; lim 20 osascript -e 'quit app "Spotify"'; sleep 3
r="$(lim 400 bash "$REPO/kit/install.sh" 2>&1 </dev/null)"; c=$?; note "$(tail -4 <<<"$r")"
t "without Spicetify it stops and names it" bash -c "[[ $c -ne 0 ]] && grep -qi 'spicetify is not installed' <<<\"\$0\"" "$r"

echo "== the real Spicetify"
(source "$REPO/kit/common.sh"; spice_install) >"$OUT/spicetify-install.txt" 2>&1; t "the kit can install Spicetify itself" test -x "$HOME/.spicetify/spicetify"; tail -4 "$OUT/spicetify-install.txt" | cut -c1-200 | sed 's/^/      /'
note "Spicetify $("$HOME/.spicetify/spicetify" -v 2>&1 | head -1)"
snap > "$OUT/before.txt"; cp "$HOME/.zshrc" "$OUT/zshrc.before" 2>/dev/null

echo "== a download cut short, and no internet"
S="$(mktemp -d)"; printf '#!/bin/bash\n/usr/bin/curl "$@" | head -c 200000\n' > "$S/curl"; chmod +x "$S/curl"
r="$(PATH="$S:$PATH" lim 200 bash "$REPO/kit/get.sh" 2>&1 </dev/null)"; c=$?; note "exit $c: $(tail -2 <<<"$r" | cut -c1-200)"
t "a download cut short installs nothing" bash -c "[[ $c -ne 0 && ! -e '$HOME/.config/retroplayer' ]]"
r="$(https_proxy=http://127.0.0.1:9 lim 200 bash "$REPO/kit/get.sh" 2>&1 </dev/null)"; c=$?; note "exit $c: $(tail -2 <<<"$r" | cut -c1-200)"
t "no internet: it stops and installs nothing" bash -c "[[ $c -ne 0 && ! -e '$HOME/.config/retroplayer' ]]"

echo "== install"
s0=$SECONDS; lim 400 bash "$REPO/kit/install.sh" >"$OUT/install.txt" 2>&1 </dev/null; c=$?; note "exit $c after $((SECONDS-s0)) s"; tail -25 "$OUT/install.txt" | cut -c1-220 | sed 's/^/      /'
t "the install finishes" test $c -eq 0
sleep 20; shot 2-installed; show 2-installed
"$HOME/.local/bin/retroplayer" status 2>&1 | tee "$OUT/status.txt" | sed 's/^/      /'
t "the app is in place" test -d "$HOME/Applications/Retro Player.app"
t "the app runs" pgrep -f "Retro Player.app/Contents/MacOS/"
t "Spotify runs again" pgrep -x Spotify
L="$HOME/Library/Application Support/Retro Player/retroplayer.log"; cp "$L" "$OUT/app-log.txt" 2>/dev/null; tail -12 "$L" 2>/dev/null | cut -c1-200 | sed 's/^/      /'
# (nobody is logged in here, and before the login Spotify runs no add-ons: the connection itself only shows on a Mac with an account. What can be told is the address
# Spotify's own page lives at, which is the only one the app lets in)
if grep -q "Spotify connected" "$L"; then t "Spotify's side reached the app" true; else note "Spotify's side did not reach the app (it stands at its login)"; fi
lim 20 osascript -e 'quit app "Spotify"'; sleep 4; pkill -x Spotify; (/Applications/Spotify.app/Contents/MacOS/Spotify --remote-debugging-port=9222 >/dev/null 2>&1 &); sleep 20
curl -s -m 5 http://127.0.0.1:9222/json >"$OUT/pages.json"; grep '"url"\|"type"' "$OUT/pages.json" | cut -c1-160 | sed 's/^/      /'
t "Spotify's pages have addresses the app lets in" grep -qE '"url": "(https|sp)://[a-z0-9-]+\.app\.spotify\.com/' "$OUT/pages.json"
t "nobody was turned away at the app's door" bash -c "! grep -qi 'refused' '$L'"
t "the licences are in the app" bash -c "ls '$HOME/Applications/Retro Player.app/Contents/Resources' | grep -q THIRD_PARTY && ls '$HOME/Applications/Retro Player.app/Contents/Resources' | grep -q LICENSE.electron"
t "the report names no home folder" bash -c "! '$HOME/.local/bin/retroplayer' report | grep -q '/Users/'"
t "the app's signature is whole" codesign --verify --deep "$HOME/Applications/Retro Player.app"
note "Gatekeeper on the app: $(spctl -a -vv "$HOME/Applications/Retro Player.app" 2>&1 | head -2 | tr '\n' ' ')"

lim 400 "$HOME/.local/bin/retroplayer" measure 4 >"$OUT/measure.txt" 2>&1 </dev/null; c=$?; sed 's/^/      /' "$OUT/measure.txt"
t "the measuring works" bash -c "[[ $c -eq 0 ]] && grep -q 'processor, the player' '$OUT/measure.txt'"
sleep 4; t "and the app is back afterwards" pgrep -f "Retro Player.app/Contents/MacOS/"

echo "== once more, and an update"
lim 400 bash "$REPO/kit/install.sh" >"$OUT/install2.txt" 2>&1 </dev/null; t "installing twice is safe" test $? -eq 0
t "the PATH line stands once at most" bash -c "[[ \$(grep -c 'retroplayer: the command folder' '$HOME/.zshrc' 2>/dev/null || true) -le 1 ]]"
lim 400 "$HOME/.local/bin/retroplayer" update "${GITHUB_REF_NAME:-main}" >"$OUT/update.txt" 2>&1 </dev/null; t "the update command works" test $? -eq 0
PATH="$S:$PATH" lim 400 "$HOME/.local/bin/retroplayer" update "${GITHUB_REF_NAME:-main}" >"$OUT/update-cut.txt" 2>&1 </dev/null; c=$?; note "cut short, exit $c: $(tail -2 "$OUT/update-cut.txt" | cut -c1-200)"
t "an update cut short leaves the working one alone" bash -c "[[ $c -ne 0 ]] && [[ -d '$HOME/Applications/Retro Player.app' && -f '$HOME/.config/retroplayer/dist/retroplayer.js' ]]"
sleep 8; shot 3-updated

echo "== remove"
lim 400 "$HOME/.local/bin/retroplayer" uninstall >"$OUT/uninstall.txt" 2>&1 </dev/null; t "the uninstall finishes" test $? -eq 0
tail -4 "$OUT/uninstall.txt" | sed 's/^/      /'
snap > "$OUT/after.txt"; left="$(comm -13 "$OUT/before.txt" "$OUT/after.txt" | grep -i "retro\|nightflare")"; note "left behind: ${left:-nothing}"
t "nothing of ours is left behind" test -z "$left"
t "the shell settings are as before" bash -c "diff <(cat '$OUT/zshrc.before' 2>/dev/null) <(cat '$HOME/.zshrc' 2>/dev/null) >/dev/null"
t "no login item is left loaded" bash -c "! launchctl list | grep -qi nightflare"

echo "== the installer app"
(cd "$REPO" && bash kit/build-installer.sh >"$OUT/build.txt" 2>&1); t "the installer builds" test -d "$REPO/build/Install Retro Player.app"
note "Gatekeeper on the installer: $(spctl -a -vv "$REPO/build/Install Retro Player.app" 2>&1 | head -2 | tr '\n' ' ')"
echo "$((n-bad)) of $n pass"; [[ $bad -eq 0 ]]
