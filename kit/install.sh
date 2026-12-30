#!/usr/bin/env bash
# Retro Player installer.
#
#   kit/install.sh [--no-apply] [--with-spicetify]      (the second installs Spicetify too, if it is missing)
#
# Puts Retro Player into Spotify through Spicetify: the player (Extensions/retroplayer.js) and its
# icon in Spotify (CustomApps/retroplayer). Keeps a copy of the kit in ~/.config/retroplayer, links the
# `retroplayer` command, then applies Spicetify and reopens Spotify. Running it again is safe.
#
# For a test copy that leaves a working one alone, these can be set (leave them unset normally):
#   RETROPLAYER_HOME       where the kit is kept        (default ~/.config/retroplayer)
#   RETROPLAYER_SPICE_DIR  Spicetify's config folder    (default: what `spicetify -c` says)
#   RETROPLAYER_BIN_DIR    where the command is linked  (default ~/.local/bin)
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOME_DIR="${RETROPLAYER_HOME:-$HOME/.config/retroplayer}"
BIN_DIR="${RETROPLAYER_BIN_DIR:-$HOME/.local/bin}"
APPLY=1; WITH_SPICE=0
for a in "$@"; do case "$a" in --no-apply) APPLY=0 ;; --with-spicetify) WITH_SPICE=1 ;; esac; done

say() { printf '%s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }
source "$SRC/kit/common.sh"
source "$SRC/kit/app.sh"

[[ -f "$SRC/dist/retroplayer.js" ]] || die "dist/retroplayer.js is missing from this copy of Retro Player"
VERSION="$(cat "$SRC/kit/VERSION" 2>/dev/null || echo dev)"

# ---- Spotify and Spicetify ----
if [[ -z "${RETROPLAYER_SPICE_DIR:-}" ]]; then
	[[ "$(uname)" == "Darwin" ]] || die "macOS is needed"
	find_spotify || die "Spotify is not installed. Install it from spotify.com/download, open it once, then run this again."
	[[ -f "$HOME/Library/Application Support/Spotify/prefs" ]] || die "Spotify has never been opened on this Mac. Open it, log in, then run this again."
	if ! find_spicetify; then
		if (( ! WITH_SPICE )) && { : </dev/tty; } 2>/dev/null; then
			printf 'Retro Player needs Spicetify, a free tool that lets Spotify run add-ons. Install it now? (y/n) '
			read -r a </dev/tty; [[ "$a" == [yY]* ]] && WITH_SPICE=1
		fi
		(( WITH_SPICE )) || die "Spicetify is not installed. Run this again with --with-spicetify, or get it from spicetify.app first."
		spice_install || die "Spicetify could not be installed (see above). Get it from spicetify.app, then run this again."
	fi
	INI="$("$SPICETIFY" -c)"
	SPICE_DIR="$(dirname "$INI")"
	# (a Spicetify that has never run has no settings yet: its first config call writes them)
	[[ -f "$INI" ]] || "$SPICETIFY" config extensions retroplayer.js >/dev/null
else
	SPICE_DIR="$RETROPLAYER_SPICE_DIR"; INI="$SPICE_DIR/config-xpui.ini"
fi
[[ -f "$INI" ]] || die "Spicetify is there, but its settings are not ($INI). Open Terminal, type: spicetify backup apply - then run this again."
INI="$(real "$INI")"

# ---- the player and its icon ----
say "Installing Retro Player $VERSION into $SPICE_DIR"
mkdir -p "$SPICE_DIR/Extensions"
rm -rf "$SPICE_DIR/CustomApps/retroplayer" && mkdir -p "$SPICE_DIR/CustomApps/retroplayer"
cp -f "$SRC/dist/retroplayer.js" "$SPICE_DIR/Extensions/retroplayer.js"
cp "$SRC/spicetify/customapp/index.js" "$SRC/spicetify/customapp/manifest.json" "$SPICE_DIR/CustomApps/retroplayer/"

# ---- Spicetify's settings: add Retro Player to its two lists (edited directly; `spicetify config` mangles lists) ----
[[ -f "$INI.retroplayer-backup" ]] || cp "$INI" "$INI.retroplayer-backup"
list_add "$INI" extensions retroplayer.js
list_add "$INI" custom_apps retroplayer
list_has "$INI" extensions retroplayer.js || die "Spicetify's settings file could not be changed ($INI). Nothing is broken; is the file locked?"
list_has "$INI" custom_apps retroplayer || die "Spicetify's settings file could not be changed ($INI). Nothing is broken; is the file locked?"

# ---- the kit, kept for the command (update, apply, uninstall) ----
if [[ "$SRC" != "$HOME_DIR" ]]; then
	mkdir -p "$HOME_DIR"
	chmod -R u+w "$HOME_DIR" 2>/dev/null || true
	rm -rf "$HOME_DIR/kit" "$HOME_DIR/dist" "$HOME_DIR/spicetify" "$HOME_DIR/app"
	mkdir -p "$HOME_DIR/dist" "$HOME_DIR/spicetify"
	cp -R "$SRC/kit" "$HOME_DIR/kit"
	cp "$SRC/dist/retroplayer.js" "$HOME_DIR/dist/"
	[[ -d "$SRC/dist/3d" ]] && cp -R "$SRC/dist/3d" "$HOME_DIR/dist/3d"
	[[ -f "$SRC/dist/retroplayer-v2.js" ]] && cp "$SRC/dist/retroplayer-v2.js" "$HOME_DIR/dist/"
	cp -R "$SRC/spicetify/customapp" "$HOME_DIR/spicetify/customapp"
	[[ -d "$SRC/app" ]] && cp -R "$SRC/app" "$HOME_DIR/app"
	for f in THIRD_PARTY.txt LICENSE; do [[ -f "$SRC/$f" ]] && cp "$SRC/$f" "$HOME_DIR/"; done
fi
chmod -R u+w "$HOME_DIR" "$SPICE_DIR/CustomApps/retroplayer"; chmod 644 "$SPICE_DIR/Extensions/retroplayer.js"
chmod +x "$HOME_DIR/kit/"*.sh "$HOME_DIR/kit/retroplayer"
echo "$VERSION" > "$HOME_DIR/installed-version"
xattr -dr com.apple.quarantine "$HOME_DIR" 2>/dev/null || true

# ---- the command ----
mkdir -p "$BIN_DIR"
ln -sf "$HOME_DIR/kit/retroplayer" "$BIN_DIR/retroplayer"
say "Linked $BIN_DIR/retroplayer"
CMD="$BIN_DIR/retroplayer"		# (the full path: it works in every Terminal window, new or old)
case ":$PATH:" in
	*":$BIN_DIR:"*) ;;
	*)
		# a new Mac's zsh has no ~/.local/bin on its PATH: add it once, for new Terminal windows
		if [[ -z "${RETROPLAYER_BIN_DIR:-}" ]] && ! grep -qs 'retroplayer: the command folder' "$HOME/.zshrc"; then
			printf '\n# retroplayer: the command folder\nexport PATH="$HOME/.local/bin:$PATH"\n' >> "$HOME/.zshrc"
			say "Added ~/.local/bin to your PATH in ~/.zshrc (new Terminal windows will know \"retroplayer\")"
		fi
		;;
