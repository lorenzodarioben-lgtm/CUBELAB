// Records the README showcase from the production build, frame by frame.
// Usage: npm run build && npm run preview (port 4317) in another shell, then:
//        node scripts/demo/record.mjs <framesDir> [scene...]   (all scenes by default)
//        node scripts/demo/encode.mjs <framesDir>
// The app's clock is stepped 1/60 s at a time, so slow machines still record a smooth film.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, devices } from '@playwright/test';
import { installClock } from './clock.mjs';
import { seedHistory } from './history.mjs';
import { scenes } from './scenes.mjs';

const BASE = process.env.CUBELAB_URL ?? 'http://localhost:4317/';
const FPS = 60;
const DT = 1000 / FPS;
const SHARP = Number(process.env.SHARP ?? 1); // 1.3333 captures at 1440p, for a crisper 1080p film
const PREVIEW = Number(process.env.EVERY ?? 1); // capture only every nth frame while editing scenes
const [out, ...only] = process.argv.slice(2);
if (!out) throw Error('Where should the frames go?');

const ease = { inOut: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), soft: (t) => t * t * (3 - 2 * t) };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

async function record(browser, name) {
  const scene = scenes[name];
  const dir = join(out, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const { width, height } = scene.viewport;
  const context = await browser.newContext({
    ...(scene.touch ? devices['Pixel 7'] : {}),
    viewport: scene.viewport,
    deviceScaleFactor: scene.scale * SHARP,
    serviceWorkers: 'block',
  });
  await context.addInitScript(installClock, { audioSeconds: 60 });
  await context.addInitScript(() => {
    Element.prototype.requestFullscreen = async () => undefined; // would undo the emulated screen size
  });
  await context.addInitScript((settings) => {
    localStorage.setItem('cubelab.gestureHintSeen', '1');
    if (settings && !localStorage.getItem('cubelab.settings')) localStorage.setItem('cubelab.settings', JSON.stringify({ v: 1, data: settings }));
  }, scene.settings);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await context.newCDPSession(page);

  await page.goto(BASE + (scene.path ?? ''));
  if (scene.history) {
    await page.waitForSelector('.st-net', { state: 'attached' });
    await page.evaluate(seedHistory);
    await page.reload();
  }
  if (scene.path?.startsWith('#/timer')) await page.waitForFunction(() => document.querySelector('.st-net svg') && !/Generating/.test(document.body.innerText));
  else await page.waitForFunction(() => document.querySelector('.stage')?.classList.contains('stage--ready') && !window.__CUBELAB__.lookPending(), null, { timeout: 90000 });
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  if (scene.css) await page.addStyleTag({ content: scene.css });
  await scene.before?.(page);
  await page.waitForTimeout(800);

  const log = { ...scene.viewport, layout: scene.layout, touch: !!scene.touch, frames: [], captions: [], title: null };
  let frame = 0;
  let mouse = [width * 0.62, height * 0.8];
  let shown = false;
  let down = false;
  let keys = [];
  let frozen = false;
  const start = async () => {
    if (frozen) return;
    frozen = true;
    await page.evaluate(() => window.__DEMO__.freeze());
  };

  async function tick(speed = 1) {
    await start();
    await page.evaluate((dt) => window.__DEMO__.step(dt), DT * speed);
    if (frame % PREVIEW === 0) {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 100, optimizeForSpeed: true, captureBeyondViewport: false, clip: { x: 0, y: 0, width, height, scale: scene.scale * SHARP } });
      writeFileSync(join(dir, `${String(frame / PREVIEW).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
    }
    keys = keys.filter((k) => k.until > frame);
    log.frames.push({ x: mouse[0], y: mouse[1], shown, down, keys: keys.map((k) => k.label) });
    frame++;
  }
  const input = async (kind, [x, y]) => {
    if (!scene.touch) {
      if (kind === 'move') await page.mouse.move(x, y);
      else await page.mouse[kind]();
      return;
    }
    if (kind === 'move' && !down) return;
    const type = { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[kind];
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: kind === 'up' ? [] : [{ x, y, id: 1 }] });
  };
  const at = async (point) => {
    mouse = point;
    await input('move', point);
  };
  const press = async (on) => {
    down = on;
    await input(on ? 'down' : 'up', mouse);
  };
  const count = (seconds) => Math.max(1, Math.round(seconds * FPS));

  const s = {
    page,
    caption: (title, text) => log.captions.push({ frame, title, text }),
    title: (title, text) => (log.title = { title, text }),
    keycap: (label, seconds) => keys.push({ label, until: frame + count(seconds) }),
    /** The timer reads READY after a shared scramble; a fresh cube is simply idle. */
    ready: () => page.waitForFunction(() => window.__CUBELAB__.idle()),
    cube: async (p) => {
      const { x, y } = await page.evaluate((q) => window.__CUBELAB__.project(q), p);
      return [x, y];
    },
    async wait(seconds, speed = 1) {
      for (let i = count(seconds); i > 0; i--) await tick(speed);
    },
    async key(code, label) {
      if (label) {
        keys = [];
        s.keycap(label, 0.45);
      }
      await start();
      await page.keyboard.press(code);
    },
    async move(x, y, seconds) {
      if (!shown) mouse = [x + 90, y + 130];
      shown = true;
      const from = mouse;
      const n = count(seconds);
      for (let i = 1; i <= n; i++) {
        await start();
        await at(mix(from, [x, y], ease.soft(i / n)));
        await tick();
      }
    },
    async click(locator, seconds = 0.5) {
      await start();
      const box = await locator.first().boundingBox();
      const point = [box.x + box.width / 2, box.y + box.height / 2];
      if (scene.touch) {
        mouse = point;
        shown = true;
        await s.wait(0.12);
        down = true;
        await locator.first().dispatchEvent('pointerdown');
        await s.wait(0.08);
        down = false;
        await locator.first().evaluate((el) => el.click());
      } else {
        await s.move(...point, seconds);
        await s.wait(0.08);
        await press(true);
        await s.wait(0.07);
        await press(false);
      }
      await s.wait(0.1);
      if (scene.touch) shown = false;
    },
    async press(point, seconds) {
      await start();
      mouse = point;
      shown = true;
      await press(true);
      await s.wait(seconds);
      await press(false);
      await s.wait(0.08);
      shown = false;
    },
    async drag(from, to, seconds, { ease: curve = 'soft' } = {}) {
      if (scene.touch) {
        await start();
        mouse = from;
        shown = true;
      } else await s.move(...from, 0.35);
      await press(true);
      const n = count(seconds);
      for (let i = 1; i <= n; i++) {
        await at(mix(from, to, ease[curve](i / n)));
        await tick();
      }
      await press(false);
      await s.wait(0.05);
      if (scene.touch) shown = false;
    },
    /** A slow, hidden background drag along a path. Returned as a step function for `together`. */
    orbit(path, seconds) {
      const n = count(seconds);
      let i = 0;
      const point = (t) => {
        const u = Math.min(0.99999, t) * (path.length - 1);
        return mix(path[Math.floor(u)], path[Math.floor(u) + 1], u % 1);
      };
      const step = async () => {
        if (i > n) return;
        if (i === 0) {
          await page.mouse.move(...path[0]);
          await page.mouse.down({ button: 'right' });
        }
        await page.mouse.move(...point(ease.soft(i / n)));
        if (i++ === n) await page.mouse.up({ button: 'right' });
      };
      const run = async () => {
        await start();
        while (i <= n) {
          await step();
          await tick();
        }
      };
      return Object.assign(run, { step, done: () => i > n });
    },
    /** Runs `action` while `motion` advances once per frame, then lets the motion finish. */
    async together(motion, action) {
      await start();
      const plain = s.wait;
      s.wait = async (seconds) => {
        for (let i = count(seconds); i > 0; i--) {
          await motion.step();
          await tick();
        }
      };
      await action();
      s.wait = plain;
      await motion();
    },
    /** Keeps filming until the page agrees. */
    async until(check) {
      for (let i = 0; i < 60 * FPS; i++) {
        if (await page.evaluate(check)) return;
        await tick();
      }
      throw Error(`${name}: waited too long for ${check}`);
    },
    /** Lets background loading finish off camera: real time passes, the film does not. */
    async settle(check) {
      for (let i = 0; i < 400; i++) {
        if (await page.evaluate(check)) return;
        await page.waitForTimeout(25);
        // Something may be waiting for a timer rather than a download.
        if (i % 8 === 7) await page.evaluate((dt) => window.__DEMO__.step(dt), DT);
      }
      throw Error(`${name}: never settled on ${check}`);
    },
    async scroll(distance, seconds) {
      const n = count(seconds);
      const box = await page.evaluateHandle(() => {
        const all = [...document.querySelectorAll('dialog[open], dialog[open] *')];
        return all.find((el) => el.scrollHeight > el.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(el).overflowY));
      });
      for (let i = 1; i <= n; i++) {
        await box.evaluate((el, top) => el && (el.scrollTop = top), distance * ease.inOut(i / n));
        await tick();
      }
    },
  };

  const began = Date.now();
  try {
    await scene.run(s);
  } catch (error) {
    await page.screenshot({ path: join(out, `${name}-error.png`) }).catch(() => undefined);
    throw error;
  }
  const pcm = await page.evaluate(() => window.__DEMO__.audio());
  writeFileSync(join(dir, 'audio.pcm'), Buffer.from(pcm, 'base64'));
  writeFileSync(join(dir, 'scene.json'), JSON.stringify({ ...log, every: PREVIEW }));
  await context.close();
  console.log(`${name}: ${(frame / FPS).toFixed(1)} s, ${((Date.now() - began) / frame).toFixed(0)} ms per frame${errors.length ? ` — ${errors.join('; ')}` : ''}`);
}

const args = process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const browser = await chromium.launch({ args });
try {
  for (const name of only.length ? only : Object.keys(scenes)) await record(browser, name);
} finally {
  await browser.close();
}
