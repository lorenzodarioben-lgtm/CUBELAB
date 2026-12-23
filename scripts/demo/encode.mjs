// Edits the recorded scenes into the README film: titles, captions, pointer, sound.
// Usage: node scripts/demo/encode.mjs <framesDir> [outFile.mp4]
//        --still <seconds>[,<seconds>…]   writes PNG frames instead, to check the edit
// Encoding uses the installed Google Chrome (its H.264 and AAC encoders); nothing is downloaded.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { writeMp4 } from './mp4.mjs';
import { film } from './scenes.mjs';

const args = process.argv.slice(2);
const stillAt = args.includes('--still') ? args.splice(args.indexOf('--still'), 2)[1].split(',').map(Number) : null;
const [frames, target = 'docs/media/cubelab-showcase.mp4'] = args;
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const FPS = 60;
const sharp = Number(process.env.SHARP ?? 1);
const quantizer = Number(process.env.QUANTIZER ?? 21);

const log = (name) => JSON.parse(readFileSync(join(frames, name, 'scene.json'), 'utf8'));
const plan = film
  .filter(([name]) => existsSync(join(frames, name, 'scene.json')))
  .map(([name, fade, beside]) => ({ name, fade: Math.round(fade * FPS), main: log(name), beside: beside && { name: beside, log: log(beside) } }));
const every = plan[0].main.every;

const files = {
  '/': [join(here, 'edit.html'), 'text/html'],
  '/edit.mjs': [join(here, 'edit.mjs'), 'text/javascript'],
  '/fonts/sans.woff2': [join(root, 'node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2'), 'font/woff2'],
  '/fonts/serif.woff2': [join(root, 'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2'), 'font/woff2'],
};
const server = createServer((request, response) => {
  const path = decodeURIComponent(request.url);
  if (path === '/plan.json') return void response.end(JSON.stringify({ plan, sharp, quantizer, every }));
  const frame = /^\/frames\/([\w-]+)\/([\w.]+)$/.exec(path);
  const [file, type] = files[path] ?? (frame ? [join(frames, frame[1], frame[2]), 'application/octet-stream'] : []);
  if (!file || !existsSync(file)) return void response.writeHead(404).end();
  response.setHeader('content-type', type);
  response.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
try {
  const open = async () => {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(e.message));
    page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.error(m.text()));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.filmReady);
    return page;
  };
  const page = await open();
  const { total, scenes } = await page.evaluate(() => ({ total: film.total, scenes: film.scenes }));
  if (stillAt) {
    for (const s of stillAt) writeFileSync(join(frames, `still-${s}.png`), Buffer.from(await page.evaluate((f) => film.still(f, 1920), Math.round(s * FPS)), 'base64'));
    console.log(scenes.map((s) => `${s.name} ${(s.start / FPS).toFixed(1)}`).join(', '), `— ${(total / FPS).toFixed(1)} s`);
  } else {
    // Every part starts on a key frame, so parts can be encoded in any order (PAGES at once, about 0.7 GB each)
    // and tried again. Each gets a fresh page: a long-lived one runs out of room for the frames it has fetched.
    const starts = Array.from({ length: Math.ceil(total / 240) }, (_, n) => n * 240);
    const parts = [];
    const encode = async (n, tries = 3) => {
      const worker = await open();
      try {
        return await worker.evaluate(([a, b]) => film.video(a, b), [starts[n], Math.min(total, starts[n] + 240)]);
      } catch (error) {
        if (tries === 1) throw error;
        console.log(`part ${n + 1} again: ${error.message.split('\n')[0]}`);
      } finally {
        await worker.close();
      }
      return encode(n, tries - 1);
    };
    let next = 0;
    const work = async () => {
      while (next < starts.length) {
        const n = next++;
        parts[n] = await encode(n);
        console.log(`part ${n + 1}/${starts.length}`);
      }
    };
    await Promise.all(Array.from({ length: Number(process.env.PAGES ?? 1) }, work));
    const first = parts[0];
    if (parts.some((p) => p.description !== first.description)) throw Error('The encoder changed its settings between parts.');
    const samples = parts.flatMap((p) => p.samples.map((s) => ({ data: Buffer.from(s.data, 'base64'), key: s.key })));
    const sound = await page.evaluate(() => film.sound());
    const colour = { primaries: 1, transfer: 1, matrix: { bt709: 1, smpte170m: 6, bt470bg: 5 }[first.colour?.matrix] ?? 1, full: !!first.colour?.fullRange };
    const mp4 = writeMp4([
      { kind: 'video', scale: 60000, duration: 1000, samples, description: Buffer.from(first.description, 'base64'), width: first.width, height: first.height, colour },
      { kind: 'audio', scale: 48000, duration: 1024, channels: 2, priming: Number(process.env.PRIMING ?? 0), samples: sound.samples.map((s) => ({ data: Buffer.from(s.data, 'base64') })), description: Buffer.from(sound.description, 'base64') },
    ]);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, mp4);
    console.log(`${target}: ${(total / FPS).toFixed(1)} s, ${first.width}×${first.height}, ${(mp4.length / 1e6).toFixed(1)} MB, sound peak ${sound.peak.toFixed(2)} ×${sound.gain.toFixed(2)}, colour ${JSON.stringify(first.colour)}`);
  }
} finally {
  await browser.close();
  server.close();
}
