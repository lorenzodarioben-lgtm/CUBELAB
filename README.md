<div align="center">

# CUBELAB

**The interactive cubing studio.** A photoreal 3×3 you can turn, scramble, time and solve in the browser,
<br>and a Speed Timer for the cube in your hands.

<a href="https://github.com/lorenzodarioben-lgtm/CUBELAB/actions/workflows/ci.yml"><img src="https://github.com/lorenzodarioben-lgtm/CUBELAB/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
<a href="tests"><img src="https://img.shields.io/badge/unit%20tests-486%20passing-0a9a48?logo=vitest&logoColor=white" alt="486 unit tests passing"></a>
<a href="tsconfig.app.json"><img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript strict"></a>
<a href="package.json"><img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19"></a>
<a href="package.json"><img src="https://img.shields.io/badge/three.js-r182-f26a1b?logo=threedotjs&logoColor=white" alt="three.js r182"></a>
<br>
<a href="https://cubelab-ten.vercel.app"><img src="https://img.shields.io/badge/live%20on-Vercel-111111?logo=vercel&logoColor=white" alt="Live on Vercel"></a>
<a href="docs/guide.md"><img src="https://img.shields.io/badge/PWA-works%20offline-5a0fc8?logo=pwa&logoColor=white" alt="Installable, works offline"></a>
<a href="#fast-and-private"><img src="https://img.shields.io/badge/tracking-none-0a9a48" alt="No accounts, no tracking"></a>
<a href="#speed-timer"><img src="https://img.shields.io/badge/events-15-f5c518" alt="15 events"></a>

<a href="https://cubelab-ten.vercel.app"><img src="https://img.shields.io/badge/%E2%96%B6%20%20Open%20the%20studio-0a9a48?style=for-the-badge" alt="Open the studio"></a>
<a href="https://cubelab-ten.vercel.app/#/timer"><img src="https://img.shields.io/badge/%E2%8F%B1%20%20Speed%20Timer-1259d1?style=for-the-badge" alt="Speed Timer"></a>
<a href="https://cubelab-ten.vercel.app/showcase.mp4"><img src="https://img.shields.io/badge/%F0%9F%8E%AC%20%20Watch%20the%20film-d01022?style=for-the-badge" alt="Watch the film"></a>

