# Retro Player 4.12: design audit and plan for version 5

Written in December 2026 by an independent auditor (an agent that had no part in the work and was told none of our opinions). **Not built yet: the owner decides.**

## Checked afterwards, in the real player and the code
- Confirmed: A1 to A6, B1, B3 and all the evidence pictures.
- **B2 is smaller than described.** The needle does start with the press, while the door still closes, but gently: it has moved about 7.5 degrees when the
  door is shut 0.25 s later. "Already at -10 dB after 6 ms" comes from the slow-motion recording. Treat it as C.
- **B18:** do not make the large adaptor. It would cut the middle out of the album cover. Take the true 7-inch label with a small spindle hole.
- **B9:** white lettering on a lighter strip fails the contrast test soon (Bronze did so in 4.12). Even out the light first (B8), then go as far as 4.5 allows.
- B5, B19, B20, B21 and C11 are taste: show the owner both versions before building.
- "Small, medium, large" in the plan are the auditor's guesses for a person, not for us.
- The pictures named here are not in the repository. `player/tools/shoot.py` (stills) and `player/tools/slow.py` (motion, time slowed 12 times) make them again.

## How to read this

- **Severity.** A: wrong at a glance, or it breaks the illusion. B: a trained eye sees it. C: polish.
- **Coordinates** are pixels in the named picture, from its top left, as x, y or x, y, width, height. Medium, small and strip pictures have 3 px per drawing unit. Large pictures have 2.6 px per unit.
- **L\*** is lightness from 0 (black) to 100 (white). **S** is saturation from 0 to 1. **H** is the hue angle.
- **Scale.** A compact cassette on the medium decks is drawn at 5.16 px per mm, the Technix transport at 4.2 px per mm.
- **Pictures** are in `pic/`, motion frames in `motion/`. A motion name with a number (`ozaki_large_tune_08`) is that frame of the sequence.
- **Evidence** is in `out/ev_ID.png`, one for every A and B finding. Every crop carries the name of the picture it was cut from.
- **Code pointers** are to `repo/player/`. Line numbers are those of the audited copy.

**Count: 45 findings: 6 A, 25 B, 14 C.**

### Limits of the material

- Six lived-in 3D stills show the previous colour, because they were taken before the change had finished: `ozaki_medium_3d_silver_lived`, `ozaki_medium_3d_champagne_lived`, `vectonic_medium_3d_graphite_lived`, `lohr_medium_3d_stone_lived`, `lohr_medium_3d_anthracite_lived` (caught mid-fade) and `technix_medium_3d_titanium_lived`. `ozaki_small_3d_silver_lived` and `technix_large_3d_titanium_lived` do the same. I took all of these again except the small Ozaki, so its lived-in silver in 3D was not judged. The slow change itself is finding C9.
- Motion was photographed only in 3D and in each maker's first colour, about every 60 to 120 ms. Anything shorter than that could be missed.
- Meter levels, songs, playlists and covers are test data. I judged how they are drawn, not what they say.
- Historical statements (7-inch label sizes, display types, meter lamps) are general knowledge of the period, not measurements of a particular machine.

---

## 1. All findings

| ID | Sev. | Kind | Where | What is wrong |
|---|---|---|---|---|
| A1 | A | animation, physics | all makers, 3D | Keys do not visibly go down when pressed, and PLAY does not stay down |
| A2 | A | physics | Ozaki medium, 3D | The counter has lost its colon: "00 03" with an empty drum |
| A3 | A | colour | Ozaki Cobalt, 3D | Electric blue, almost twice as saturated as the 2D colour |
| A4 | A | colour, design | Technix strip, small and large, 2D | The strip ignores its colour; the metal frame is missing |
| A5 | A | animation | all large players | After tuning, the light jumps back to the old station |
| A6 | A | physics | cassettes in 3D | Label print is broken and stepped round the window |
| B1 | B | physics | the three cassette decks | The pinch roller presses the tape against nothing |
| B2 | B | animation | the three cassette decks | Meters show music while the door is still open |
| B3 | B | animation, physics | Lohr large | On pause the record stops with the needle in the groove |
| B4 | B | animation | Vectonic and Technix large | Station names slide smoothly through a fluorescent display |
| B5 | B | design, physics | several | Printed symbols and words change by themselves |
| B6 | B | colour | Ozaki, 3D | Lamps are flat lemon or blue-white discs; three different ambers |
| B7 | B | shade | Ozaki, 3D | Meter faces look like paper in daylight, not lit by a lamp |
| B8 | B | shade | 3D, wide players | Light falls off too much from left to right |
| B9 | B | colour | Technix Titanium, 3D | Too dark; close to Onyx |
| B10 | B | colour | Ozaki, 2D | Yellow-gold knobs; pale door frames on dark panels |
| B11 | B | shade | Vectonic Silver '84, 2D | White-to-black chrome on the transport keys |
| B12 | B | design | lived-in cassettes | Fingerprint smudge, water drops, white dashes |
| B13 | B | placement | cassette labels | Text runs into lines and label edges |
| B14 | B | design | most players | Long titles are cut through a letter |
| B15 | B | placement | Vectonic and Technix medium | Lamps sit nearer the wrong key, or midway |
| B16 | B | placement | Ozaki small | Volume knob jammed under the meter |
| B17 | B | placement | Lohr and Ozaki large | Tuning knobs crowd their neighbours and names |
| B18 | B | proportion | Lohr large | The record's label and centre fit no real record |
| B19 | B | design | large players | Full-colour photo inside a one-colour display |
| B20 | B | design | Ozaki, all sizes | Glowing smooth type that no 1978 device could show |
| B21 | B | design | Lohr small, large, strip | Smooth type in an LCD; two kinds of digits |
| B22 | B | shade, physics | feet, 3D | Flat 2D feet under a lit 3D body |
| B23 | B | design | Ozaki and Vectonic small | A door that cannot open; 3D has lost its grip |
| B24 | B | design | all large players | "RADIO" twice on one front |
| B25 | B | placement | Vectonic medium | Right half has four different edges |
| C1 | C | placement | Ozaki, Lohr, Vectonic medium | Right-hand column does not end on one line |
| C2 | C | placement | Technix medium | "16k" stands under the wrong band |
| C3 | C | placement | Technix medium and large | Loose alignments |
| C4 | C | placement | settings | Columns jump between tabs; empty space |
| C5 | C | design | settings, small and strip | Colours as words; pale ring on pale swatch |
| C6 | C | shade | settings, 3D | Metal-like bands on enamel; a strong band on Ozaki |
| C7 | C | shade | Lohr Anthracite, 2D | Pure white outlines |
| C8 | C | design | strips, some knobs | No maker's name; knobs without a name |
| C9 | C | animation | all | Colour change is slow and shows two labels at once |
| C10 | C | colour | Ozaki Champagne, 3D | Egg-yolk orange hubs |
| C11 | C | colour | cassettes | Brand print takes odd colours from the cover |
| C12 | C | placement | Lohr medium | Lid almost touches the meter |
| C13 | C | colour | Lohr, 3D | Size lamps green in 3D, white in 2D |
| C14 | C | shade, physics | small sizes, Lohr medium, dark lived-in | Holding pads over the shell; blotchy lower edge |

