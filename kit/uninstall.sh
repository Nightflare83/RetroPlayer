#!/usr/bin/env bash
# Removes Retro Player from Spotify, removes the command and ~/.config/retroplayer, applies Spicetify and
# reopens Spotify.   kit/uninstall.sh [--no-apply]
set -uo pipefail
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOME_DIR="${RETROPLAYER_HOME:-$HOME/.config/retroplayer}"
BIN_DIR="${RETROPLAYER_BIN_DIR:-$HOME/.local/bin}"
APPLY=1; [[ "${1:-}" == "--no-apply" ]] && APPLY=0
say() { printf '%s\n' "$*"; }
source "$SRC/kit/common.sh"
[[ -f "$SRC/kit/app.sh" ]] && source "$SRC/kit/app.sh" && [[ -z "${RETROPLAYER_SPICE_DIR:-}" ]] && app_uninstall

if [[ -n "${RETROPLAYER_SPICE_DIR:-}" ]]; then SPICE_DIR="$RETROPLAYER_SPICE_DIR"
elif find_spicetify; then SPICE_DIR="$(dirname "$("$SPICETIFY" -c)")"
else SPICE_DIR="$HOME/.config/spicetify"; fi
INI="$SPICE_DIR/config-xpui.ini"

rm -f "$SPICE_DIR/Extensions/retroplayer.js"
rm -rf "$SPICE_DIR/CustomApps/retroplayer"
if [[ -f "$INI" ]]; then
	rm -f "$INI.retroplayer-backup"; INI="$(real "$INI")"
	list_remove "$INI" extensions retroplayer.js
	list_remove "$INI" custom_apps retroplayer
	rm -f "$INI.retroplayer-backup"
fi
say "Removed Retro Player from Spicetify ($SPICE_DIR)"

f="$BIN_DIR/retroplayer"
[[ -L "$f" ]] && rm -f "$f" && say "Removed $f"
if [[ -z "${RETROPLAYER_BIN_DIR:-}" && -f "$HOME/.zshrc" ]] && grep -qs 'retroplayer: the command folder' "$HOME/.zshrc"; then
	perl -0pi -e 's/\n# retroplayer: the command folder\nexport PATH="\$HOME\/.local\/bin:\$PATH"\n/\n/' "$(real "$HOME/.zshrc")"
fi

if (( APPLY )) && [[ -z "${RETROPLAYER_SPICE_DIR:-}" ]]; then
	say "Applying Spicetify and reopening Spotify"
	spice_apply || say "Spicetify could not be applied; run: spicetify apply"
fi
# last, because this script may be running from there
[[ -d "$HOME_DIR" ]] && rm -rf "$HOME_DIR"
say "Retro Player is removed, its app too. Spicetify and your other add-ons are untouched."