[User guide](docs/guide.md) · [Architecture](docs/architecture.md) · [Development](docs/development.md) · [Try a pattern](#try-a-pattern)

<a href="https://cubelab-ten.vercel.app/showcase.mp4"><img src="docs/media/cubelab-showcase.webp" alt="A one-minute tour of CUBELAB: turning the cube by hand, scrambling, auto solve, switching cube styles, the Speed Timer, guided scrambles, analytics and the phone layout" width="960"></a>

<sub><a href="https://cubelab-ten.vercel.app/showcase.mp4"><b>Watch in 1080p60, with the real turn sounds</b></a></sub>

<br>

<img src="docs/media/stickers.svg" alt="" width="960">

</div>

## Virtual Studio

| Feature | What it does |
| :-- | :-- |
| **Turn it like the real thing** | Drag any sticker and the layer follows your hand, then snaps home. Faces, M/E/S slices and whole-cube rotations all work by mouse, touch, keyboard or Move Pad. |
| **Orbit without limits** | Roll the cube over in any direction. There are no poles, and turns work the same from every angle. |
| **Two cubes** | Classic Stickered with raised tiles in a glossy black frame, or Modern Stickerless in moulded coloured plastic. Switch at any moment, even mid-solve. |
| **Real sound** | Friction, rattle and alignment clicks from recordings of a real cube, shaped by how fast each layer moves. |
| **Scramble and solve** | Random-state scrambles, plus a verified solution you can play, pause or step through. |
| **Timing** | The first turn starts the clock and the solving turn stops it, or use a Spacebar timer with inspection. |

| Classic Stickered | Modern Stickerless |
| :-: | :-: |
| ![Classic Stickered cube, scrambled](artifacts/styles/stickered/scrambled.png) | ![Modern Stickerless cube, scrambled](artifacts/styles/stickerless-v2/scrambled.png) |

## Try a pattern

A 3×3 has **43,252,003,274,489,856,000** positions. Here are six famous ones: click any of them to open it on the live cube.

<table>
<tr>
<td align="center"><a href="https://cubelab-ten.vercel.app/?scramble=U2%20D2%20F2%20B2%20L2%20R2"><img src="docs/media/patterns/checkerboard.webp" alt="Checkerboard pattern" width="240"><br><b>Checkerboard</b></a><br><sub><code>U2 D2 F2 B2 L2 R2</code></sub></td>
<td align="center"><a href="https://cubelab-ten.vercel.app/?scramble=U%20D%27%20R%20L%27%20F%20B%27%20U%20D%27"><img src="docs/media/patterns/six-spots.webp" alt="Six spots pattern" width="240"><br><b>Six spots</b></a><br><sub><code>U D' R L' F B' U D'</code></sub></td>
<td align="center"><a href="https://cubelab-ten.vercel.app/?scramble=U%20R2%20F%20B%20R%20B2%20R%20U2%20L%20B2%20R%20U%27%20D%27%20R2%20F%20R%27%20L%20B2%20U2%20F2"><img src="docs/media/patterns/superflip.webp" alt="Superflip pattern" width="240"><br><b>Superflip</b></a><br><sub><code>U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2</code></sub></td>
</tr>
<tr>
<td align="center"><a href="https://cubelab-ten.vercel.app/?scramble=F%20L%20F%20U%27%20R%20U%20F2%20L2%20U%27%20L%27%20B%20D%27%20B%27%20L2%20U"><img src="docs/media/patterns/cube-in-a-cube.webp" alt="Cube in a cube pattern" width="240"><br><b>Cube in a cube</b></a><br><sub><code>F L F U' R U F2 L2 U' L' B D' B' L2 U</code></sub></td>
<td align="center"><a href="https://cubelab-ten.vercel.app/?scramble=U%27%20L%27%20U%27%20F%27%20R2%20B%27%20R%20F%20U%20B2%20U%20B%27%20L%20U%27%20F%20U%20R%20F%27"><img src="docs/media/patterns/cube-in-a-cube-in-a-cube.webp" alt="Cube in a cube in a cube pattern" width="240"><br><b>Cube in a cube in a cube</b></a><br><sub><code>U' L' U' F' R2 B' R F U B2 U B' L U' F U R F'</code></sub></td>
<td align="center"><a href="https://cubelab-ten.vercel.app/?scramble=F2%20R%27%20B%27%20U%20R%27%20L%20F%27%20L%20F%27%20B%20D%27%20R%20B%20L2"><img src="docs/media/patterns/python.webp" alt="Python pattern" width="240"><br><b>Python</b></a><br><sub><code>F2 R' B' U R' L F' L F' B D' R B L2</code></sub></td>
</tr>
</table>

> [!TIP]
> The clock starts on your first turn. Solve it yourself, or press <kbd>A</kbd> and watch it solved for you.
> Any scramble can be shared this way: copy its link from the scramble panel.

<details>
<summary><b>Keyboard shortcuts</b></summary>
<br>

| Keys | Action |
| :-- | :-- |
| <kbd>U</kbd> <kbd>D</kbd> <kbd>L</kbd> <kbd>R</kbd> <kbd>F</kbd> <kbd>B</kbd> | Turn a face; hold <kbd>Shift</kbd> for the other way |
| <kbd>M</kbd> <kbd>E</kbd> <kbd>S</kbd> | Turn a middle slice |
| <kbd>X</kbd> <kbd>Y</kbd> <kbd>Z</kbd> | Rotate the whole cube |
| <kbd>N</kbd> · <kbd>A</kbd> | New Scramble · Auto Solve |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd> · <kbd>Ctrl</kbd> + <kbd>Y</kbd> | Undo · redo |
| <kbd>←</kbd> <kbd>↑</kbd> <kbd>↓</kbd> <kbd>→</kbd> · <kbd>C</kbd> | Turn the view · reset it |
| <kbd>`</kbd> · <kbd>?</kbd> | Zen mode · help |

The full list, including the speedcubing layout, is in the [user guide](docs/guide.md#move-pad-and-keyboard).

</details>

## Speed Timer

A full practice timer for physical puzzles, at [`/#/timer`](https://cubelab-ten.vercel.app/#/timer).

- **15 events**, from 2×2 to 7×7, plus one-handed, blindfolded, Pyraminx, Megaminx, Skewb, Square-1 and Clock
- **Follow scramble**: watch every scramble turn on a guide cube, at your own pace
- **Analytics**: trends, distributions, records and every average from Mo3 upwards
- **Training**: OLL, PLL and F2L drills, custom sequences and competition-style rounds
- **Your data**: JSON backup, CSV export, and imports from csTimer and Twisty Timer
- **Hardware**: experimental Stackmat and Bluetooth smart cube support

## Fast and private

- Runs entirely in your browser: no account and no tracking
- Works offline and installs as an app after the first visit
- Shaders, geometry and sound are prepared in the background, so the page stays responsive while it loads
- Draws only while something moves, so an idle cube costs almost nothing
- Falls back to a playable 2D net without WebGL, and respects reduced motion

## Run it locally

Requires Node.js 22.3 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5317. Tests, builds and the other scripts are covered in [Development](docs/development.md).

## Built with

React, TypeScript, three.js with React Three Fiber, [cubing.js](https://js.cubing.net/cubing/) for scrambles and solving,
Zustand and Vite. The cube, its lighting and its studio are modelled in code, with no 3D asset files.

<details>
<summary><b>How a turn travels through the app</b></summary>
<br>

```mermaid
flowchart LR
  input["Drag · touch · keys · Move Pad"] --> engine
  play["Scramble · Auto Solve"] --> engine
  engine["CubeEngine<br>one move at a time"] -->|turn finished| state["CubeState<br>exact, never drifts"]
  engine -->|motion| sound["Turn sounds"]
  state --> stage["three.js stage"]
  engine -->|motion| stage
  state --> timer["Timer and history"]
```

More in [Architecture](docs/architecture.md).

</details>

---

CUBELAB is a training tool. It is not affiliated with the World Cube Association, and its results are unofficial.
Turn sounds come from [CC0 recordings](src/assets/audio/README.md).

<div align="center">

<img src="docs/media/stickers.svg" alt="" width="960">

<sub><a href="#cubelab">Back to top ↑</a></sub>

</div>
