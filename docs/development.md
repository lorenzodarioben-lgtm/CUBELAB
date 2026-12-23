# Development

Requires Node.js ≥ 22.3 (cubing.js needs `process.getBuiltinModule`).

```bash
npm install
npx playwright install chromium firefox webkit   # once, for the browser tests
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server on port 5317 |
| `npm run build` | Typecheck, create the production bundle, and generate its offline asset cache |
| `npm run preview` | Serve the production build on port 4317 |
| `npm run typecheck` | Strict TypeScript project build |
| `npm run lint` | ESLint (typescript-eslint and the React Compiler hook rules) |
| `npm test` | Vitest suite (real cubing.js scrambler and solver, nothing mocked) |
| `npm run test:e2e` | Playwright against the production build: Chromium desktop 1440×900, Chromium phone 390×844 (touch), Firefox and WebKit smoke. Builds and previews automatically |
| `npm run test:all` | Everything above, in order |
| `npm run screenshots` | Re-capture `artifacts/after/*.png` |
| `node scripts/capture-style-matrix.mjs` | Both cube styles side by side → `artifacts/styles/` |
| `node scripts/capture-style-previews.mjs` | Re-render the two Settings previews in `src/assets/cube-styles/` |
| `node scripts/capture-patterns.mjs` | Render the README's pattern gallery from the live site → `docs/media/patterns/` (needs Python with pillow) |
| `node scripts/render-audio-demo.mjs` | Render the turn-sound demonstration to `artifacts/audio/turn-demo.wav` |

The capture scripts need `npm run preview` running in another shell.

Every push to `main` and every pull request runs the typecheck, lint, unit tests and build on GitHub Actions
(`.github/workflows/ci.yml`). The browser tests need a GPU to be meaningful, so run those locally.

## The showcase video

The film in the README is recorded from the production build and edited in code:

```bash
node scripts/demo/record.mjs .tmp/film      # each scene, frame by frame, plus its sound
node scripts/demo/encode.mjs .tmp/film      # cut, captions, pointer → public/showcase.mp4
python scripts/demo/preview.py              # the animated WebP shown in the README (needs opencv-python and pillow)
```

`scripts/demo/scenes.mjs` is the script: it drives the real app with real input. While a scene records, the page's
clock only advances 1/60 s per captured frame, so the result is smooth on any machine. Turn sounds are rendered on the
same clock. Set `SHARP=1.3333` on `record.mjs` to capture at 1440p for a crisper 1080p film, or `EVERY=15` on `record.mjs` for a quick draft.
Encoding uses an installed Google Chrome. The site hosts the full film, because GitHub does not play video files this large.

## Loading and smoothness

- **Split by need.** The studio, the timer, three.js, cubing.js search and the sound bank are separate chunks. The page
  preloads only the ones its address needs (`vite.config.ts`).
- **three.js, without the unused parts.** `sceneElements.ts` registers just the elements the scenes use, which lets the
  bundler drop the rest.
- **Geometry off the main thread.** `pieceMesh.worker.ts` shapes the pieces while the page loads.
- **Shaders compiled ahead.** `lookPreparation.ts` compiles every program a look needs, in parallel, before showing it.
- **Shadows only when needed.** `contactShadow.ts` redraws the shadow map and the contact shadow only when something
  that casts one has moved, so orbiting and hovering reuse them.
- **Sound after the cube.** Decoding the recordings and opening an audio device wait until the cube is on screen.
- **Long-lived caching.** `vercel.json` marks hashed assets as immutable; the service worker fetches the offline copy
  once the studio has settled.