---

## 2. Severity A in detail

### A1. Keys do not go down in 3D
- **Kind:** animation, physics
- **Where:** all makers and all sizes in 3D. `motion/ozaki_medium_stop_00` against `_15`, `ozaki_medium_key-press_*`, `technix_large_key-press_00` to `_04`. Evidence `ev_A1.png`.
- **What is wrong:** With the tape running, Ozaki's PLAY stands exactly as high as when stopped. Its symbol does not move, its edges move 1 to 2 px at most, and the mean difference between the two states is 2.9 of 255. A pressed STOP differs by 4.4 of 255. On the large Technix the only visible change is that the white ▶ turns grey. In 2D a latched PLAY sits about 2 units (6 px) lower.
- **Cause:** 3D does have its own pressed picture (`k3` in `pressPart`, `runtime.js` 1320), pushed straight in, away from the viewer. Seen from the front, that is invisible. The "brightness .8" filter on the symbol is then all that remains.
- **Why it matters:** A latching key is the most physical thing on a cassette deck. This is the one place where 3D is less convincing than 2D.
- **Fix:**
  1. Move the pressed key picture and its symbol down together by the travel already set in `TRAVEL`: Ozaki 2.2 units, Vectonic 1.1, Lohr 0.9, Technix 1.3. A key already latched moves only 30 % of that when pressed again, as in 2D.
  2. Clip it at the lower edge of its recess, so that less of the front face shows.
  3. Add a contact shadow from the upper recess edge onto the key face: 1.5 to 2.5 units deep, 35 to 45 % black at the edge, fading to nothing.
  4. Darken the key face by 6 to 8 %. Remove `brightness(.8)` from the symbol: ink does not fade.
  5. Hold this state for PLAY and PAUSE while latched, and for the chosen button of the shuffle and repeat banks. Release with the existing `up` timing.
  - Model: 2D PLAY in `ozaki_medium_2d_silver_mint`, and piano keys of late 1970s decks.
  - Flush keys (Lohr, Technix) need the shadow more than the movement.

### A2. Ozaki's counter has no colon in 3D
- **Kind:** physics
- **Where:** Ozaki medium, 3D, all colours. `ozaki_medium_3d_*` at 1405, 125, 215, 85. Evidence `ev_A2.png`.
- **What is wrong:** 3D reads "00 03" with a blank block in the middle. On Gunmetal and Cobalt the block is a visibly lighter grey than the drums. 2D reads "00:03".
- **Why it matters:** It looks like a missing part and reads like a four-digit number with a gap.
- **Fix:** Print the colon on the fixed web between drums 2 and 3: two round dots 1.4 units across, 5 units apart, centred on the digits, in the digits' own cream. Colour the web like the drums, not lighter. The drums themselves are `drum0` to `drum3` (`engine.js` 1688). The web belongs to the still layer.

### A3. Ozaki Cobalt is electric blue in 3D
- **Kind:** colour
- **Where:** Ozaki Cobalt in 3D, all sizes. `ozaki_medium_3d_cobalt_mint` against `_2d_`. Evidence `ev_A3.png`.
- **What is wrong:**

| Place | 3D | 2D |
|---|---|---|
| Panel, left | #19325b, S .73 | #344459, S .42 |
| Panel, middle | #162d55, S .74 | #3b4b60, S .39 |
| Panel, right | #0f2141, S .77 | about S .40 |
| Door | #264370 | pale, see B10 |

- **Why it matters:** Coloured anodising of that time is greyish. This looks like a modern anodised phone case, and it is the loudest colour in the collection.
- **Fix:** In `studio.js` `DECK.silver.finish[3]`, change `face` from `[.026, .056, .125]` to about `[.045, .062, .095]` and `door` from `[.040, .080, .165]` to about `[.060, .080, .118]`. These are starting values. The target on the finished picture is S .40 to .45, H 212 to 216, L\* 27 to 31 in the middle of the panel. The small, large, strip and drawer entries inherit from this one: check each.

### A4. The Technix strip ignores its colour in 2D
- **Kind:** colour, design choice
- **Where:** `technix_strip_2d_*`, `technix_small_2d_*`, `technix_large_2d_*`. Evidence `ev_A4.png`.
- **What is wrong:**
  - The 2D strip is pixel-identical in Titanium, Champagne, Bronze and Onyx once the running time is left out (difference 0.0).
  - In 3D the strip, small and large players have a metal frame in the chosen colour. In 2D there is none.
  - The 2D strip has black keys and a blue bar lamp. The 3D strip has metal keys and a round green lamp.
  - The window keys on the 2D large player are black. In 3D they are metal.
- **Why it matters:** Choosing a colour does nothing visible. 2D and 3D are two different machines.
- **Fix:** Take 3D as the model. In 2D, draw the 1.5 to 2 unit frame round small, large and strip with the texture from `DAT_STRIP[colour].face.tex` (`engine.js` 2562). Draw the strip's play, skip and window keys with `DAT_STRIP[colour].key`. Replace the bar lamp by the same round green lamp, same place and size.

