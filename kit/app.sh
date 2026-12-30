# Retro Player app for the Mac: builds ~/Applications/Retro Player.app from Electron's official release (downloaded
# once, checked against its published fingerprint) and the player's own files. Sourced by install.sh, uninstall.sh
# and the retroplayer command. Bash.

APP_ELECTRON="45.8.2"
APP_SHA_arm64="4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e"
APP_SHA_x64="5f24b6b10fdc4c40ca1ff4927cc4f7f29a3743f63230a4970d10c282f5b8ab2f"
APP_DIR="${RETROPLAYER_APP_DIR:-$HOME/Applications}"
APP_PATH="$APP_DIR/Retro Player.app"
APP_ID="com.nightflare.retroplayer"
APP_AGENT="$HOME/Library/LaunchAgents/$APP_ID.plist"

app_running() { pgrep -f "Retro Player.app/Contents/MacOS/" >/dev/null 2>&1; }
app_quit() {
	osascript -e "tell application id \"$APP_ID\" to quit" >/dev/null 2>&1 || true
	for _ in {1..20}; do app_running || return 0; sleep 0.25; done
	pkill -f "Retro Player.app/Contents/MacOS/" 2>/dev/null || true
}

# app_install SRC KIT_HOME VERSION: SRC holds app/ and dist/retroplayer.js
app_install() {
	local src="$1" home="$2" version="$3" mac; mac="$(sw_vers -productVersion 2>/dev/null || echo 99)"
	(( ${mac%%.*} >= 13 )) || { say "The app needs macOS 13 or newer (this Mac has $mac)"; return 1; }
	local arch; case "$(uname -m)" in arm64) arch=arm64 ;; *) arch=x64 ;; esac
	local sha_var="APP_SHA_$arch" zip="$home/cache/electron-v$APP_ELECTRON-darwin-$arch.zip"
	mkdir -p "$home/cache"
	if [[ ! -f "$zip" ]] || [[ "$(shasum -a 256 "$zip" | cut -d' ' -f1)" != "${!sha_var}" ]]; then
		rm -f "$home/cache/"electron-*.zip
		say "Downloading the app's engine (Electron $APP_ELECTRON, about 110 MB, only this once)"
		curl -fL --progress-bar -o "$zip.part" "https://github.com/electron/electron/releases/download/v$APP_ELECTRON/electron-v$APP_ELECTRON-darwin-$arch.zip" || { rm -f "$zip.part"; return 1; }
		[[ "$(shasum -a 256 "$zip.part" | cut -d' ' -f1)" == "${!sha_var}" ]] || { rm -f "$zip.part"; say "The download did not match Electron's published fingerprint"; return 1; }
		mv "$zip.part" "$zip"
	fi
	local tmp; tmp="$(mktemp -d)"
	ditto -x -k "$zip" "$tmp" || { rm -rf "$tmp"; return 1; }
	local A="$tmp/Retro Player.app"
	mv "$tmp/Electron.app" "$A"
	local R="$A/Contents/Resources"
	rm -f "$R/default_app.asar"
	mkdir -p "$R/app"
	cp "$src/app/main.js" "$src/app/preload.js" "$src/app/shim.js" "$src/app/index.html" "$R/app/" &&
		cp "$src/dist/retroplayer.js" "$R/app/" &&
		{ [[ ! -d "$src/dist/3d" ]] || cp -R "$src/dist/3d" "$R/app/3d"; } ||		# (the pictures of the 3D mode)
		{ rm -rf "$tmp"; say "The app's files could not be copied (is the disk full?)"; return 1; }
	{ cp "$tmp/LICENSE" "$R/LICENSE.electron.txt"; cp "$tmp/LICENSES.chromium.html" "$src/THIRD_PARTY.txt" "$R/"; } 2>/dev/null || true		# (whose work the app stands on)
	sed "s/\"version\": \"0.0.0\"/\"version\": \"$version\"/" "$src/app/package.json" > "$R/app/package.json"
	# its name, its icon, and retroplayer:// (Spotify's cassette icon uses it to open the app)
	local P="$A/Contents/Info.plist" PB="${RETROPLAYER_PLISTBUDDY:-/usr/libexec/PlistBuddy}"
	local k v
	for kv in "CFBundleName=Retro Player" "CFBundleDisplayName=Retro Player" "CFBundleIdentifier=$APP_ID" "CFBundleShortVersionString=$version" "CFBundleVersion=$version"; do
		k="${kv%%=*}"; v="${kv#*=}"
		$PB -c "Set :$k $v" "$P" 2>/dev/null || $PB -c "Add :$k string $v" "$P" || { rm -rf "$tmp"; return 1; }
	done
	$PB -c "Delete :CFBundleURLTypes" "$P" 2>/dev/null || true
	$PB -c "Add :CFBundleURLTypes array" -c "Add :CFBundleURLTypes:0 dict" -c "Add :CFBundleURLTypes:0:CFBundleURLName string Retro Player" \
		-c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string retroplayer" "$P"
	if [[ -f "$src/kit/installer/icon.png" ]]; then
		local I="$tmp/icon.iconset"; mkdir -p "$I"
		for s in 16 32 128 256 512; do
			sips -z $s $s "$src/kit/installer/icon.png" --out "$I/icon_${s}x${s}.png" >/dev/null
			sips -z $((s*2)) $((s*2)) "$src/kit/installer/icon.png" --out "$I/icon_${s}x${s}@2x.png" >/dev/null
		done
		iconutil -c icns "$I" -o "$R/electron.icns" 2>/dev/null || true
	fi
	xattr -cr "$A" 2>/dev/null || true
	codesign --force --deep --sign - "$A" >/dev/null 2>&1 || { rm -rf "$tmp"; say "The app could not be signed for this Mac"; return 1; }
	# swap it in: the running copy is closed first, the old copy kept until the new one is in place
	app_quit
	mkdir -p "$APP_DIR"
	[[ -d "$APP_PATH" ]] && mv "$APP_PATH" "$tmp/old.app"
	mv "$A" "$APP_PATH" || { [[ -d "$tmp/old.app" ]] && mv "$tmp/old.app" "$APP_PATH"; rm -rf "$tmp"; return 1; }
	rm -rf "$tmp"
	/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP_PATH" >/dev/null 2>&1 || true
	# it starts quietly at login, so Spotify's cassette icon always finds it
	mkdir -p "$(dirname "$APP_AGENT")"
	cat > "$APP_AGENT" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
	<key>Label</key><string>$APP_ID</string>
	<key>ProgramArguments</key><array><string>/usr/bin/open</string><string>-g</string><string>-j</string><string>$APP_PATH</string><string>--args</string><string>--hidden</string></array>
	<key>RunAtLoad</key><true/>
</dict></plist>
PLIST
	return 0
}

app_open() { open "$APP_PATH" 2>/dev/null || true; }

app_uninstall() {
	app_quit
	rm -f "$APP_AGENT"
	[[ -d "$APP_PATH" ]] && rm -rf "$APP_PATH" && say "Removed $APP_PATH"
	rm -rf "$HOME/Library/Application Support/Retro Player" "$HOME/Library/Application Support/retroplayer"
	# what macOS itself noted about the app: its settings file (through "defaults", or macOS writes it back) and its caches
	defaults delete "$APP_ID" >/dev/null 2>&1 || true
	rm -rf "$HOME/Library/Preferences/$APP_ID.plist" "$HOME/Library/Caches/$APP_ID" "$HOME/Library/Caches/Retro Player" "$HOME/Library/HTTPStorages/$APP_ID" "$HOME/Library/Saved Application State/$APP_ID.savedState"
}
