# CUBELAB

**The interactive cubing studio.** A photoreal 3×3×3: stickerless or stickered, face and M/E/S
slice turns, WCA-style random-state practice scrambles, timing, and move-by-move solve playback.
Virtual Studio opens by default. Its other simulated puzzles remain
[switched off](#other-puzzles-switched-off). Speed Timer supports 15 timed physical events independently.

Everything runs locally in the browser without accounts or remote tracking. Virtual Studio uses
`localStorage`. Speed Timer uses its own `cubelab.speed` IndexedDB database on the current origin.

The production site can be installed as a browser app. After its first online load, the production
bundle, puzzle definitions, fonts, audio, and scramble worker are cached for offline practice.

![Desktop studio](artifacts/after/desktop-1440-scrambled.png)

| Close-up | Mid-turn M slice | Phone |
| --- | --- | --- |
| ![Macro](artifacts/after/cube-macro.png) | ![M slice mid-turn](artifacts/after/cube-midturn-M.png) | ![Phone](artifacts/after/mobile-390-scrambled.png) |

The studio opens with Classic Stickered, shown above. Select Modern Stickerless in Settings for
the approved V2 renderer, featuring k2 studio lighting, refined centre caps and stable seams.
No URL parameter is needed (see [Rendering](#rendering)).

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

## Quick start

Requires Node.js ≥ 22.3 (cubing.js needs `process.getBuiltinModule`).

```bash
npm install
```

```bash
npm run dev          # http://localhost:5317
```

```bash
npm run build        # typecheck + production bundle in dist/
```

```bash
npm run preview      # serves dist/ at http://localhost:4317
```

```bash
npm test             # Vitest suite (real cubing.js scrambler and solver, nothing mocked)
```

```bash
npm run test:e2e     # Playwright against the production build (builds + previews automatically)
```

| Script                | Purpose                                                                         |
| --------------------- | ------------------------------------------------------------------------------- |
| `npm run dev`         | Vite dev server on port 5317                                                    |
| `npm run build`       | Typecheck, create the production bundle, and generate its offline asset cache  |
| `npm run preview`     | Serve the production build on port 4317                                         |
| `npm run typecheck`   | Strict TypeScript project build                                                 |
| `npm run lint`        | ESLint (typescript-eslint + React Compiler hook rules)                          |
| `npm test`            | Vitest suite                                                                    |
| `npm run test:e2e`    | Playwright: Chromium desktop 1440×900, Chromium phone 390×844 (touch), Firefox and WebKit smoke |
| `npm run test:all`    | Everything above, in order                                                      |
| `npm run screenshots` | Re-capture `artifacts/after/*.png` (needs `npm run preview` running)             |
| `node scripts/capture-style-matrix.mjs` | Classic Stickered and Modern Stickerless side by side → `artifacts/styles/` (needs preview) |
| `node scripts/capture-style-previews.mjs` | Re-render the two Settings previews (Classic and Modern Stickerless) in `src/assets/cube-styles/` (needs preview) |
| `node scripts/render-audio-demo.mjs` | Render the turn-sound demonstration to `artifacts/audio/turn-demo.wav` (needs preview) |

First Playwright run on a new machine: `npx playwright install chromium firefox webkit`.

## Using the studio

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

## Architecture

```
src/
  core/                      framework-free, unit-tested
    puzzle/      notation (9 families), integer geometry, 26-cubie model, facelets, KPattern bridge, CubeState
    engine/      CubeEngine: the single serialized move pipeline (queue, animation, drag preview, undo/redo)
    scramble/    random-state scrambles via cubing.js (lazy, web worker)
    solver/      centre homing + cubing.js two-phase solve + verification
    timing/      timer state machine (casual / spacebar / inspection, STM/HTM/QTM)
    stats/       WCA-style averages, time formatting, CSV export, and recent-times trends
    nxn/         exact N×N piece model, notation, scrambles, gestures, sessions, persistence, 2×2 solver
    shapes/      cubing.js puzzle definitions, event turns, sessions, persistence, verified solutions
    persistence/ versioned, validated localStorage (settings, history v2, cube snapshot)
    audio/       turn sounds: synthesis, event→sound planner, Web Audio player
  app/           Studio controller (vanilla Zustand store), UI store, actions, debug hooks
  components/    stage (R3F canvas, lighting, camera rig, pointer arbitration), cube (shared cubie
                 model, stickered + stickerless resources, piece SDF mesher, piece shader,
                 gestures, hover outline), NxN and shape studios, controls, panels, ui primitives
  assets/        cube-style previews rendered from the real models
  hooks/         keyboard, environment (visibility, reduced motion, fullscreen)
  styles/        tokens · base · layout · components
tests/
  unit/          puzzle, slices, rotations, engine, solver, timer, stats, persistence, gestures,
                 pieces (geometry), styles, audio, studio flows
  e2e/           studio, slices, rotations, cube styles, audio, stress, phone (touch), no-WebGL,
                 reduced motion, cross-browser smoke
```

### One authoritative state

`CubeState` (`src/core/puzzle/cubeState.ts`) is a single immutable value holding two synchronised
views of the same cube: the cubing.js `KPattern` (canonical for solving, solved detection and scramble
checks) and one exact integer rotation matrix per cubie (stable ids; what the renderer draws). Both
advance only through `applyMove`, and `position = orientation · home` holds forever, so nothing drifts.
Facelets derived independently from each view are compared after every move in the tests.

Coordinates are fixed to the cube, matching three.js: **+X = R, +Y = U, +Z = F**. Each move family has
an axis, a layer (−1, 0, +1) and a clockwise sign: R/U/F and S turn negatively about +axis; L/D/B, M and
E positively.

### Slices

A slice turns the lattice layer 0 about its axis: **8 visible cubies** (4 edges and 4 centres; the core
is implicit). Centres therefore move, exactly as on a physical cube, and the cubing.js `CENTERS` orbit
permutes with them. A pattern is legal when its centres form one of the 24 whole-cube rotations and
`parity(edges) ⊕ parity(corners) = parity(centres)`. Whole-cube rotations turn all 26 cubies and
reach the same 24 centre arrangements.

cubing.js's 3×3 solver ignores centres and solves relative to the home ones, so when centres are
displaced Auto Solve builds real-move candidates and plays the shortest: (a) up to three slice turns
that undo the state outright; (b) home the centres with the shortest slice sequence, then solve —
ends white-top, green-front; (c) solve in the orientation the cube is held — solve the rotated frame,
then relabel each face turn back (ρ·m·ρ⁻¹ is again a face turn) — so a cube re-gripped with `x2`
stays yellow-up. Ties go to the canonical orientation. Every solution is verified against the
captured state before it plays.

### The move pipeline

`CubeEngine` (`src/core/engine/cubeEngine.ts`) serializes every change — pointer twists, keys, Move
Pad, undo/redo, scramble and solver playback. A turn commits **exactly once, when its animation
completes**; an aborted animation needs no rollback. User turns ease out with a ~1.5 % mechanical snap;
playback uses a symmetric ease. The renderer rebuilds every cubie transform each frame from the
committed integer state plus the in-flight rotation, so nothing accumulates.

### The view

`OrbitRig` (`src/components/stage/orbitRig.ts`) is a quaternion trackball with no fixed up, so the view
can tumble through the poles. Drags rotate about the screen's own axes, so the cube follows the
pointer. The stage applies the view by turning the **cube** in front of a fixed studio camera, not by
flying the camera: the lights stay above, the shadow stays on the floor (lowered under a corner-down
cube), and reflections travel across the pieces as it turns. Hit-testing, projection and the rendered
facelet read-back all work in cube coordinates, so twists behave identically upside down.

### Rendering

Two cube styles share everything except the physical model (Settings → Cube style). Classic
Stickered is the default:

| | Classic Stickered (default) | Modern Stickerless (approved V2) |
| --- | --- | --- |
| Pieces | Glossy black moulded bodies with shaped stickers | Solid, gently pillowed coloured-plastic cubies with a finely refined Gloss centre cap |
| Colour | Raised vinyl-style coloured stickers, black borders | Moulded coloured plastic, controlled k2 studio reflections, realistic depth and near-field bounce |
| Signature | Black frame around each tile | Moulded internal scales, assembly grooves and consistent shading around turning-layer cuts |

| Classic Stickered (default) | Modern Stickerless (V2, default Stickerless renderer) |
| --- | --- |
| ![Classic Stickered](artifacts/styles/stickered/scrambled.png) | ![Modern Stickerless](artifacts/styles/stickerless-v2/scrambled.png) |

**Modern Stickerless now uses V2 automatically.** Select it normally in Settings: neither
`?stickerless=v2` nor any other renderer flag is needed. The former V1 implementation
is no longer selectable in the public UI or via its old URL flag. V2 uses the approved
Candidate Y geometry and the k2 lighting studio, with the minute centre-cap refinement,
coloured plastic all the way through, moulded scale grooves inside the corner pieces,
and seam shading that stays stable away from the real cuts while a layer turns.
Settings displays a capture of this exact renderer.

| v2 close-up | v2 mid-turn R | v2 on a phone (Auto → Medium) |
| --- | --- | --- |
| ![Stickerless v2 close-up](artifacts/styles/stickerless-v2/macro.png) | ![Stickerless v2 with R mid-turn](artifacts/styles/stickerless-v2/midturn-R.png) | ![Stickerless v2 on a phone](artifacts/styles/stickerless-v2/mobile.png) |

**One state, two models.** There is one puzzle state, one move engine and one set of 26 cubie
groups whose transforms the engine drives; a style only decides which meshes hang on those groups
(`CubeModel.tsx`). Switching is therefore instant and safe at any moment — mid-turn, during
inspection, a timed attempt or solver playback — and changes nothing else: not the cube, the timer,
the move log, undo/redo, the view or the history. Interaction is model-independent (twists hit-test
an analytic cube; facelet read-back uses style-independent anchors), so both styles behave
identically. `CubeVisuals` (`cubeResources.ts`) owns each style's GPU resources for the current tier
in the approved Gloss finish, creates them on first use, keeps them until the tier changes, and pre-warms the
hidden style's resources and shaders at idle so even the first switch is quick. The choice persists
with the other settings; settings saved before styles existed load as Classic Stickered, the default.

Both styles share the scene lighting: a small photographic studio (dark graded cyclorama,
overhead softbox, a strip box placed so the top face carries a half reflection, key and rim strips,
fill and bounce cards) built in code and prefiltered once with PMREM, plus a key light for soft
shadows — no image assets. The stickerless materials additionally reflect their own map of that
studio with soft reflector cards where their faces mirror (glossy colour needs something to reflect);
the stickered cube uses the shared one. Mid-turn, both light the faces a turn exposes (charcoal
mechanism, honeycomb; a moulded track on the stickerless pieces). Render tiers: **high** (desktop: physical materials, finest meshes, soft
real-time shadows + contact shadow), **medium** (touch devices on Auto: same materials, lighter
meshes, no shadow passes), **low** (standard materials, coarser meshes). Frames are rendered on demand
only while something moves.

### Sound

Turning sounds use real Rubik's cube recordings ([source and CC0 licence](src/assets/audio/README.md)):
plastic friction while a layer moves, quiet real contact ticks on fast turns, and a recorded alignment
click when the layer lands. The engine reports each turn's start (duration, angle, easing), drag motion and commit;
a pure planner (`turnPlanner.ts`) turns those into voices whose level and brightness follow the layer's
actual angular speed, and the Web Audio player (`sound.ts`) schedules them from an embedded sound bank
through a volume control and limiter. Double turns tick faintly at the half-way magnet, slices
are a shade darker, whole-cube rotations and camera moves are silent, a drag's friction follows your
finger and a cancelled drag springs back without a snap. On by default; Settings has volume and
Preview. The bank can be rebuilt with `node scripts/build-cube-samples.mjs`.

### Bundling cubing.js's worker

`vite.config.ts` keeps cubing.js's search worker free of app code: its shared modules form their own
chunk, Vite's DOM-based module-preload helper is off, and the worker entry keeps the stable name
`assets/search-worker-entry.js` that cubing.js resolves first (otherwise WebKit reports a script error
before cubing.js falls back).

## Debug / verification hooks

`window.__CUBELAB__` exposes read-only inspection (`facelets()`, `patternFacelets()`, `visualFacelets()`
read from the three.js scene graph, `project(point)`, `moveLog()`, `renderInfo()`, `renderedStyle()`,
`stickerlessRenderer()`, `camera()`, `timer()`, `solver()`, `audio()`, `renderAudioDemo()` …) used by the browser tests. Nothing on it can change state.

## Known limitations

See `CUBELAB_HANDOFF.md`. In short: wide moves are not part of the 3×3 notation;
the other puzzles are switched off, and 4×4–7×7 have no auto-solver even when on; the timer is a
training tool, not WCA-certified;
history is per-browser; touch was verified with
Chromium touch emulation (not physical devices); Firefox/WebKit are covered by a smoke test only.

Both public cube styles use their approved Gloss appearance exclusively. Legacy saved finish preferences are ignored during settings loading; other preferences, cube sessions and solve history are preserved.

### Mobile studio

Below 1100px, the timer, interactive cube, gesture controls and compact Scramble / Solve / Tools dock occupy separate layout regions. Landscape places the timer beside the cube. Tools opens a native, dismissible sheet containing the Move Pad, session notation/statistics and secondary actions (undo, redo, reset and Zen). Desktop retains its existing three-column layout.

In Spacebar timer mode, touch users tap the clock for inspection, hold until armed, then release to start. Solving stops the clock; tapping the running clock records a DNF. Timing uses the same state machine as the keyboard.

Auto quality on coarse pointers caps canvas DPR at 1.5 (Low: 1.25); explicit High retains DPR up to 2. Cube geometry, materials, k2 lighting and shader preparation are unchanged. This reduces the Auto canvas pixel budget without altering the approved Gloss finish.
