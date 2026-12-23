# User guide

Everything the studio and the timer can do. For the short version, see the [README](../README.md).

## Virtual Studio

### Turning the cube

- **Twist** — press a sticker and push it along its row or column. The layer under your finger follows
  the drag; release past ~25° (or flick) to commit, otherwise it springs back. A label beside the
  pointer shows the layer you have grabbed, and turns ivory with the exact move (`R`, `M'`, `S2`…) once
  releasing would commit it. With a mouse, a faint outline marks the sticker under the pointer.
- **Middle slices** — the middle row or column turns the middle layer:
  - on the front (or back) face, push the **middle column** up/down for **M**, the **middle row**
    sideways for **E**;
  - on the top, bottom or a side face, push the middle strip that runs between F and B for **S**.
  The centre sticker belongs to both strips, so the direction you drag decides. This works the same
  from any camera angle and with touch.
- **Orbit** — drag the empty background to turn the cube over in any direction, like rolling it in
  your hand: there are no poles, so keep dragging up or down and white ends up facing the floor.
  Right-drag, middle-drag or Shift/Alt/Ctrl-drag orbits from anywhere, including over the cube.
  **Zoom** with the wheel or a pinch (two fingers also orbit). `C` brings the view home.
- **Re-grip** — `X` `Y` `Z` (or the Move Pad's **Rotate** bank) rotate the whole cube as a real move:
  after `x2` yellow is on top and `U` turns it. Rotations count 0 turns, never start the clock, and are
  allowed during inspection.
- On touch screens a **Twist / Orbit** switch under the cube makes single-finger drags unambiguous.

### Move Pad and keyboard

The Move Pad has a **Faces / Slices / Rotate** switch: 18 face keys (`U D L R F B`, each clockwise,
`'`, `2`), 9 slice keys (`M E S`) or 9 rotation keys (`x y z`), so it stays compact.

| Keys                                         | Action                                                       |
| -------------------------------------------- | ------------------------------------------------------------ |
| `U D L R F B` · `M E S` (Faces layout)        | Turn clockwise; with `Shift` counter-clockwise               |
| `I K J F H G D E S L W O` (Speed layout)     | R R' U U' F F' L L' D D' B B' (qqTimer/csTimer style)         |
| `5/6` · `2/3` · `8/9` (Speed layout)          | M M' · E E' · S S'                                           |
| `X Y Z` (both layouts)                       | Whole-cube rotation; with `Shift` counter-clockwise          |
| `N` · `A`                                    | New Scramble · Auto Solve                                    |
| `P` · `,` `.`                                | Play/pause solution · step back/forward                      |
| `Ctrl+Z` · `Ctrl+Shift+Z` / `Ctrl+Y`         | Undo · redo                                                  |
| `Space`                                      | Spacebar timer: inspect / hold to arm / stop (DNF)           |
| Arrow keys · `C`                             | Turn the view (any direction) · reset the view               |
| `` ` `` · `?` · `Esc`                        | Zen mode · help · close / cancel                             |

Keys use `KeyboardEvent.code`, so they work on any keyboard layout. Shortcuts are ignored while
typing in a field or while a dialog is open. (`M` used to toggle the Move Pad; it is now the M slice.
Zen moved from `Z` to `` ` `` when `Z` became the z rotation.)

### Notation

`U D L R F B` turn the faces clockwise as seen looking at that face. **M** is the middle layer between
L and R and turns like **L**; **E** sits between U and D and turns like **D**; **S** sits between F and
B and turns like **F**. **x y z** rotate the whole cube like **R**, **U** and **F**. `'` is
counter-clockwise, `2` a half turn. Letters always name positions, as on a physical cube: after `x2`
the top layer is yellow and `U` turns it. Orbiting only changes your view, never a letter.

### Timer modes

- **Casual (default)** — after **New Scramble** the status reads READY. The clock starts on the
  commit of your first turn (face or slice) and stops on the commit of the turn that solves the cube.
