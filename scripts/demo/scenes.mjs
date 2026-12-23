/** The showcase, scene by scene. Everything on screen is the real app, driven by real input. */

const studio = { settings: { quality: 'high', sound: true, soundVolume: 0.8, motion: 'full', turnSpeed: 'normal' } };
const window720 = { viewport: { width: 1280, height: 720 }, scale: 1.3, layout: 'window' };
// Title shots: the cube alone, filling the frame.
const full = { viewport: { width: 1440, height: 810 }, scale: 4 / 3, layout: 'full', css: '.panel-timer, .stage__tools, .zen-exit { opacity: 0 !important }' };
const phone = { viewport: { width: 390, height: 844 }, scale: 2.25, layout: 'phone', touch: true };

/** An alg typed on the keyboard, `gap` seconds apart: R -> r, R' -> Shift+R. */
async function type(s, alg, gap) {
  let n = 0;
  for (const move of alg.split(' ')) {
    const prime = move.endsWith("'");
    for (let i = 0; i < (move.endsWith('2') ? 2 : 1); i++) {
      await s.key(prime ? `Shift+${move[0]}` : move[0].toLowerCase(), move[0] + (prime ? "'" : ''));
      await s.wait(gap * [1, 0.82, 1.12, 0.94, 1.3][n++ % 5]); // hands are not metronomes
    }
  }
}