### A5. After tuning, the light jumps back to the old station
- **Kind:** animation
- **Where:** all four large players. `ozaki_large_tune_08` against `_10`, the same for Vectonic, Lohr and Technix. Evidence `ev_A5.png`.
- **What is wrong:** The dial reaches station 4 ("Late Night Drive") and lights it from 0.32 to 0.64 s. At 0.70 to 0.80 s the bright name, and on Vectonic and Technix the preset lamp too, jump back to station 3 while the needle stays on 4. This is still so at 1.12 s.
- **Cause:** `st.tuned = ST.mode === 'rest' ? tunedIndex() : nearest()` (`runtime.js` 759). At rest the dial asks what Spotify is playing, and the change of playlist is sent only 700 ms later (`scheduleTune`).
- **Why it matters:** For a moment the machine says two things at once. It looks broken every time the owner tunes.
- **Fix:** When the dial settles, remember the chosen station (`ST.pending`) with the time. While it is set, `st.tuned` is that station. Clear it when `tunedIndex()` equals it. If Spotify has not confirmed after 4 s, clear it and let the dial glide back to the station that is really playing. Optional: Vectonic's and Technix's preset lamp blinks at 2 Hz until confirmed, as a synthesizer tuner does before it locks.

### A6. Label print breaks round the cassette window in 3D
- **Kind:** physics
- **Where:** evidence `ev_A6.png`
  - `vectonic_medium_3d_silver84_mint` at 380, 300, 300, 140: the diagonal stripes step sideways beside the window.
  - The same picture at 75, 310, 200, 90: the ruled line has a notch and the window frame a stair-step.
  - `lohr_medium_3d_doveblue_mint` at 825 to 878 and 1043 to 1097, y ≈ 236: loose white fragments above the window.
  - `lohr_medium_3d_anthracite_mint` at y ≈ 238 and 339: the white lines are broken into pieces.
- **What is wrong:** Lines that are straight on the 2D label are offset by 1 to 4 px in patches. Probable cause: the print is shifted according to depth, and the pixels round the opening take the depth of the opening's edge instead of the label's.
- **Why it matters:** Print on paper cannot step. The label is what one looks at most.
- **Fix:** Treat the label as one flat surface with one depth for the whole print. Cut the opening out afterwards with its own outline. Shift only what lies inside the opening (tape, hubs). Smooth the cut edge by 1 px.
- **Test:** a ruled line and a diagonal through the window stay straight to within 0.5 px in all twelve tapes.

---

## 3. Severity B in detail

### B1. The pinch roller presses the tape against nothing
- **Kind:** physics
- **Where:** Ozaki, Vectonic and Lohr medium, 2D and 3D. `vectonic_medium_3d_graphite_mint` at 380, 440, 160, 130; `lohr_medium_3d_stone_mint` at 960, 410, 160, 90; `ozaki_medium_2d_cobalt_mint` at 400, 450, 160, 110. Evidence `ev_B1.png`.
- **What is wrong:** While playing, the top of the roller reaches the tape, but the near side of the capstan is about 18 px (3.5 mm) further up, and its centre about 22 px (4.4 mm). The tape is pinched against air. The 2D roller is also drawn as an upright barrel with a vertical highlight. 3D draws it correctly as a disc seen end-on.
- **Why it matters:** This contact is what moves the tape. Anyone who has opened a deck sees the gap.
- **Fix:**
  - Engaged, the roller moves 6 units (18 px) further up and passes behind the edge of the shell. The tape follows and lies between roller and capstan. The heads stay where they are.
  - Places in `3d/cassette.py`: capstan 64.2, 56.6 (line 16); roller 64.2, hz+.6 (line 94). Make the roller a part of its own, so that it can travel separately from the heads.
  - In the engine, the tape's path when up (`NIP_UP`, `engine.js` 1194) gets its highest point at x 64.2, touching the capstan's lower side.
  - In 2D, draw the roller as in 3D: black rubber disc 7.4 mm across, steel centre 3.8 mm, axle 1.6 mm.

### B2. Meters show music while the door is open
- **Kind:** animation
- **Where:** `ozaki_medium_load-and-play_00`, `vectonic_medium_load-and-play_00`, `lohr_medium_load-and-play_00`. Evidence `ev_B2.png`.
- **What is wrong:** 6 to 9 ms after the press the door still stands 21 to 27° open and the heads are down. The meters already read about −10 dB (Ozaki), −7 to −9 dB (Vectonic) and −15 dB (Lohr). The Technix waits correctly.
- **Why it matters:** The transport sequence is excellent. The meters contradict it.
- **Fix:** In `frameMeters` (`runtime.js` 1657) use the level only when the door is shut and the heads are up, about 0.30 to 0.45 s after the press. Until then the needles rest and the bars are dark. Then let them rise with their normal ballistics. Best of all, start Spotify at that same moment, so that ear and eye agree.

### B3. On pause the record stops with the needle in the groove
- **Kind:** animation, physics
- **Where:** `lohr_large_pause_00` to `_12`, `lohr_large_skip_*`. Evidence `ev_B3.png`.
- **What is wrong:** The record runs down in about 1 s and stands still with the arm still on it. The arm and head do not change by a single pixel in 1.44 s. The sound of the needle lifting is played all the same (`needleUp`, `runtime.js` 1497). On a skip, too, nothing moves for the first 0.96 s. After that only the shadow shifts.
- **Why it matters:** The machine is heard lifting its arm and seen not doing it. A needle resting on a stopped record is the one thing a record player's owner never does.
- **Fix:** One visible "arm up" state, used for pause, skip and tuning:
  - The head and the front half of the arm grow by 3 % and move 2 units up and left. The shadow moves 5 units down and right and becomes softer (blur ×2, 60 % as dark).
  - 250 ms up, 450 ms down, eased.
  - Pause: arm up at once, then the record runs down. Play: the record starts, and the arm comes down 0.5 s later.
  - The existing shadow heights (`high: up ? 6 : 3.4`, `engine.js` 1824) are the place to start: draw the "up" state on pause as well, and in the same frame as the press.