- **Spacebar** — optional 15 s inspection, then hold `Space` (or press and hold the clock on touch
  screens) for 300 ms until it turns green, and release to start. Inspection thresholds mirror current
  WCA practice for training (< 15 s clean, ≥ 15 s `+2`, ≥ 17 s DNF) — not an official timer.

**Integrity:** undo/redo during an attempt saves it as *practice* (kept in history, excluded from PB
and averages). Auto Solve ends the attempt without recording it. Scramble playback and solver moves
never reach the timer as turns, and camera movement never touches the puzzle. A cube that is solved
but rotated as a whole (e.g. after `R M' L'`) counts as solved.

### Statistics

Best single, current ao5/ao12, best ao5 and session mean from clean solves only (WCA conventions:
`+2` applied, one best/one worst dropped, two DNFs make the average DNF). Turns are shown in **STM**
(any layer, any angle = 1); history also records **HTM** (a slice = 2) and **QTM** (a double = 2
quarters). The left column also shows a live **turn tape** of your moves since the last scramble.
History supports details, delete, clear-all and CSV export.

### Other features

Animated or instant scrambles (with skip), solver playback with Play/Pause, Step, Replay, Stop and
three speeds, Reset (confirms if it would discard a running attempt), camera reset, copy scramble and
share links (`?scramble=R%20M%27%20U`), Zen mode, two cube styles (Classic Stickered / Modern
Stickerless), sticker letters for colour-vision differences, render quality (auto/high/low), reduced motion, orbit sensitivity, optional
speedcube turning sounds with volume and preview (on by default; saved mute preferences are respected), and a 2D net fallback when WebGL is unavailable.

On phones, the timer and primary action dock leave the cube's stage clear. Auto Solve uses a compact
progress/summary strip and collapses on completion; Details opens the notation, replay, stepping and
saved playback-speed controls without interrupting playback. The dock remains the single Scramble action.

### Other puzzles (switched off)

The site offers the 3×3 only: the top bar has no puzzle selector, and a `?puzzle=` link opens the
3×3 and drops the parameter. The 2×2, 4×4–7×7, Pyraminx, Skewb and Megaminx studios stay in the code
(`src/core/nxn/`, `src/core/shapes/`, `src/components/nxn/`, `src/components/shapes/`). Their unit
tests still run; their browser tests are skipped while the studios are off. Setting
`EXPERIMENTAL_PUZZLES` to `true` in `src/core/features.ts` brings back the selector and the studios
described below.

With the studios on, the 3×3 keeps its solver, playback, styles, settings, and statistics. The
other sizes use a shared exact-piece model with rounded plastic caps, a dark internal mechanism,
animated turns, and a playable 2D net when WebGL is unavailable.

| Puzzle | Practice features |
| --- | --- |
| 2×2 | Event scramble, timer, undo/redo, local history, verified solution |
| 4×4–7×7 | Event scramble, outer and wide turns, timer, undo/redo, local history |
| Pyraminx | Event scramble, face and tip turns, timer, local history |
| Skewb | Event scramble, corner-axis turns, timer, local history |
| Megaminx | Event scramble, R/D double turns and U turns, timer, local history |

In these studios, tap a coloured face to turn it, drag a sticker along a row or column to turn
that layer, or use the face buttons and keyboard (`U R F D L B`; hold Shift for inverse). Drag the
background to orbit. For larger cubes, choose **Outer**, **Wide 2**, or **Wide 3** where available.
The first turn after a scramble starts the timer; solving stops it. Undo and redo mark an attempt
as practice, so it cannot become a clean best single. Results are stored separately for each size.
The **Find Solution** button on 2×2 verifies the returned algorithm against the physical model
before offering to apply it; applying it never creates a timed result.

