<div align="center">

# CUBELAB

**The interactive cubing studio.** A photoreal 3×3 you can turn, scramble, time and solve in the browser,
<br>and a Speed Timer for the cube in your hands.

**[Open CUBELAB](https://cubelab-ten.vercel.app)** · [User guide](docs/guide.md) · [Architecture](docs/architecture.md) · [Development](docs/development.md)

<br>

<a href="https://cubelab-ten.vercel.app/showcase.mp4"><img src="docs/media/cubelab-showcase.webp" alt="A one-minute tour of CUBELAB: turning the cube by hand, scrambling, auto solve, switching cube styles, the Speed Timer, guided scrambles, analytics and the phone layout" width="960"></a>

<sub><a href="https://cubelab-ten.vercel.app/showcase.mp4"><b>Watch in 1080p60, with the real turn sounds</b></a></sub>

</div>

## Virtual Studio

| | |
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

CUBELAB is a training tool. It is not affiliated with the World Cube Association, and its results are unofficial.
Turn sounds come from [CC0 recordings](src/assets/audio/README.md).