### B4. Station names slide through a fluorescent display
- **Kind:** animation
- **Where:** `vectonic_large_tune_00` to `_04`, `technix_large_tune_00` to `_04`. Evidence `ev_B4.png`.
- **What is wrong:** Names, dots and numbers glide smoothly under the fixed bracket. At 0.16 s the bracket's line runs through "WARP CLASSICS" and "LATE NIGHT DRIVE".
- **Why it matters:** A fluorescent display has fixed segments. They can only switch on and off. A sliding scale belongs to Ozaki's glass dial, where it is right.
- **Fix:** Keep the bracket and three fixed name fields. When tuning, the names switch from field to field: old name off for 60 ms, new one on, with the usual 80 to 120 ms afterglow. The row of dots stands still. A single brighter dot runs along it one step at a time, at most 12 steps a second. The stations' positions while dragging stay as they are inside, only the drawing snaps.

### B5. Printed symbols and words change by themselves
- **Kind:** design choice, physics
- **Where:** evidence `ev_B5.png`
  - Small players and strips of all makers: the printed ▶ becomes ❚❚.
  - Lohr medium at 1360, 440, 220, 240: beside each three-position slider stands one printed word that changes.
  - Heart key when liked: Ozaki's print turns orange. Technix's turns pale blue while its lamp lights amber.
- **Why it matters:** These are printed or engraved. Ink does not change.
- **Fix:**
  - One fixed legend ▶❚❚ (one symbol group, 8 to 12.5 units high as `rules.py` asks) on single play/pause keys, and a lamp or the display to show what runs.
  - Lohr sliders: three small fixed words under the three stops, "off on smart" and "off all one", 7 units high, no other word.
  - Heart: the ink stays the colour of the other symbols, outline only. A lamp above the key lights. Ozaki has no lamp there: use the small dot lamp from its shuffle bank. Lohr: a small orange dot.

### B6. Ozaki's lamps in 3D
- **Kind:** colour
- **Where:** `ozaki_medium_3d_*` and `_2d_*` at 1410, 250, 190, 110. Evidence `ev_B6.png`.
- **What is wrong:**

| | 3D | 2D |
|---|---|---|
| Silver lamp | #f1d772, H 47, flat disc | #ffac4c, H 32, bright centre and glow |
| Cobalt lamp | #f1e3ad, S .28 | amber |
| Gunmetal lamp | #dbe9f1, blue-white | PLAY lamp cream, the small dots blue |

  The display beside it is rgb 255, 203, 141 and the settings' accent #e0771f. That makes three ambers on one machine.
- **Why it matters:** Blue-white is a white LED. White LEDs did not exist in 1978. A flat disc without a hot centre looks like a sticker.
- **Fix:** One amber for lamp, display and accent: H 32 to 35, base #ffac4c. The lens: centre #ffe2b0 over 35 % of its width, amber body, edge 25 % darker, small glow of 3 to 4 units on the metal at 20 to 25 %. Gunmetal: the same amber, or a warm white bulb #ffe6bf, never blue. The dots in the shuffle and repeat banks and the size keys follow.

### B7. Ozaki's meter faces are not lit
- **Kind:** shade
- **Where:** `ozaki_medium_3d_*` against `_2d_*` at 755, 115, 625, 215. Evidence `ev_B7.png`.
- **What is wrong:** In 3D the faces are nearly white paper: Silver #ece1cb (S .14), Gunmetal #f0ede7 (S .04), Cobalt #f2ecde (S .08). The 2D face is #eed0a4 (S .31) and darkens towards the edges (upper corner L\* 37 against 85 in the middle; in 3D 74 against 90).
- **Why it matters:** The two glowing meters are Ozaki's face. 2D has the mood, 3D has lost it.
- **Fix:** In 3D aim for S .26 to .32 and H 34 to 38 in the middle, brightest just below the scale's arc, falling to L\* 50 to 55 in the upper corners. Gunmetal: S .16 to .20, a little cooler. The scale's lettering must keep a contrast of at least 4.5. `card: 4.6` in `DECK.silver` (`studio.js` 28) sets the face's brightness: lower it and tint it. Only when the lamps are on: with the power off, the plain paper is right.

### B8. Light falls off too much from left to right
- **Kind:** shade
- **Where:** 3D. Evidence `ev_B8.png`.

| Picture | Measured at | 3D, bright side L\* | 3D, right L\* | 2D, whole range |
|---|---|---|---|---|
| `vectonic_large_3d_mocha_mint`, key faces | y 402, x 60 and 1610 | 46 | 22 | 14 to 15 |
| `vectonic_large_3d_silver84_mint`, key faces | same | 35 | 13 | 14 to 15 |
| `technix_medium_3d_bronze_mint`, strip | y 735, x 440 and 1590 | 43 | 20 | 36 to 41 |
| `technix_medium_3d_champagne_mint`, strip | same | 76 | 49 | 61 to 66 |
| `ozaki_medium_3d_silver_mint`, panel | same | 75 | 46 | 58 to 68 |
| `ozaki_medium_3d_gunmetal_mint`, panel | same | 31 | 13 | 25 to 32 |
| `ozaki_medium_3d_cobalt_mint`, panel | same | 28 | 10 | 24 to 31 |

- **Why it matters:** Some fall-off is what makes it real. Here keys of one row look like keys of two materials: grey rubber on the left, black on the right.
- **Fix:** Limit the difference across the whole width to 8 to 10 L\* on the panel and 6 to 8 on a row of keys. A broad correction in `studio.js` is enough: multiply the main lamp's picture by a smooth horizontal ramp per player and size (dithered). No new render. The highlights keep their place.

### B9. Technix Titanium is too dark in 3D
- **Kind:** colour
- **Where:** `technix_medium_3d_titanium_mint`, `technix_large_3d_titanium_mint`. Evidence `ev_B9.png`.
- **What is wrong:** Middle of the medium strip (y 600, x 1010 to 1240): L\* 32 to 34 in 3D against 44 to 45 in 2D. Large: 30 to 37 against about 40. Onyx has drifted too: 8 to 11 in 3D, 23 to 25 in 2D, so 3D Titanium is only about 10 L\* lighter than 2D Onyx.
- **Why it matters:** Titanium is the first colour one sees. At this darkness it reads as a second black.
- **Fix:** `DECK.dat.finish[0]` in `studio.js`: raise `face` from `[.112, .115, .122]` to about `[.185, .188, .195]`, `key` and `btn` in proportion (×1.6). Target L\* 42 to 45 at that place, a trace warmer than Ozaki Silver. In 2D, bring Onyx down to L\* 14 to 16.