esac

# ---- the app: the player in a window of its own (any size, no frame), in ~/Applications ----
APP_OK=0
if [[ -z "${RETROPLAYER_SPICE_DIR:-}" && -z "${RETROPLAYER_NO_APP:-}" && -d "$SRC/app" ]]; then
	say "Installing the Retro Player app into $APP_DIR"
	if app_install "$SRC" "$HOME_DIR" "$VERSION"; then APP_OK=1; say "Installed $APP_PATH"
	else say "warning: the app could not be installed (see above). The player still opens in Spotify's floating window; \"$CMD update\" tries again"; fi
fi

# ---- apply ----
if (( APPLY )) && [[ -z "${RETROPLAYER_SPICE_DIR:-}" ]]; then
	say "Applying Spicetify and reopening Spotify (Spotify closes for a few seconds)"
	spice_apply || die "Spotify was not changed: Spicetify does not manage it (its reason is above). Your Spotify works as before. This mostly means Spotify is newer than Spicetify knows: in a few days run \"spicetify upgrade\", then \"$CMD apply\"."
	say ""
	if (( APP_OK )); then
		say "Installed. Retro Player opens now; later, click the cassette icon in Spotify's top bar, or open Retro Player"
		say "from Launchpad or Spotlight. Cmd+W hides it. It starts by itself when you log in, and waits out of sight."
		app_open
	else
		say "Installed. Click the cassette icon in Spotify's top bar to open Retro Player."
	fi
else
	say "Installed without applying. Run: $CMD apply"
fi
say "  $CMD status     what is installed and whether it is active"
say "  $CMD update     the newest version from GitHub"
say "  $CMD help       everything else"