export const scenes = {
  open: {
    ...full,
    ...studio,
    async run(s) {
      await s.page.keyboard.press('Backquote');
      await s.ready();
      s.title('CUBELAB', 'The interactive cubing studio');
      const spin = s.orbit([[720, 760], [905, 745], [1060, 700], [1130, 640]], 4.6);
      await s.together(spin, async () => {
        await s.wait(1);
        for (const slice of ['m', 'm', 'e', 'e', 's', 's']) {
          await s.key(slice);
          await s.wait(0.3);
        }
      });
      await s.wait(0.5);
    },
  },

  twist: {
    ...window720,
    ...studio,
    async run(s) {
      await s.ready();
      s.caption('Turn it like the real thing', 'Drag any sticker. Layers follow your hand and snap home.');
      await s.wait(0.5);
      await s.drag(await s.cube([1, 0, 1.5]), await s.cube([1, 1.35, 1.5]), 0.6);
      await s.wait(0.25);
      await s.drag(await s.cube([0, 1, 1.5]), await s.cube([-1.3, 1, 1.5]), 0.6);
      await s.wait(0.25);
      s.caption('Middle slices, too', 'M, E and S turn from the centre strips.');
      await s.drag(await s.cube([0, 0.2, 1.5]), await s.cube([0, -1.2, 1.5]), 0.65);
      await s.wait(0.25);
      await s.drag(await s.cube([0, 1.5, 0.2]), await s.cube([1.3, 1.5, 0.2]), 0.65);
      await s.wait(0.25);
      s.caption('Orbit without limits', 'No poles: roll the cube over and look at it from anywhere.');
      await s.drag([400, 600], [610, 240], 1.3, { ease: 'inOut' });
      await s.wait(0.1);
      await s.drag([820, 180], [420, 420], 1.3, { ease: 'inOut' });
      await s.wait(0.8);
    },
  },

  solve: {
    ...window720,
    settings: { ...studio.settings, playbackSpeed: 'fast' },
    async run(s) {
      await s.ready();
      s.caption('Random-state scrambles', 'Generated in the browser, applied move by move.');
      await s.wait(0.3);
      await s.click(s.page.getByRole('button', { name: /New Scramble/ }), 0.6);
      await s.settle(() => window.__CUBELAB__.scramble() !== null); // worked out in a worker, in real time
      await s.until(() => window.__CUBELAB__.timer().phase === 'ready');
      await s.wait(0.4);
      s.caption('Solved in front of you', 'Play, pause or step through a verified solution.');
      await s.click(s.page.getByRole('button', { name: /Auto Solve/ }), 0.5);
      await s.settle(() => window.__CUBELAB__.solver().total > 0);
      await s.until(() => window.__CUBELAB__.solver().status === 'done');
      await s.wait(1.3);
    },
  },

  styles: {
    ...window720,
    ...studio,
    path: '?scramble=' + encodeURIComponent("R U F' L2 D B2 R' U2 F L' D2 B'"),
    // Shows both looks once, so the switch on camera needs no preparation.
    async before(page) {
      await page.waitForFunction(() => !window.__CUBELAB__.lookPending());
      await page.waitForTimeout(3000);
    },
    async run(s) {
      await s.ready();
      s.caption('Two cubes, one state', 'Classic Stickered or Modern Stickerless. Switch at any moment.');
      await s.wait(0.4);
      await s.click(s.page.getByRole('button', { name: /^Settings/ }), 0.6);
      await s.wait(0.6);
      await s.click(s.page.locator('.style-card').filter({ hasText: 'Modern Stickerless' }), 0.6);
      await s.settle(() => window.__CUBELAB__.renderedStyle().startsWith('stickerless') && !window.__CUBELAB__.lookPending());
      await s.wait(0.4);
      await s.click(s.page.locator('dialog[open]').getByRole('button', { name: /Close/ }), 0.5);
      await s.wait(0.3);
      await s.drag([390, 580], [560, 566], 1.3, { ease: 'inOut' });
      await s.wait(0.6);
    },
  },

  premium: {
    ...full,
    settings: { ...studio.settings, cubeStyle: 'stickerless', turnSpeed: 'relaxed' },
    path: '?scramble=' + encodeURIComponent("F R U R' U' F' L D2 B"),
    async run(s) {
      await s.page.keyboard.press('Backquote');
      await s.page.mouse.move(720, 400);
      await s.page.mouse.wheel(0, -120);
      await s.page.waitForTimeout(900);
      await s.ready();
      s.title('Modern Stickerless', 'Moulded colour, lit like a studio photograph.');
      await s.together(s.orbit([[1240, 700], [1130, 712], [960, 690], [800, 640]], 5), async () => {
        await s.wait(0.6);
        await type(s, "R U R' F2 M", 0.72);
      });
      await s.wait(0.2);
    },
  },

  timed: {
    ...window720,
    settings: { ...studio.settings, turnSpeed: 'snappy', cubeStyle: 'stickerless' },
    path: '?scramble=' + encodeURIComponent("U R U' R' F' U' F R U2 L' U' L"),
    async run(s) {
      await s.ready();
      s.caption('The first turn starts the clock', 'The turn that solves the cube stops it.');
      await s.wait(0.7);
      await type(s, "L' U L U2 R' F' U F R U R' U'", 0.16);
      await s.wait(1.7);
    },
  },

  timer: {
    ...window720,
    path: '#/timer',
    history: true,
    async run(s) {
      s.caption('A Speed Timer for your own cube', 'Hold Space, release, solve. 15 WCA events.');
      await s.wait(0.6);
      s.keycap('Space', 0.75);
      await s.page.keyboard.down('Space');
      await s.wait(0.75);
      await s.page.keyboard.up('Space');
      await s.wait(1.1);
      await s.wait(1, 8.62 / 1.0); // time-lapse through the middle of the solve
      await s.wait(0.5);
      s.keycap('Space', 0.3);
      await s.page.keyboard.press('Space');
      s.caption('A new personal best', 'Averages, penalties and history update as you go.');
      await s.wait(2.5);
    },
  },

  follow: {
    ...window720,
    path: '#/timer',
    history: true,
    async run(s) {
      s.caption('Scrambles you can follow', 'Watch each turn on a guide cube, at your own pace.');
      await s.wait(0.2);
      await s.click(s.page.getByRole('button', { name: 'Follow scramble', exact: true }), 0.5);
      await s.settle(() => document.querySelector('.st-viewer')?.getAttribute('data-ready') === 'true');
      await s.wait(6.2);
    },
  },

  analytics: {
    ...window720,
    path: '#/timer',
    history: true,
    async run(s) {
      s.caption('See yourself get faster', 'Trends, distributions and averages from your own solves.');
      await s.wait(0.2);
      await s.click(s.page.getByRole('button', { name: 'Analytics', exact: true }), 0.5);
      await s.settle(() => !!document.querySelector('.st-plot'));
      await s.wait(1.2);
      await s.move(640, 420, 0.4);
      await s.scroll(620, 2.2);
      await s.wait(0.5);
      await s.page.keyboard.press('Escape');
      await s.wait(0.25);
      s.caption('Train the cases', 'OLL, PLL and F2L drills, plus competition practice.');
      await s.click(s.page.getByRole('button', { name: 'Training', exact: true }), 0.4);
      await s.settle(() => !!document.querySelector('.st-case'));
      await s.wait(0.6);
      await s.move(640, 420, 0.3);
      await s.scroll(520, 1.6);
      await s.wait(0.4);
    },
  },

  phone: {
    ...phone,
    settings: { ...studio.settings, playbackSpeed: 'fast', cubeStyle: 'stickerless' },
    async run(s) {
      await s.ready();
      s.caption('Made for touch', 'The whole studio on a phone. Install it and it works offline.');
      await s.wait(0.4);
      await s.drag(await s.cube([1, 0, 1.5]), await s.cube([1, 1.35, 1.5]), 0.6);
      await s.wait(0.2);
      await s.click(s.page.getByRole('button', { name: 'New Scramble', exact: true }));
      await s.settle(() => window.__CUBELAB__.scramble() !== null); // worked out in a worker, in real time
      await s.until(() => window.__CUBELAB__.timer().phase === 'ready');
      await s.wait(0.3);
      await s.click(s.page.getByRole('button', { name: 'Auto Solve', exact: true }));
      await s.settle(() => window.__CUBELAB__.solver().total > 0);
      await s.until(() => window.__CUBELAB__.solver().status === 'done');
      await s.wait(1);
    },
  },

  phoneTimer: {
    ...phone,
    path: '#/timer',
    history: true,
    async run(s) {
      await s.wait(0.9);
      const pad = [195, 430];
      await s.press(pad, 0.7);
      await s.wait(1);
      await s.wait(1.2, 7.4);
      await s.wait(0.9);
      await s.press(pad, 0.1);
      await s.wait(2.6);
    },
  },

  close: {
    ...full,
    settings: { ...studio.settings, cubeStyle: 'stickerless' },
    async run(s) {
      await s.page.keyboard.press('Backquote');
      await s.ready();
      s.title('CUBELAB', 'cubelab-ten.vercel.app');
      await s.orbit([[620, 760], [700, 757], [790, 752], [850, 748]], 3.6)();
    },
  },
};

/** How the scenes are cut together: [scene, seconds of cross-fade into it, scene shown beside it]. */
export const film = [
  ['open', 0],
  ['twist', 0.4],
  ['solve', 0.3],
  ['styles', 0.3],
  ['premium', 0.4],
  ['timed', 0.4],
  ['timer', 0.3],
  ['follow', 0.3],
  ['analytics', 0.3],
  ['phone', 0.4, 'phoneTimer'],
  ['close', 0.5],
];
