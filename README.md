# Retro Player

A physical-looking cassette deck, Walkman and tuner for Spotify on the Mac.

## Version 2 (tag `v2`)

The Spicetify extension: one file, `dist/retroplayer-v2.js`, that runs inside Spotify and opens the player in a floating window.

- `player/engine.js`: draws every player form and material as SVG
- `player/runtime.js`: the player itself (controls, Spotify, animation, window)
- `player/tex/`: textures and fonts (Jost and IBM Plex Sans Arabic, SIL Open Font License 1.1)
- `player/harness.html` + `player/audit.py`: a copy of Spotify for testing, and the 158-check audit
- `spicetify/customapp/`: the top-bar cassette icon

Build: `python3 player/build.py` writes `player/dist/retroplayer.js`.

Install: copy the file into `~/.config/spicetify/Extensions/`, then
`osascript -e 'quit app "Spotify"'; sleep 3; spicetify apply -n; open -a Spotify`