### B10. Ozaki's knobs and doors in 2D
- **Kind:** colour
- **Where:** `ozaki_medium_2d_champagne_mint` at 1370, 370, 270, 270, also small and large; `ozaki_medium_2d_cobalt_mint` and `_gunmetal_mint` at 40, 110, 720, 490. Evidence `ev_B10.png`.
- **What is wrong:** Champagne's knob is yellow gold #a48a56 (S .48) on a panel of S .13 to .15. Cobalt's door frame is baby blue #8a9aad, L\* 63 on a panel of L\* 28. Gunmetal's door frame is L\* 62 on a panel of L\* 30.
- **Why it matters:** The knob looks like brass from another shop. The pale frames shout louder than the cassette.
- **Fix:** Knob: S .20 to .24, at most 6 L\* darker than the panel (3D is right). Door frames: panel hue, at most 10 to 12 L\* lighter than the panel, with a 1 unit bright edge.

### B11. Chrome-like keys on Vectonic Silver '84 in 2D
- **Kind:** shade
- **Where:** `vectonic_medium_2d_silver84_mint` at 690, 470, 940, 125, also small, large and strip. Evidence `ev_B11.png`.
- **What is wrong:** The transport keys run from almost white at the top to black at the bottom. The row below them is plain flat black.
- **Why it matters:** The owner dislikes mirror-like surfaces. These are moulded plastic keys, and the 3D version shows them correctly.
- **Fix:** Use the same satin black as the lower row: face #26272a to #1a1b1d from top to bottom, a 0.5 unit light upper edge at 25 % white, no white band.

### B12. Lived-in cassettes look like a filter
- **Kind:** design choice
- **Where:** evidence `ev_B12.png`
  - `ozaki_medium_2d_champagne_lived` at 120, 180, 260, 120: pale ovals like water drops on the label's edge.
  - The same picture at 520, 410, 180, 130: a cloudy smudge right of the bridge (about 575, 455, on all makers) and a pale blob in the shell's corner.
  - `vectonic_medium_3d_mocha_lived` at 90, 180, 260, 180: white dashes, all of one length and brightness.
  - `technix_medium_2d_champagne_lived` at 230, 40, 340, 210: the same drops and dashes on a DAT.
- **Why it matters:** The owner has ruled out fingerprints, blots and speckle. The rest of the ageing (rubbed keys, dirt in corners) is good.
- **Fix:**
  - Remove the call to `fingerprint()` on the door (`engine.js` 555) and in the tape's wear.
  - Worn foil at the label's edge (`engine.js` 1480 and 2049, both ellipses): replace by three to five thin losses along the edge itself, 0.3 to 0.6 units deep, 2 to 6 long, irregular ends, in the colour of the shell beneath.
  - Scratches on clear shells: at most eight, lengths 3 to 25 units, all within 15° of the direction in which the tape slides into the deck, at 30 to 50 % of today's brightness, ends fading.
  - Corners: a fine matt rub along the edge, no blob.

### B13. Cramped text on cassette labels
- **Kind:** placement
- **Where:** `ozaki_medium_3d_champagne_mint` at 130, 190, 520, 130; `lohr_medium_3d_doveblue_mint` at 680, 130, 560, 130; Lohr's C60. Evidence `ev_B13.png`.
- **What is wrong:** On the gold SX 90 the "p" of "Aphex" stands in the blue line. On the Dove blue tape the title's capitals begin 3 px under the edge of the white field, with 20 px free below. The C60's text also sits high.
- **Why it matters:** A real label leaves air above the first line, and nobody writes into a printed rule.
- **Fix:** For every label field: free space above the capitals at least 0.45 of the capital height, and free space under the descenders at least 1.2 units to the next line or edge. SX 90: both lines up 1.5 units and the type 5 % smaller. Dove blue: both lines down 2.5 units. C60: down 1.5 units. Add this as a rule to `rules.py` for all tapes, with a title that has descenders.

### B14. Long titles are cut through a letter
- **Kind:** design choice
- **Where:** `ozaki_medium_skip_08` ("Teardrop (Long Version F" against the Ⓐ), `vectonic_medium_skip_09`, `ozaki_large_skip_08`, `technix_large_skip_09` ("REC(" against the spectrum), and Lohr. Evidence `ev_B14.png`.
- **What is wrong:** While the title stands still it is simply chopped off. The DAT's label does it right: "Teardrop (Long Version Recorded L…".
- **Fix:** Whenever a title is not moving, show it shortened with `fitCut` or `skinCut` (both exist, `engine.js` 568 and 2686). When it starts to scroll, change to the full text. On displays keep one character's width free before the next element. On labels, the text ends 2 units before the Ⓐ.

### B15. Lamps belong to the wrong key
- **Kind:** placement
- **Where:** `vectonic_medium_3d_graphite_mint` at 690, 640, 940, 90; `technix_medium_*` at 30, 670, 760, 70. Evidence `ev_B15.png`.
- **What is wrong:** Vectonic's second lamp (x 892 to 912) belongs to REPEAT but stands 4 px from SHUFFLE and 10 px from REPEAT. In 3D its slot touches SHUFFLE. Technix's lamps (x 57, 243, 429, 615) stand midway, 19 and 17 px.
- **Why it matters:** One cannot tell which key is on.
- **Fix:** Put each lamp above its own key, centred, 2.5 units clear of it, as the transport row already does. If the height is missing: inside the key at its left end, 3 units from the edge. The lamp slots are part of the 3D picture, so this needs a crop render.

### B16. Ozaki small: knob jammed under the meter
- **Kind:** placement
- **Where:** `ozaki_small_*` at 900, 60, 360, 340. Evidence `ev_B16.png`.
- **What is wrong:** The gap between knob and meter frame is 2.5 px (0.8 unit). The other gaps on this front are about 4 to 10 units. The knob has no scale and no name.
- **Fix:** In `FORMDEF.silverS` make the knob 20 % smaller and move it down and centre it in the free field, so that at least 6 units stay free on all sides. Add eleven scale marks, and "VOLUME" in 6.5 unit capitals beneath, if 5 units remain to the edge. Otherwise only the marks.

