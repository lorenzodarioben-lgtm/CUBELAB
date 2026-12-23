// Renders the pattern gallery in the README: each famous pattern, as its shared link opens it.
// Usage: node scripts/capture-patterns.mjs   (CUBELAB_URL picks the site to capture; needs Python with Pillow for WebP)
// Writes docs/media/patterns/*.webp.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from '@playwright/test';

const BASE = process.env.CUBELAB_URL ?? 'https://cubelab-ten.vercel.app/';
const OUT = 'docs/media/patterns';
const PATTERNS = {
  checkerboard: 'U2 D2 F2 B2 L2 R2',
  'six-spots': "U D' R L' F B' U D'",
  superflip: "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2",
  'cube-in-a-cube': "F L F U' R U F2 L2 U' L' B D' B' L2 U",
  'cube-in-a-cube-in-a-cube': "U' L' U' F' R2 B' R F U B2 U B' L U' F U R F'",
  python: "F2 R' B' U R' L F' L F' B D' R B L2",
};
const args = process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ args });
mkdirSync(OUT, { recursive: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
await context.addInitScript(() => {
  localStorage.setItem('cubelab.gestureHintSeen', '1');
  localStorage.setItem('cubelab.settings', JSON.stringify({ v: 1, data: { cubeStyle: 'stickered', scrambleStyle: 'instant', quality: 'high' } }));
});
async function capture([name, moves]) {
  const page = await context.newPage();
  await page.goto(`${BASE}?scramble=${encodeURIComponent(moves)}`);
  await page.waitForFunction(() => window.__CUBELAB__?.timer().phase === 'ready' && !window.__CUBELAB__.lookPending?.(), null, { timeout: 60_000 });
  await page.waitForTimeout(800);
  const png = `${OUT}/${name}.png`;
  await page.screenshot({ path: png, clip: { x: 420, y: 150, width: 600, height: 600 } });
  execFileSync('python', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").resize((480, 480), Image.LANCZOS).save(sys.argv[2], quality=90, method=6)', png, png.replace('.png', '.webp')]);
  rmSync(png);
  await page.close();
  console.log(name);
}
// Two pages at a time: enough to halve the wait without starving either.
const queue = Object.entries(PATTERNS);
const work = async () => {
  for (let next = queue.shift(); next; next = queue.shift()) await capture(next);
};
await Promise.all([work(), work()]);
await browser.close();
