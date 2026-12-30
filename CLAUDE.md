# Retro Player

A Spicetify extension for Spotify on Mac: a retro cassette deck / Walkman / tuner. Since 4.0 it lives in its own Mac
app (`app/`, Electron): a frameless, see-through window of exactly the player's shape, any size, above other windows.
Without the app it falls back to Chrome's floating window (Document Picture-in-Picture, capped at 80 % of the screen,
rounded corners). The owner, Tarek, is not a programmer: he directs, you build. Explain
in plain words, never assume he can read code, and never leave him a step he has to do in code himself.

## Players and forms
- Four players, each with four colourways (`CW` in `player/engine.js`), each with its own tape:
  - `silver` = **Ozaki** (Silver, Champagne, Gunmetal, Cobalt), brushed aluminium, VU meters with lamps
  - `black84` = **Vectonic** (Graphite, Silver '84, Mocha, Slate), 1984, VFD display. His favourite. (Wine and Pine were "very strong": he wants quiet colours)
  - `bauhaus` = **Lohr** (Stone, Anthracite, Sage, Dove blue), Braun-like enamel, orange accent
  - `dat` = **Technix** DTX-89 (strip finishes Titanium, Champagne, Bronze, Onyx), 1989 DAT deck, "the glass machine": one
    sheet of black glass, dead until lit. Left: the transport under its own lamp (DAT cassette, chrome head drum, guide
    posts, capstan and pinch roller; on pause the drum keeps spinning 8 s, then the tape unwinds). Right: ice-white display (time, dot title, 20-band spectrum, power-on test of every segment). A brushed
    metal strip below carries the keys. DAT tapes (`DATD`: Kisaragi, Novex, Ansei matched to the colours, Merivane for Onyx, plus Hoshi; random and picked tapes stay DATs). Screen colours (`SCREENS`: Original, Ice, Aqua, Green, Amber,
    Red) also tint Ozaki's and Vectonic's lights; Lohr has an unlit LCD and keeps its own. Transport order as on a real
    deck (`frameDat`): drum spins up, tape threads (90° wrap, `datTape` worked out geometrically), pinch roller presses
    (`DATS.pin`); pause/skip/stop lift the roller first. Drum is to scale with the cassette (30 mm). The transport is worked out at 1.2 units per mm (`DG`, `datMech`, `dat.py`) and
    stands in the deck 1.17 times as large (`BAY`, `bayLayers`; `to_bay` in dat.py): 1.4 per mm, one scale with its keys and clock.
    The other decks' cassettes are 1.72 per mm.
    The name is his choice. Engine: `datMech`, `DG`, `DAT_STRIP`; runtime: `DATS`, `frameDat`, `drawSpec`
- Four forms: `S` small, `M` deck (the main, most detailed one), `L` large, `Z` slim.
  S, L and Z are twelve machines of their own, after what each maker would have built (his idea): Ozaki field recorder and receiver,
  Vectonic upright personal stereo and synthesizer tuner, Lohr pocket radio and "radio phono" (record player and radio, the album's
  cover as the record's label, the tonearm follows the song), Technix portable DAT and a tuner with cover and jog wheel under one glass.
  The slim ones (462 x 56): Ozaki a small tuner with one needle meter, Vectonic a car stereo with one wide window, Lohr a flat pocket radio whose
  printed scale 0 to 100 is the song (`song`), Technix a car DAT player with the tape behind a smoked flap (`slot`). They have three small keys (`mini`).
  Where everything lies stands once, in `FORMDEF` (engine.js, strict JSON between markers: `3d/layout.py` and `studio.js` read it too);
  `formOf` draws it, `formWear` ages it. The three with a cassette use the deck's part names (`reelLHub`...), so the runtime turns them;
  `spinRecord` turns the record. A change of shape is shown to him in 2D before its 3D pictures are rendered again (`small.py` builds them from `FORMDEF`)
- Settings drawer, three tabs (`DR_TABS`, rows in `drawerRows`; opens on LOOK; height = the longest tab):
  LOOK: player, colour, screen (not Lohr), Lived-in, feet (only in the Mac app), size (80 to 200 %).
  TAPE & DISPLAY: tape (Matched/Random), choose tape (‹ ›, kept per player in `S.tapePick`), display, counter, scroll.
  SOUND: key sounds, motion, speakers. The rows stand in two columns (`colRows`, `twoCols`), only on the two upright pocket players one under another.
- Feet (`legs()`/`LEG_H` in engine.js; `S.legs`, `legsOn`, `fullH` in runtime.js): under M and L only, and only in the
  Mac app (the floating Chrome window can't be see-through). Drawn in a clear band below the body (and below the
  drawer when it is out). Ozaki turned aluminium feet, Vectonic round satin plastic feet with rubber pads, Lohr no feet but a
  dark set-back plinth (Braun style, the body seems to float), Technix wide flat metal feet on a rubber damping ring.
  They travel with the drawer (`--drh`). In the app only the player is painted (`.rp-back`, cut to `radiusOf`); the page
  behind it must stay transparent (`paintBody`). Playwright screenshots hide this: check the app with `capturePage()`.
- Transport order on every player: Eject while playing stops the tape first, then opens; Play pushes the door shut; a skip or
  winding lifts the heads (`.rp-up`, `casSkip`) off the tape, on the Technix the pinch roller. The deck's spindles stay behind
  when the door tilts out; heads, tape, rollers and shell move as one (`DOOR_PARTS`). Lohr's lid opens by its grip (`hitLid`).
- Keys travel under the finger (`pressPart`/`liftPart`/`settleKey`, `TRAVEL` per player) and latched keys free each other;
  a key's symbol is 8 to 12.5 units (`rules.py`). Ozaki's bulbs glow and die slowly, Lohr's LCD digits linger (`cooling`).
- Meters: true VU scale, the swing follows the voltage (`vuFrac`/`vuTurn` in engine.js, used by the needles, by Lohr's
  edgewise meter `edgeMeter` and by the runtime's ballistics `VIS.df`); 0 VU stands at 71 % of the swing.
- Lohr's displays are real LCDs (`lcdWindow`, `lcdTime`, `lcdText`: dark crystal, shadow, faint unlit segments, no glow).
  A dial's light stays still while the disc turns (`discLight`). Fluorescent windows take the tint of their own light.
- Sound: recipes `R` are played in four takes, through the player's own case and room (`BODY`, `soundPath`), from where
  the key is (`panAt`); `windSound` loops while a winding key is held; a relay clicks at power-on (Vectonic, Technix).
- 3D mode (`S.d3`, off by default; drawer tab 3D, `S.lamp`): every player in all four sizes and the drawer (`paintTray`, `RP3D.tray`), and only in the Mac app
  (tests: `__rp3dAnywhere`, `__rp3dSrc` = a folder with a slash at the end). The decks were modelled in Blender and
  rendered once per lamp in neutral grey (`player/3d/`); `player/studio.js` (`RP3D`, one entry per player in `DECK`:
  finishes, tinted zones, lamp strength) adds the lamps up as the settings say, tints and brushes the metal, lights the
  lettering and the cassette's print, and puts a film curve and dither on top. Lohr's enamel is two sets of pictures (the
  paint's own colour, and what it mirrors). It works only when something changes; `paintAll` paints every part, then shows
  them all at once (`st.busy` while it does). Finished pictures are kept (`PICS`, 120 MB) and also on disk (`DISK`, the app's IndexedDB, 240 MB, thrown away at each new
  `VERSION`: while working on the drawing itself, start with a fresh profile), the packs stay loaded until 3D is switched off (`D3.drop`), and `prewarm` draws the other players and sizes ahead in quiet moments: that is what makes switching quick. The settings
  get the class `d3` only once their metal is painted (`paintTray`): never show the words without it. While the tape runs
  only the two hubs are redrawn (60 positions). In the engine `o.d3` sets `FLAT`: helpers that draw light or thickness
  return nothing, and `studio()` with the table `D3D` swaps objects for pictures with the same names and hit areas
  (`l.d3`). In the runtime: `paint3d`, `drawHubs`, `relight`. Displays, song text and lettering stay the engine's own;
  a key's symbol is printed in fresh ink (`data-fresh`, after the colourway's `map`). Lived-in: grime where little light
  falls, keys rubbed smooth. Technix's transport lies behind smoked glass (`smoke`), its posts, roller and tape are live.
  Its metal is satin and turned, never mirror-like (he disliked that): the parts named in `MECH` (dat.py) get their own small
  lamps (light.py) that draw fans of light. Copper and brass are `hue` circles in `DECK.dat`. The loading gears turn with the
  posts (`datGear`, job `gears`, 36 positions); the drum's screws turn with the heads (`datHeads`).
  The motor's rotor turns with the tape, faster and either way while it winds (`turnMotor`, job `motor`, 30 positions, kept as
  canvases; their outermost two pixels are left out, or a hairline square shows at some sizes); its copper is tinted round the rotor and through its six holes (`rotor` in studio.js). Turned parts (Ozaki's knob)
  have hairlines in rings (`turnedLines`), never the panel's straight brushing. Tape seen in a cassette's openings is cut at
  the opening's front and back edge (`open` in `studio()`). A few parts can be rendered alone (`crop=x,y,w,h`) and laid in.
- A small player's cassette uses the deck's own cassette pictures, scaled to its window (`cassette3d` in engine.js, `cs` and `seat` in
  studio.js); its window never opens. The record's label is the engine's and turns; the light on it lies above and stands still
  (`shade`). The tonearm is a picture of its own (`arm`), its shadow falls further off when it is up. Players wider than the deck
  get a wider studio (`LX` in light.py), or the far corner falls into the dark. On a player without a meter `turning` keeps the clock going.
  Beside Lohr's turning record the meter moves on every second frame only, and one refresh of the screen after the record (they lie a
  whole player's width apart, and what changes in one frame is redrawn together with everything between).
- The cover on the large players lies behind the glass: `artPane` (its dark edge) and, in 3D, `artGlass` (what the glass mirrors there).
  Station names stand on one line, whole or shortened to their room; a narrower dial has its own `step` in `FORMDEF`.
- Nothing on the tilted (open) door may have a CSS filter or `overflow: hidden`: Chromium then draws it coarsely and lettering
  turns jagged. The shade is an element of its own (`st.shade`); a long title stands still at its start while the door is open.
- Bronze is a metal, never wood: little red, a wide sheen, and its drawer multiplies the light aluminium texture (`tan`).
- Version 5 (`docs/v5-plan.md`: an outside audit of 4.12, 45 findings, eight steps) is built. What it settled:
  - Print never changes, a lamp may, a segment display switches, a glass dial slides. No key's symbol lights up or changes: beside or
    above it is a small lamp (`dotLamp`, `lamps` in `FORMDEF`: the lamp's centre). On the small Technix the display says PLAY or PAUSE (`stateWord`).
  - Vectonic's and Technix's large dials are fluorescent: three fixed places for names (`dialFields`), one bright dot that goes from dot to
    dot, at most 12 a second (`dialDot`), the old names dark for 60 ms before the new ones. Ozaki's and Lohr's slide (`dialStripOf`).
  - Dot panels (`panelText`, `panelOff`, `PITCH`): Ozaki has round plasma dots, capitals; Lohr square LCD dots with small letters (`G5S`).
    The unlit dots stand in the layer `matrix`. Lines on dots move from column to column (`marquee.step`). Arabic stays smooth type.
  - The cover is a printed card in a slot of its own, lit from above (`cardSlot`, `card` in `FORMDEF`, `artInk`, `artPane`), never a glowing picture.
  - The print on a tape has its maker's fixed colours. Only handwriting follows the album: the nearest of five pens (`PENS`, `penOf`).
  - The pinch roller is a part of its own (`pinch`, `PINCH`, job `pinch`): it goes up further than the heads and presses the tape on the
    capstan. A clear shell shows it through (`veil`). The tuned station stays lit until Spotify confirms (4 s at most, `ST.pending`).
  - The line of the song on a dot display is made of its dots and moves from column to column. Ozaki's counter has five wheels, always.
  - Lohr's small keys lie in a shallow tray of the case's own paint (`keyTray`, `TRAY_FLOOR`; `enam` in 3D), never in a black well.
  - Lettering that stands still is shortened with an ellipsis (`standing`, `cut`), and whole while it moves.
  - 3D keys sink when pressed or latched, and the ink goes with them (`sinkKeys`, `sinkInk`). The light falls off evenly on every size (`fall`
    in studio.js); a panel's colour in 2D and 3D differs by at most 8 L* (`match.py`).
  - Settings: one column grid on all tabs, tabs with fewer rows spread them; narrow players show colours as swatches. A chosen colour marks
    its key at once (`marked`), then one fade of 120 ms in which the old lettering is already gone.
  - Every start of the music goes through `startMusic` (runtime.js), every stop through `stopMusic`: with the door open the music waits until it is
    shut and the heads are up, and music started in Spotify itself shuts an open door. The large players' two keys are PLAYING (dial to what is
    heard) and MIX (starts a radio mix; not called RADIO, as a band of the dial is). Recordings of 100 minutes or more get a fifth digit (`segN`).
  - The extension does for the app only what `LINK_CALLS` lists (the calls `app/shim.js` knows): a new call in the shim needs its name there too.
- An outside audit of 5.1 (`docs/v51-audit.md`, 17 faults, all mended; `behave.py audit` holds them down). What it settled:
  - Stopped is not paused: `viewState` gives the engine position 0 when nothing plays and the song stands before 0.8 s, so no key, lamp, word or tonearm says PAUSE.
  - In 3D a tint's zone has a soft edge (`zoning`, `cv`). Lohr's small keys are a zone each (`caps`): their trays keep the case's paint. A lit lamp keeps its own
    colour, never washed out (`lens` for round ones, `bar` for long ones).
  - Lohr's enamel yellows by the same amount on every size, 2D and 3D: Stone 3.5 b*, tinted ones 1.5, Anthracite none (`yellowed`, `ye`).
  - The tonearm's head stands 20 degrees to its tube, along the groove (`ARM_HEAD`, `armGeo`, small.py). The small Technix shows the tape across its
    cassette's open mouth, drawn out by the posts when it plays (`datMouth`, `mouthGo`).
  - Vectonic's trays end where the column below them ends; a line of the song begins where the text above it begins, with dots as
    large as the title's (`dotLine`).
- The audits before the launch (5.2). What they settled:
  - Model numbers and tape codes must not be those of a real product (RS-780, VT-K84, tc 600, DTX-89...): search before inventing a new one. The makers' names are his.
  - A volume knob taken by its rim turns with the finger, near its middle up or right is louder (`drag.turn`). The needles vanish behind the meter's
    dark foot (`behind`). In 3D the light print's soft edge is thinned (`fine` in studio.js), or letters grow spurs.
  - Everything can be reached by keyboard and VoiceOver (`access()`, `tapEl`, `.rp-say`); a lamp's state must also show by brightness or place, never by hue alone.
  - The app may ask Spotify only for what `linkAllowed` lets through, and only pages from Spotify may join its door.
  - Mechanical sounds are heard until the part arrives, each mechanism has its own uneven run; `launch/sounds.py` measures it. Nobody here can listen: his ear decides.
- The Technix stack (units that snap together, an amplifier, a tuner) was planned as v2 and dropped by him in December 2026. Do not build it.

## Code
- `player/engine.js`: everything drawn. SVG layer builders per player (M) and skins (S/L/Z). Layers: `still`
  (baked to canvas once), `part` (live SVG, moved by transforms), `label`, `hit`. Cassettes: `CASD` (twelve tape
  designs), `CAS_FOR` (player to tape), `CAS_AGE` (Lived-in tape wear). Colours: `CW`, textures/finish recipes.
  Lived-in (`COND === 'lived'`) adds a `wear` still layer and per-part details.
- `player/runtime.js`: state `S`, window/resize logic (`maxSize`, `tryResize`, `fitCheck`), door/reel animation,
  sounds (`R` recipes, `sfx()`), polling Spotify, the drawer. `VERSION` lives here.
- `app/`: the Mac app. `main.js` (window, Cmd+W hides, a WebSocket server on localhost:47391 that only Spotify's
  pages may join), `preload.js`, `shim.js` (a stand-in `window.Spicetify` fed by the extension, and the window's
  `moveTo/resizeTo/screenX` answered by the app, so runtime.js drives it like the floating window: `APP` mode).
  The extension's side of the link is `LINK` in runtime.js (state pushes, remote calls, the icon toggles the app).
- `kit/app.sh`: builds `~/Applications/Retro Player.app` on his Mac from Electron's official zip (pinned version and
  SHA-256, cached in `~/.config/retroplayer/cache`), ad-hoc signed, plus a login item that starts it hidden.
- `player/3d/`: `scene.py model=... job=...` (Blender, run with a python that has `bpy`) runs `base.py` (materials, shapes),
  one deck (`black84.py`, `silver.py`, `bauhaus.py`, `dat.py`), `cassette.py`, `light.py`; `layout.py` holds the places.
  `render.sh PYTHON OUTDIR 4 56 MODEL` (tapes black84 silver bauhaus dat dtapes; 10 to 25 minutes each on 4 cores; `forms.py` and `small.py` draw the
  sizes `silverS`, `silverL`, `silverZ`... and the drawer's pieces `silverU`...), then
  `pack.py OUTDIR MODEL ../../dist/3d/MODEL.js` (needs numpy, scipy, OpenEXR, pyoidn, pillow). `dist/3d/` is committed,
  copied into the app by `kit/app.sh`, never sent to Spotify; read when first needed. The camera
  has perspective: what lies deeper is nearer the middle (`deep` in studio.js, `D3_TO` in engine.js).
- Version 5.2.1 threw out what the first version left behind (materials, their textures, version 2 and the way back to it). `player/bake.py` made the
  textures. Lines in `runtime.js` stay under 200 signs where the code allows.
- `python3 player/build.py` writes `dist/retroplayer.js` and `dist/assets.js` (fonts in `player/tex`, OFL).

- One clock draws everything 30 times a second (`kick`, `tick` in runtime.js). Nothing may keep the browser refreshing 60 times beside it: no running
  animation without need, not even one with nothing to move: reels, record, titles and counter drums are `clockwork`, moved in the tick
  (`turnAll`, `scrollAll`, `rollDrums`). What costs the graphics chip is the box round everything that changed in one frame: on the Technix
  the reels and the motor (left) and the display (right) take turns, 15 times a second each. Vectonic's deck renews its display on every second frame
  (`behave.py audit` counts them).
- What creeps (tape growing on a reel, the tonearm) moves in steps of a third of a pixel and glides only over a real jump (`placePart`): a CSS
  transition that never ends keeps the screen at 60 a second.
- The floor (`floorLay`, `floorLift`): all still pictures of a stage are merged into one canvas, because the browser lays every canvas over
  the screen anew in every frame. A part that changes is lifted out in the same frame and laid back 0.7 s later. `sharp()` keeps canvases
  on whole pixels of the screen, or the merged picture would differ from the loose ones.

## Checks (all must pass before shipping)
Every script ends with an error when it finds something (exit code 1), and prints what: believe the count it prints, not only that it ran.
Run from `player/`. The audit is long: run it in two halves.
- `python3 audit.py deck pocket tuner fall float perf new`
- `python3 audit.py feat fix3 fix4 cap tape read wear`
- `python3 collection_test.py [1 2 3 4 5]` (five parts that can run side by side), `python3 rules.py` (type/size/spacing rules), `python3 fuzz.py [1 2 3]`
- `STATE=long|arabic|empty CW=0|1|2 [COND=lived] python3 legib.py` (text contrast ≥ 4.5) and `layout.py`
- `python3 test3d.py [black84:1 black84:2 silver:1 ...]` (3D mode, each player in two halves, `silver:3`... its small and large one, `silver:5`... its slim one, `silver:4`... its settings while everything is switched: lamps, keys, hubs, door, tapes;
  contrast in every colour, sizes); look at it with `tools/play3d.py`.
- `python3 behave.py [tune meters titles arm keys colour faults slim audit]` (what the parts do and when: dial, door and meters, titles, tonearm, sinking keys, colour change; faults: what the code review of version 5 mended)
  and `python3 match.py [silver black84 bauhaus dat]` (the panel's colour in 2D against 3D)
- Look at in-between sizes with a real pixel density (Chromium's `--force-device-scale-factor`, `no_viewport`): Playwright's emulated one lays
  pictures up to a pixel off and shows faults that are not there.
- Launch checks (`player/launch/`): `basics.py` (every key and reading, directly, 40 s: run it first), `music.py kinds` and `music.py hostile 1/2`, `2/2` (any kind of music, names
  meant to break it), `spotify.py 1/8`... (one of Spotify's functions missing or changed), `access.py [silver ...]`, `sounds.py`, `app_faults.js lost|sleep|songs|looks` (run like the app
  test), `sabotage.py [1/2]` (48 deliberate breaks: every one must be noticed; adapt its line when the code it breaks changes). `mac.sh` runs on GitHub's clean Macs when `kit/`, `app/` or itself changes.
- App: `xvfb-run -a -s "-screen 0 1920x1080x24" node tools/app_test.js` (real Electron against the harness; needs
  `npm i --prefix /tmp/rp-electron electron@<version in kit/app.sh>` once). The Mac packaging itself can only be
  tried on a Mac.
- `tools/shoot.py` photographs every colour, new and lived-in, with settings and feet; `tools/slow.py` photographs a motion with the player's time slowed 12 times.
- Visual: `python3 tools/play.py [n]` renders every player × colour × mint/lived to `/tmp/pl_*.png`
  (`OUT=dir` to change). `tools/sfx.py` measures sound levels, `tools/reels.py` reel spin-up/wow, `tools/prof.py`
  playing cost. Measure performance A/B alternately (old, new, old, new): timing drifts.
- The audit cannot see. After any visual change, look at full-resolution renders in every colour, with Lived-in
  on and off and the door open, zoomed in. Defects found before: dashed-looking lines, speckle noise, dark blots,
  soft effects with hard edges, gradient banding, marks floating on nothing, clipped text.

## The Mac app's window
- Free-standing by default (`app/main.js`, `app/shim.js`): the window is the player plus a see-through margin
  (22 px each side, 34 px below, none on top), macOS's own shadow is off, the page draws the body's shadow
  (`.rp-cast`), and the pointer over the margin or between the feet makes clicks pass through. The page only ever
  sees the player's own rectangle (`bounds()` in main.js strips the margin; the shim reports `innerWidth` etc.).
- The menu item Retro Player > Classic Window switches back to a window exactly the player's size with macOS's
  shadow (saved in prefs.json). Tested for real in `tools/app_test.js` (Electron under xvfb).

## Shipping
Once the checks pass, don't ask: bump `VERSION` in `player/runtime.js` and `kit/VERSION`, rebuild, commit, push to
`main` (github.com/Nightflare83/RetroPlayer). The update command installs the commit named in `latest.txt` on the branch `builds`, which GitHub's
run "Build the installer" writes after its own checks: wait until its job `release` is green (and about 5 minutes more), then give him the update command. (The job `build` makes the installer app
on a Mac of GitHub's; it can wait hours for one, and nothing waits for it.)

    ~/.local/bin/retroplayer update

## Taste and rules he has set
- Physical authenticity; each player keeps its era and identity; no regressions; fix causes, not symptoms.
- He spots gradient banding instantly: every wide or faint gradient must be dithered (see `dithDef` in engine.js),
  but only as much as that takes: more reads as speckle on dark metal.
- Lived-in must look like real ageing, never like old Photoshop filters: no speckle noise, no fingerprint rings,
  no blots. Wear goes where hands, dirt and light really reach. Subtle beats visible.
- Ask questions only when truly necessary, as separate clear questions; otherwise decide and say what you decided.
- Metric units only. Keep replies short and plain; no changelogs inside the app.