### B17. Crowded tuning knobs on the large players
- **Kind:** placement
- **Where:** `lohr_large_3d_*` at 1370, 330, 340, 260; `ozaki_large_3d_*` at 1230, 250, 470, 250. Evidence `ev_B17.png` (Ozaki in `ev_B16.png`).
- **What is wrong:** Lohr: "volume" stands 37 px under its knob, "tuning" 6 px under its own. The two knobs are about 15 px apart. Ozaki: the tuning knob is 5 to 7 px from the dial's frame and 17 px from its name.
- **Why it matters:** Lohr lives from even spacing. This is its only careless corner.
- **Fix:** Lohr: tuning knob 12 % smaller, both knobs on one centre line, at least 14 units apart, both names on one line at least 8 units below the larger knob. Ozaki: tuning knob down 5 units and 6 % smaller, at least 7 units to the dial's frame and 7 to the name. Places in `FORMDEF.bauhausL` and `silverL`.

### B18. The record matches no real record
- **Kind:** proportion
- **Where:** `lohr_large_*` at 30, 80, 680, 620. Evidence `ev_B18.png`.
- **What is wrong:** Label to disc is 251 to 565 px, .44. A 7-inch single has about .51, an LP .33. The white centre piece is 44 px, .175 of the label. A single's adaptor would be about .42, an LP's spindle hole .07. The label says 45 and the record turns at 45 rpm (measured 275° per second).
- **Why it matters:** The most accurate motion in the set drives a record of invented size.
- **Fix:** Make it a true 7-inch: disc stays 565 px, label 290 px, adaptor 121 px (38 mm of 90 mm) as a flat three-armed star, the spindle 23 px. One recorded band and a wide run-out instead of several bands. The arm's end position (song over) moves outwards with the label: check that the needle never reaches it. Cost: the cover on the label loses its middle. If the owner would miss that, use a solid-centre single with a 23 px spindle hole.

### B19. Full-colour photo in a one-colour display
- **Kind:** design choice
- **Where:** `vectonic_large_*`, `technix_large_*`, `ozaki_large_*`. Evidence `ev_B19.png`.
- **What is wrong:** A bright colour photograph sits inside the green fluorescent window, in the black glass and in the 1978 receiver's display, next to glowing text. Colour screens of this kind did not exist. On the Technix in 3D the dark outline runs only along the right and lower edge.
- **Why it matters:** It is the first thing the eye goes to, and it says "app".
- **Fix:** Treat the cover as a printed card in its own slot behind the glass, lit by a small lamp:
  - its own recess with a 1 unit frame, separated from the display by at least 6 units of panel or black glass
  - 75 % of today's brightness, 80 % of its saturation, white never above L\* 82, warm light from above with a fall-off of 15 L\*
  - an even, all-round dark edge on the Technix
  - a second choice, only for Vectonic and Technix: the cover as a one-colour dot raster in the display's own colour, 48 × 48 dots
  - I recommend the card for all three: it keeps the cover recognisable.

### B20. Ozaki's glowing type
- **Kind:** design choice
- **Where:** `ozaki_medium_3d_silver_mint` at 760, 330, 610, 70; `ozaki_small_3d_silver_mint` at 455, 130, 470, 160; the strip. Evidence `ev_B20.png`.
- **What is wrong:** Perfectly smooth glowing grotesque type in two weights. No device of 1978 could show it. On the medium the window is more than half empty.
- **Fix:** An orange plasma dot matrix, the period's real device for running text. 5 × 7 dots per letter, round dots, colour of B6, unlit dots just visible at 4 to 6 %. The dot font already exists for Vectonic: reuse it with round dots and more space. Medium: 24 characters in the present window. Small: two lines of 14 characters. Large: title and artist as dots, the dial's station names stay as they are, because they are printed on glass and lit from behind. That is right. Titles step one dot column at a time.

### B21. Lohr's LCD text
- **Kind:** design choice
- **Where:** `lohr_small_*` at 30, 455, 540, 170; `lohr_strip_*`; `lohr_large_*` at 790, 350, 580, 180. Evidence `ev_B21.png`.
- **What is wrong:** Title and artist are smooth proportional type in an LCD. The time is real seven-segment on medium and strip, but plain type on small and large. The strip shows both kinds in one glass.
- **Fix:** The time everywhere with `lcdTime`. Titles as LCD dot matrix with square dots: 5 × 7, dot gap 12 %, dark crystal, faint unlit dots, the shadow as today. Small letters stay possible and keep Lohr's quiet tone. If the owner finds dots too technical for Lohr, print the title on a paper strip behind a small window and leave only the time as LCD.

### B22. Feet are flat in 3D
- **Kind:** shade, physics
- **Where:** `ozaki_medium_3d_feet`, `lohr_medium_3d_feet`, and the others. Evidence `ev_B22.png`.
- **What is wrong:** In 3D the feet are the 2D drawings. Ozaki's left and right foot are the same picture (brightest L\* 85, average 79), while the panel above falls from 81 to 55. Lohr's plinth, meant to be dark and set back, runs from #302e2c to #615f5b (L\* 40), gets lighter towards the bottom, and its ends are cut off square.
- **Why it matters:** The body sits in the room, its feet do not. Lohr's floating effect needs a plinth that disappears.
- **Fix:** Now, without rendering: multiply each foot by the light at its own place on the body, put a 4 unit contact shadow at the top (50 % black fading out), and highest brightness L\* 62 left and 48 right for Ozaki. Lohr's plinth: #1c1b1a at the top to #262423 at the bottom, never lighter than L\* 15, ends rounded by 2 units and fading into the shadow. Later, with the renders of step 6: real feet, rendered per lamp.

### B23. The small doors
- **Kind:** design choice
- **Where:** `ozaki_small_3d_*` against `_2d_*` at 30, 120, 450, 320; `vectonic_small_*`. Evidence `ev_B23.png`.
- **What is wrong:** Ozaki's small door has a grip and hinges in 2D and neither in 3D. The door's finish differs between the two as well, on Vectonic too. The door never opens on the small players.
- **Fix:** 3D gets the grip and the two hinge pins of 2D. One finish for both: that of 3D. Let the door stay shut, but draw it as something that could open: a gap of 0.8 unit all round and the grip. An opening door on the small players would be a larger idea and is not needed.