Each of these puzzles accepts physical-cube times as well as on-screen solves. Its history includes
penalty corrections, deletion, a recent-times trend, best single, session mean, and the event's
ao5/ao12 or mo3 where applicable. CSV export makes results easy to analyse; JSON export/import
backs up the complete event history. The selected puzzle, scramble, and current position survive a
reload without starting a fresh timed attempt. Each studio has its own volume and sound preview;
turns use the same recorded speedcube sound as the 3×3.

Pyraminx, Skewb, and Megaminx have shape-specific turn buttons beside their 3D views. Their
turns and solved states use the corresponding puzzle definitions rather than cube geometry.

These are practice scrambles generated locally by cubing.js, not official competition scrambles.

### Mobile studio

Below 1100px, the timer, interactive cube, gesture controls and compact Scramble / Solve / Tools dock occupy separate layout regions. Landscape places the timer beside the cube. Tools opens a native, dismissible sheet containing the Move Pad, session notation/statistics and secondary actions (undo, redo, reset and Zen). Desktop retains its existing three-column layout.

In Spacebar timer mode, touch users tap the clock for inspection, hold until armed, then release to start. Solving stops the clock; tapping the running clock records a DNF. Timing uses the same state machine as the keyboard.

Auto quality on coarse pointers caps canvas DPR at 1.5 (Low: 1.25); explicit High retains DPR up to 2. Cube geometry, materials, k2 lighting and shader preparation are unchanged. This reduces the Auto canvas pixel budget without altering the approved Gloss finish.

## Speed Timer

Open `/#/timer` or use the header switch. A direct visit skips the virtual engine and WebGL renderer.
The optional interactive preview needs WebGL. Use a production build for offline practice and let
the service worker finish caching before disconnecting.

1. Choose an event and session, then scramble your physical puzzle. Select the notation for a larger preview.
2. Hold Space or press the timing surface until ready, then release. With inspection enabled, tap once first.
3. Use Enter or Split for intermediate phases. Press Space or touch down again to finish with the same input.
   Escape cancels the attempt. Switching tabs or losing focus also cancels it.
4. Use History to edit a result, assign penalties, or move solves to another session for that event.
   Select a current or best average in Analytics to see the included and excluded results.

For 3×3 events, choose **Follow scramble** and hold a solved cube with white on top and green facing you.
Playback starts after a two-second countdown. Adjust the speed from 0.5× to 2× while watching,
or pause to step forward, step back, or replay any move.
Directions are given looking straight at the turning face. Drag to inspect another angle or use
**Reset view** without interrupting playback. The guide uses its own Classic Stickered cube and
falls back to a step-by-step net without WebGL. It leaves Virtual Studio and your times untouched.

Beating a previous valid single in the same session and drill triggers a brief celebration.
Reduced motion keeps the personal best message and skips the particles.
Hover over a recent time or focus it with the keyboard to reveal delete, penalty, edit, and copy actions.
On a phone, tap a recent time or **Solve actions**. History also includes a delete button for each entry.
Find inspection under **Settings → Inspection** and keyboard shortcuts under **Settings → Timer**.
Use **Undo change** immediately after a mistake to restore the previous result.

Practice scoring follows the [WCA timed result conventions](https://www.worldcubeassociation.org/regulations/full/#9f).
All results are unofficial. Larger averages trim 5% at each end, rounded up. Case drills use inverse
setups from solved, with separate statistics. Competition practice saves a fixed sequence before the first attempt.

Use **Settings → Data** to export a JSON backup before clearing browser data. Append imports new solves
while keeping current settings. Replace restores the selected backup, including preferences and drills.
CSV is for analysis. The importer also accepts standard timed sessions in csTimer JSON and Twisty Timer backup text.
Unsupported event codes and malformed records reject the import before it can modify local data.

**Settings → Devices** offers experimental Stackmat audio and cubing.js Bluetooth connections.
Use the browser's default audio input for the Stackmat cable. Connect only on a secure origin or localhost.
External timers supply their own final time and do not measure inspection. Smart cubes record move events
during an explicitly timed attempt. Verify your hardware against its display before relying on it.
