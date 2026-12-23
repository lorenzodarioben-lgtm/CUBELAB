# Architecture

How CUBELAB is built, and why. For the short version, see the [README](../README.md).

## Source layout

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

## One authoritative state

`CubeState` (`src/core/puzzle/cubeState.ts`) is a single immutable value holding two synchronised
views of the same cube: the cubing.js `KPattern` (canonical for solving, solved detection and scramble
checks) and one exact integer rotation matrix per cubie (stable ids; what the renderer draws). Both
advance only through `applyMove`, and `position = orientation · home` holds forever, so nothing drifts.
Facelets derived independently from each view are compared after every move in the tests.

Coordinates are fixed to the cube, matching three.js: **+X = R, +Y = U, +Z = F**. Each move family has
an axis, a layer (−1, 0, +1) and a clockwise sign: R/U/F and S turn negatively about +axis; L/D/B, M and
E positively.

## Slices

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

## The move pipeline

`CubeEngine` (`src/core/engine/cubeEngine.ts`) serializes every change — pointer twists, keys, Move
Pad, undo/redo, scramble and solver playback. A turn commits **exactly once, when its animation
completes**; an aborted animation needs no rollback. User turns ease out with a ~1.5 % mechanical snap;
playback uses a symmetric ease. The renderer rebuilds every cubie transform each frame from the
committed integer state plus the in-flight rotation, so nothing accumulates.

## The view

`OrbitRig` (`src/components/stage/orbitRig.ts`) is a quaternion trackball with no fixed up, so the view
can tumble through the poles. Drags rotate about the screen's own axes, so the cube follows the
pointer. The stage applies the view by turning the **cube** in front of a fixed studio camera, not by
flying the camera: the lights stay above, the shadow stays on the floor (lowered under a corner-down
cube), and reflections travel across the pieces as it turns. Hit-testing, projection and the rendered
facelet read-back all work in cube coordinates, so twists behave identically upside down.

## Rendering

Two cube styles share everything except the physical model (Settings → Cube style). Classic
Stickered is the default:

| | Classic Stickered (default) | Modern Stickerless (approved V2) |
| --- | --- | --- |
| Pieces | Glossy black moulded bodies with shaped stickers | Solid, gently pillowed coloured-plastic cubies with a finely refined Gloss centre cap |
| Colour | Raised vinyl-style coloured stickers, black borders | Moulded coloured plastic, controlled k2 studio reflections, realistic depth and near-field bounce |
| Signature | Black frame around each tile | Moulded internal scales, assembly grooves and consistent shading around turning-layer cuts |

| Classic Stickered (default) | Modern Stickerless (V2, default Stickerless renderer) |
| --- | --- |
| ![Classic Stickered](../artifacts/styles/stickered/scrambled.png) | ![Modern Stickerless](../artifacts/styles/stickerless-v2/scrambled.png) |

**Modern Stickerless now uses V2 automatically.** Select it normally in Settings: neither
`?stickerless=v2` nor any other renderer flag is needed. The former V1 implementation
is no longer selectable in the public UI or via its old URL flag. V2 uses the approved
Candidate Y geometry and the k2 lighting studio, with the minute centre-cap refinement,
coloured plastic all the way through, moulded scale grooves inside the corner pieces,
and seam shading that stays stable away from the real cuts while a layer turns.
Settings displays a capture of this exact renderer.

| v2 close-up | v2 mid-turn R | v2 on a phone (Auto → Medium) |
| --- | --- | --- |
| ![Stickerless v2 close-up](../artifacts/styles/stickerless-v2/macro.png) | ![Stickerless v2 with R mid-turn](../artifacts/styles/stickerless-v2/midturn-R.png) | ![Stickerless v2 on a phone](../artifacts/styles/stickerless-v2/mobile.png) |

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
shadows — no image assets. The stickerless materials reflect
their own map instead (`stickerlessEnvironment.ts`, the k2 studio), because glossy colour needs something to reflect;
the stickered cube uses the shared one. Mid-turn, both light the faces a turn exposes (charcoal
mechanism, honeycomb; a moulded track on the stickerless pieces). Render tiers: **high** (desktop: physical materials, finest meshes, soft
real-time shadows + contact shadow), **medium** (touch devices on Auto: same materials, lighter
meshes, no shadow passes), **low** (standard materials, coarser meshes). Frames are rendered on demand
only while something moves.

## Sound

Turning sounds use real Rubik's cube recordings ([source and CC0 licence](../src/assets/audio/README.md)):
plastic friction while a layer moves, quiet real contact ticks on fast turns, and a recorded alignment
click when the layer lands. The engine reports each turn's start (duration, angle, easing), drag motion and commit;
a pure planner (`turnPlanner.ts`) turns those into voices whose level and brightness follow the layer's
actual angular speed, and the Web Audio player (`sound.ts`) schedules them from an embedded sound bank
through a volume control and limiter. Double turns tick faintly at the half-way magnet, slices
are a shade darker, whole-cube rotations and camera moves are silent, a drag's friction follows your
finger and a cancelled drag springs back without a snap. On by default; Settings has volume and
Preview. The bank can be rebuilt with `node scripts/build-cube-samples.mjs`.

## Bundling cubing.js's worker

`vite.config.ts` keeps cubing.js's search worker free of app code: its shared modules form their own
chunk, Vite's DOM-based module-preload helper is off (its stub has a chunk to itself), and the worker entry keeps the stable name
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