### B24. "RADIO" twice
- **Kind:** design choice
- **Where:** all large players. `lohr_large_3d_stone_mint` at 790, 30, 920, 170. Evidence `ev_B24.png`.
- **What is wrong:** The key RADIO switches to the dial, and one of the dial's four bands is again called RADIO. On Lohr, "NOW" and "RADIO" are in capitals on a front that uses only small letters.
- **Fix:** Keys: "PLAYING" and "TUNER". Bands stay "playlists, albums, liked, radio". On Lohr "playing" and "tuner" in small letters. Check that the longer words fit their keys.

### B25. Vectonic medium: four edges
- **Kind:** placement
- **Where:** `vectonic_medium_*` at 670, 20, 990, 710. Evidence `ev_B25.png`.
- **What is wrong:** Display 708 to 1627. Transport recess begins at 695, 13 px further left. The volume recess ends at 1621, 6 px short.
- **Why it matters:** It is the owner's favourite. The front is a strict grid, and near misses read as mistakes.
- **Fix:** Recesses, display and lower row all begin at x 708 and end at 1627 (236 and 542.3 units). Transport recess: left edge +4.3 units. Volume recess: right edge +2 units. The keys share the difference evenly.

---

## 4. Severity C

| ID | Where | What and measurement | Fix |
|---|---|---|---|
| C1 | Ozaki, Lohr, Vectonic medium | Right edges differ. Ozaki 1584, 1605, 1626. Lohr 1584, 1557, 1536. Vectonic's window keys end at 1584, its lower row at 1620. | One right margin per player: Ozaki 1626, Lohr 1584, Vectonic 1627. Move the window keys, meter and counter to it. |
| C2 | Technix medium, spectrum | "16k" stands at x ≈ 1605 under the last band. The other labels step by 81 px. | Move it to x ≈ 1564. Leave the last band unnamed. |
| C3 | Technix medium and large | The word PLAY in the display floats at x ≈ 1343. The window keys (848 to 1278) align with nothing. Large: tabs begin at 422, title at 399; jog wheel centre 1544, volume centre 1620. | PLAY to the left edge of the time or right-aligned with "44.1K". Window keys end at the display's right edge. Tabs to 399. Jog wheel and volume on one axis. |
| C4 | Settings, all | SIZE and SPEAKERS boxes stand 4 to 5 px left of the others (1296 against 1301). The second column jumps from 1046 to 869 between tabs. About 110 px empty at the bottom, 150 px and more on small, and a strip tab almost empty. | One column grid for all tabs: labels, boxes and second column at fixed x. The drawer's height follows the tab that is open, changing over 180 ms, or the rows spread evenly. |
| C5 | Settings, small upright and strip | Player and screen are colour swatches, but the colour itself is a list of words. Lohr's selection ring is cream on cream. | Swatches for colours too, 14 units, named on hover. Ring 1.2 units in the player's accent, 1.5 units clear. |
| C6 | Settings, 3D | Lohr's enamel drawer has vertical bands like brushed metal (L\* 83, 89, 82). Ozaki's has one strong band (61, 84, 44). | Lohr: an even surface, at most 3 L\* difference, no bands. Ozaki: at most 12 L\* across. |
| C7 | Lohr Anthracite, 2D | Pure white outline and white edges on a dark body. | Edge #6b6866 at 60 %, no pure white. |
| C8 | Strips, Ozaki large, Technix large and small, Lohr small | No strip carries the maker's name. Ozaki's slider and Technix's jog wheel have no name. "DIGITAL AUDIO" on the Technix small is too small to read. Lohr small: the pause symbol is tiny on a 181 × 75 px key. | Name on every strip, 6.5 to 7 unit capitals at the left. "TAPE POSITION" and "TUNING" where missing. Smallest lettering 5.5 units or leave it out. Symbol 11 units. |
| C9 | All, 3D | After a change of colour with Lived-in, the old machine stays over 1 s, then both labels show through each other. | Prepare everything out of sight, then change in one 120 ms fade of the whole player. Within 150 ms of the click, let the pressed swatch show that it was understood. |
| C10 | Ozaki Champagne, 3D | Hubs egg-yolk orange (about #e0a850); brown-gold in 2D. | S −35 %, target about #b8935c. |
| C11 | Cassettes | Brand print takes its colour from the album cover (`inkFrom`, `engine.js` 1068). Results such as violet on the Mocha RS 90. | Fixed brand colours per tape, two or three chosen by hand. The cover may tint only the hand-written part or a sticker. |
| C12 | Lohr medium | The lid ends 7 px above the meter. | 18 px (6 units). Move the meter row down or make the lid 2 units shorter at each end. |
| C13 | Lohr, 3D | Lamps on the size keys green in 3D (52, 168, 96), white or cream in 2D. | One: a small orange dot, Lohr's only accent. |
| C14 | Small players and Lohr medium in 2D; dark lived-in players | The pads that hold the cassette cover about half of its notches (8 px over the shell). The dirt along the lower edge of Onyx and Graphite (y ≈ 730) is slightly blotchy. | Pads at most 3 px over the shell. Dirt as an even line, darkest in the corners, without cloud texture. |

---

## 5. What must not be lost

The cassette is true to scale (100.2 mm wide, hubs 42.25 mm apart), and so are the DAT transport and its 30 mm drum. The Technix loading sequence is the best motion in the set: drum up, tape round, roller last. The needles follow a true VU scale and move with the right weight. Vectonic's display has real afterglow and peak hold. Heads drop in about 0.1 s and return after 0.7 s on a skip. The record turns at 45 rpm, and the arm's geometry is right (about 14 mm overhang). Lohr medium is restrained in a way that is hard to reach. The brushed metal has no banding, the bronze reads as metal, and each maker has its own feet. Do not trade any of this for a fix below: take a picture set and a motion set before each step and compare.

---

## 6. Plan for version 5

Size: small is up to a day of work, medium a few days, large a week or more including renders. "Renders" means Blender pictures must be made anew.

The steps are ordered so that the visible faults go first and everything that needs a render comes together, after the owner has approved the new layouts in 2D. **Each deck is rendered once, not three times.**

### Step 1. Behaviour that contradicts itself
- **Cures:** A5, B2, B14, and the pause part of B3
- **Changes:** the tuned station stays lit; meters wait for the transport; ellipsis; the arm lifts on pause
- **Size:** small. No renders.
- **Depends on:** nothing
- **Done when:** in a tuning sequence taken every 50 ms, name, needle and lamp never disagree, even with Spotify answering after 3 s. In load-and-play no meter moves before the door is shut. No title ends in a cut letter in any size, with the long test title. In the pause sequence the head's shadow moves in the first frame after the press.
- **Risks:** Spotify never confirms (hence the 4 s limit). The meters' delay must not appear on an ordinary Play with the door already shut and the heads up.

### Step 2. Keys that move
- **Cures:** A1
- **Changes:** pressed keys shift down, are clipped, and get a recess shadow; latched keys stay down
- **Size:** medium. First without renders, using the existing pictures. Only if the front face looks wrong: a new pressed picture per deck, then in step 6.
- **Depends on:** nothing
- **Done when:** PLAY latched against released: symbol 6 px lower on Ozaki, 3 on Vectonic, 3 on Lohr, 4 on Technix at 3 px per unit, and the ink's colour unchanged. The owner can tell from a still which key is down.
- **Risks:** a gap opening above the key (fill with the recess's own dark); the floor canvas must lift and lay back the key's larger area; clicks must still land.

### Step 3. Colour and light in 3D
- **Cures:** A2, A3, B6, B7, B8, B9, C6, C10, C13, and the quick part of B22
- **Changes:** settings in `studio.js` and lamps in the engine
- **Size:** medium. No renders.
- **Depends on:** nothing. Do B8 first: it shifts all other measurements.
- **Done when:** the target values of each finding are met in all four sizes and the drawer; 2D and 3D of a colour differ by at most 8 L\* and .08 S in the middle of the panel; the contrast test passes; no banding in the new ramp at 200 %.
- **Risks:** banding from the horizontal correction (dither it). Finished pictures are kept on disk: start with a fresh profile, or the old ones appear.

### Step 4. 2D catches up with 3D
- **Cures:** A4, B10, B11, B12, C7, C14
- **Changes:** Technix frame and keys; knobs, doors and keys; ageing of the tapes
- **Size:** medium. No renders for 2D. B12 in 3D is a layer drawn over the picture: check it there too.
- **Depends on:** step 3, because 3D is the model
- **Done when:** four Technix strips are clearly four colours. Every lived-in tape at 300 % shows no oval, no cloud and no row of equal dashes.
- **Risks:** too little wear left. Lived-in must still be visible at normal size.

### Step 5. New layouts, first in 2D
- **Cures:** B13, B15, B16, B17, B18, B23, B24, B25, C1, C2, C3, C8, C12, and the words of B5
- **Changes:** places in `FORMDEF` and in the medium decks
- **Size:** medium for the drawing. **It makes renders necessary for every deck and size it touches:** Vectonic, Ozaki, Technix and Lohr medium; Ozaki and Vectonic small; Lohr, Ozaki and Technix large. The strips' names are print and need none.
- **Depends on:** the owner's yes to the 2D pictures, before any render
- **Done when:** a list of edges per player shows one left and one right margin (±1 px); gaps meet the values in the findings; `rules.py` holds the new rules for labels and lamps.
- **Risks:** hit areas and 3D zones (`DECK.zones`, `D3_KEY`) must move with the keys. The large record needs its arm angles worked out again.

### Step 6. Transport and render round
- **Cures:** A6, B1, the rest of B3, the rest of B22, and the 3D side of step 5
- **Changes:** the pinch roller becomes its own part with its own travel; the label is one flat surface; new pictures of all changed decks, record, arm and feet
- **Size:** large. Renders: tapes, all four medium decks, small and large ones from step 5, feet. The project's notes give 10 to 25 minutes per model on four cores, so allow about a day of machine time with repeats.
- **Depends on:** step 5 approved, step 2 decided (does the pressed picture need a new render?)
- **Done when:** roller, tape and capstan touch in the enlarged crop on all three decks; the straight-line test of A6 passes on all twelve tapes; left and right foot differ by the same amount as the panel above them; no colour of step 3 has shifted by more than 2 L\*.
- **Risks:** the largest step. Render one deck (Vectonic) completely, compare, then the others. The A6 cause is my reading of the pictures: prove it on one tape first. It may be curable in `studio.js` alone.

### Step 7. Displays of their time
- **Cures:** B4, B19, B20, B21, the lamp part of B5, C11
- **Changes:** fixed segments on Vectonic and Technix; plasma dots on Ozaki; LCD dots on Lohr; the cover as a lit card; fixed tape brands
- **Size:** large. Renders only for the card's recess on three large players: include it in step 6.
- **Depends on:** step 3 (the one amber). The recess must be decided in step 5.
- **Done when:** no smooth type appears in any display window; accents and long titles are readable in every size (contrast ≥ 4.5; Arabic falls back to smooth type rather than to empty boxes); nothing slides in a segment display.
- **Risks:** this is taste as much as correctness. Show the owner Ozaki medium and Lohr small in both versions before doing the rest. Dot matrix needs more width: titles shorten sooner.

### Step 8. Settings and changing
- **Cures:** C4, C5, C9
- **Size:** small to medium. No renders.
- **Depends on:** step 3, for the drawer's metal
- **Done when:** switching tabs moves nothing but the contents; a colour change shows one machine and then the other, never both labels.
- **Risks:** a drawer that changes height moves the feet (`--drh`) and the window.

### Two larger ideas, only because each cures several findings
1. **One source for 2D and 3D colour.** A3, B6, B7, B9, B10, B11, C10, C13 and A4 are one fault: the two modes are coloured separately and have drifted apart. Keep one table of target colours per finish, and a test that photographs both modes and compares them. Do this in step 3.
2. **One rule for what may change.** Print never changes, a lamp may, a segment display switches, a dial slides. B4, B5, B20 and B21 all break it. Write it into `CLAUDE.md` before step 7.

### If only three things are done
Steps 1, 2 and 3. They need no renders and cure four of the six A findings: A1, A2, A3 and A5. The Technix part of step 4 adds A4. Only A6 may have to wait for the render round.
