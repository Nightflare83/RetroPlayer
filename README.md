# Retro Player

A physical-looking cassette deck, Walkman and tuner that plays Spotify on the Mac. It has its own
Mac app: a window of exactly the player's shape, any size, above other windows. Spotify is reached through
Spicetify; without the app the player opens in a floating window inside Spotify.

## Install

**With the installer:** download `Install Retro Player.zip` from the
[builds branch](https://github.com/Nightflare83/RetroPlayer/tree/builds), open **Install Retro Player**
and click Install. Opening it again offers Uninstall.

**From Terminal:**

```
curl -fsSL https://raw.githubusercontent.com/Nightflare83/RetroPlayer/main/kit/get.sh | bash
```

**From a clone:** `kit/install.sh`

Each puts the player into Spicetify (`Extensions/retroplayer.js`) with its cassette icon
(`CustomApps/retroplayer`), builds `~/Applications/Retro Player.app`, keeps the kit in `~/.config/retroplayer`, links the `retroplayer` command
into `~/.local/bin`, then applies Spicetify and reopens Spotify. Running it again is safe.

Needs: Spotify from spotify.com, and [Spicetify](https://spicetify.app).

## The command

```
retroplayer status      what is installed, and whether Spotify has it
retroplayer apply       put Retro Player back into Spotify, e.g. after a Spotify update
retroplayer update      install the newest version from GitHub
retroplayer revert      go back to Retro Player version 2
retroplayer uninstall   remove Retro Player from Spotify
```

## The project

- `player/engine.js`: draws every player form and material as SVG
- `player/runtime.js`: the player (controls, Spotify, animation, window)
- `player/studio.js` + `player/3d/`: the 3D mode of all four decks (the lights, and the Blender models its pictures come from; packed in `dist/3d/`)
- `app/`: the Mac app (Electron): its window and its link to Spotify, on this computer only
- `player/tex/`: textures and fonts (Jost and IBM Plex Sans Arabic, SIL Open Font License 1.1)
- `player/build.py`: bundles them into `dist/retroplayer.js`, the file Spicetify loads
- `player/harness.html` + `player/audit.py`: a stand-in Spotify for testing, and the audit (the other checks are listed in `CLAUDE.md`)
- `spicetify/customapp/`: the cassette icon in Spotify's top bar
- `kit/`: installer, uninstaller, the `retroplayer` command, and the installer app (built on GitHub)
- `dist/retroplayer-v2.js`: version 2, kept for `retroplayer revert` (also on the `version-2` branch)
