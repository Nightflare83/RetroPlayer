# How Retro Player is built

- `player/engine.js`: draws every player form and material as SVG
- `player/runtime.js`: the player (controls, Spotify, animation, window)
- `player/studio.js` + `player/3d/`: the 3D mode (the lights, and the Blender models its pictures come from; packed in `dist/3d/`)
- `app/`: the Mac app (Electron): its window and its link to Spotify, on this computer only
- `player/tex/`: textures and fonts (`THIRD_PARTY.txt` names them and carries their licence)
- `player/build.py`: bundles them into `dist/retroplayer.js`, the file Spicetify loads
- `player/harness.html` + `player/audit.py`: a stand-in Spotify for testing, and the audit (the other checks are listed in `CLAUDE.md`)
- `player/launch/`: the launch audits (Spotify changing, odd music, faults in the app, access, sabotage, a clean Mac)
- `spicetify/customapp/`: the cassette icon in Spotify's top bar
- `kit/`: installer, uninstaller, the `retroplayer` command, and the installer app (built on GitHub). `kit/install.sh` installs from a clone
- The `builds` branch holds the installer and `latest.txt`, the commit that passed GitHub's check: the one `retroplayer update` installs
