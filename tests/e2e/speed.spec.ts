import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { debug, openStudio, waitIdle } from './helpers';
import { events } from '../../src/speed/model';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function timer(page: Page) {
  await page.goto('/#/timer');
  await expect(page.getByTestId('scramble')).not.toHaveText('Generating…');
  await expect(page.locator('.st-net svg').first()).toBeAttached();
}
async function start(page: Page) {
  await page.keyboard.down('Space');
  await expect(page.locator('.speed')).toHaveAttribute('data-phase', 'ready');
  await page.keyboard.up('Space');
  await expect(page.locator('.speed')).toHaveAttribute('data-phase', 'running');
}
async function manual(page: Page, time: string) {
  await button(page, 'Manual').click();
  await page.locator('dialog input').first().fill(time);
  await button(page, 'Save time').click();
  await expect(page.locator('dialog')).toHaveCount(0);
}
test('direct timer load, exact scramble, keyboard interruption, mouse, edits, history and offline', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (kind: string, ...args: unknown[]) {
        if (kind.includes('webgl')) throw Error('No WebGL');
        return Reflect.apply(original, this, [kind, ...args]);
      },
    });
  });
  await timer(page);
  expect(
    await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((r) => /\/(virtual|StageCanvas|three)-/.test(r.name))
        .map((r) => r.name),
    ),
  ).toEqual([]);
  const alg = await page.getByTestId('scramble').innerText();
  await page.keyboard.press('Space');
  await expect(page.locator('.speed')).toHaveAttribute('data-phase', 'cancelled');
  await start(page);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.locator('.speed')).toHaveAttribute('data-phase', 'cancelled');
  await start(page);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('scramble')).not.toHaveText(alg);
  await page.locator('.st-bottom nav button').first().click();
  await expect(page.locator('.st-listing')).toHaveCount(1);
  await expect(page.locator('.st-listing span')).toHaveText(alg);
  await page.locator('.st-history-time').click();
  await page.locator('dialog').getByRole('button', { name: '+2', exact: true }).click();
  await page.locator('dialog textarea').fill('First test');
  await button(page, 'Save changes').click();
  await expect(page.locator('.st-log .st-time')).toContainText('+2');
  await page.locator('.st-pad').hover();
  await page.mouse.down();
  await expect(page.locator('.speed')).toHaveAttribute('data-phase', 'ready');
  await page.mouse.up();
  await expect(page.locator('.speed')).toHaveAttribute('data-phase', 'running');
  await page.mouse.click(700, 400);
  await expect(page.locator('.st-log .st-time')).toHaveCount(2);
  expect(await page.evaluate(() => localStorage.getItem('cubelab.history'))).toBeNull();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.st-log .st-time')).toHaveCount(2);
  await expect(page.locator('.st-net svg').first()).toBeAttached();
  await button(page, 'Follow scramble').click();
  await expect(page.locator('.st-viewer')).toContainText('3D unavailable');
  await button(page, 'Pause').click();
  await page.getByTitle('Next move').click();
  await expect(page.locator('.st-instruction')).toContainText('Move 1 of');
  await page.keyboard.press('Escape');
  await page.getByLabel('Event', { exact: true }).selectOption('pyram');
  await expect(page.locator('twisty-player')).toBeAttached();
  await expect(page.getByTestId('scramble')).not.toHaveText('Generating…');
  expect(errors).toEqual([]);
});
test('switching studios preserves puzzle state and protects a running attempt', async ({ page }) => {
  await openStudio(page);
  const identity = page.locator('.studio-identity');
  const original = await identity.elementHandle();
  const bounds = await identity.boundingBox();
  await page.keyboard.press('r');
  await waitIdle(page);
  const state = await debug.facelets(page);
  await page.getByRole('link', { name: 'Speed Timer' }).click();
  await expect(page.locator('.st-net')).toBeAttached();
  expect(await identity.boundingBox()).toEqual(bounds);
  expect(await original?.evaluate((el) => el.isConnected)).toBe(true);
  await button(page, 'Follow scramble').click();
  await expect(page.locator('.st-viewer[data-ready=true] canvas')).toBeVisible();
  await page.getByTitle('Next move').click();
  await expect(page.getByTitle('Previous move')).toBeEnabled();
  await page.keyboard.press('Escape');
  await page.keyboard.press('u');
  expect(await debug.facelets(page)).toBe(state);
  await start(page);
  const dismissed = page.waitForEvent('dialog').then(async (dialog) => {
    expect(dialog.message()).toContain('active attempt');
    await dialog.dismiss();
  });
  await page.goBack();
  await dismissed;
  await expect(page).toHaveURL(/#\/timer$/);
  await expect(page.locator('.speed')).toHaveAttribute('data-phase', 'running');
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Virtual Studio' }).click();
  await expect(page.locator('canvas')).toBeVisible();
  expect(await debug.facelets(page)).toBe(state);
  await page.goBack();
  await expect(page.getByTestId('digits')).toBeVisible();
  expect(await identity.boundingBox()).toEqual(bounds);
  await page.goForward();
  await expect(page.locator('canvas')).toBeVisible();
  expect(await debug.facelets(page)).toBe(state);
});
test('3D guide steps, replays and finishes a selected scramble without timing', async ({ page }) => {
  await timer(page);
  await page.getByTitle('Scramble options').click();
  await page.getByLabel('Custom scramble').fill('D F2 B2 R2');
  await button(page, 'Use scramble').click();
  await page.getByTestId('scramble').click();
  await button(page, 'Interactive 3D').click();
  await expect(page.locator('.st-viewer[data-ready=true] canvas')).toBeVisible();
  const canvas = await page.locator('.st-orbit canvas').elementHandle();
  await page.locator('dialog').getByText('Follow scramble').click();
  await expect(page.locator('.st-viewer[data-ready=true] canvas')).toBeVisible();
  expect(await canvas?.evaluate((el) => el === document.querySelector('.st-orbit canvas'))).toBe(true);
  await expect(page.getByLabel('Playback speed')).toHaveValue('1');
  const caption = page.locator('.st-instruction');
  await expect(caption).toContainText('White on top');
  await expect(caption).toContainText('Starting in');
  await page.locator('.st-orbit').hover();
  await page.mouse.down();
  const box = (await page.locator('.st-orbit').boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 100, { steps: 8 });
  await expect(caption).toContainText('Bottom face · clockwise');
  await page.mouse.up();
  await button(page, 'Pause').click();
  await page.getByTitle('Replay this move').click();
  await page.getByTitle('Next move').click();
  await expect(caption).toContainText('Front face · half turn');
  await page.getByTitle('Previous move').click();
  await expect(caption).toContainText('Move 1 of 4');
  await page.getByTitle('Restart scramble').click();
  await page.getByLabel('Playback speed').selectOption('2');
  await button(page, 'Play').click();
  await button(page, 'Pause').click();
  await button(page, 'Play').click();
  await expect(caption).toContainText('Scramble complete');
  await expect(caption).toContainText('Right face · half turn');
  await page.getByTitle('Close', { exact: true }).click();
  await expect(page.getByTestId('scramble')).toHaveText('D F2 B2 R2');
  await expect(page.locator('.st-bottom small')).toHaveText('0');
});
test('personal best celebrations only play on new, strictly faster solves', async ({ page }) => {
  await timer(page);
  const burst = page.locator('.st-burst');
  await manual(page, '15.00');
  await expect(burst).toHaveCount(0);
  await manual(page, '15.00');
  await expect(burst).toHaveCount(0);
  await manual(page, '14.99');
  await expect(burst).toHaveAttribute('data-variation', '0');
  await manual(page, '15.10');
  await expect(burst).toHaveCount(0);
  await manual(page, '14.00');
  await expect(burst).toHaveAttribute('data-variation', '1');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await manual(page, '13.00');
  await expect(burst).toHaveAttribute('data-variation', '2');
  await expect(burst.locator('i').first()).toBeHidden();
  await page.reload();
  await expect(page.getByTestId('digits')).toHaveText('13.00');
  await expect(burst).toHaveCount(0);
});
test('hover actions edit earlier solves, delete and undo from the timer and history', async ({ page }) => {
  await timer(page);
  await manual(page, '12.45');
  await manual(page, '15.66');
  const row = page.locator('.st-entry').nth(1);
  await expect(row.getByTitle('Delete solve')).toBeHidden();
  await expect(page.locator('.st-bottom')).not.toContainText('Shortcuts');
  await row.locator('.st-time').hover();
  await expect(row.locator('.st-quick button').first()).toHaveAttribute('title', 'Delete solve');
  await expect(row.getByTitle('Delete solve')).toBeVisible();
  await row.getByTitle('Add two seconds').click();
  await expect(row.locator('.st-time')).toContainText('14.45 (+2)');
  await row.getByTitle('Mark DNF').click();
  await expect(row.locator('.st-time')).toContainText('DNF');
  await row.getByTitle('Delete solve').click();
  await expect(page.locator('.st-entry')).toHaveCount(1);
  await button(page, 'Undo change').click();
  await expect(page.locator('.st-entry')).toHaveCount(2);
  const newest = page.locator('.st-entry').first();
  await newest.locator('.st-time').hover();
  await newest.getByTitle('Delete solve').click();
  await expect(page.getByTestId('digits')).toHaveText('DNF');
  await page.locator('.st-log-heading').click();
  await page.locator('dialog').getByTitle('Delete solve').click();
  await expect(page.locator('.st-listing')).toHaveCount(0);
});
test('session stats, move, delete, undo and duplicate survive refresh', async ({ page }) => {
  await timer(page);
  for (const time of ['12', '14', '13', '15', '16']) await manual(page, time);
  await expect(page.locator('.st-summary strong').first()).toHaveText('14.00');
  await page.locator('.st-summary button').first().click();
  await expect(page.getByText('Excluded', { exact: true })).toHaveCount(2);
  await page.keyboard.press('Escape');
  await button(page, 'Session 1').click();
  await page.getByLabel('Session name').fill('Other');
  await button(page, 'Create').click();
  await manual(page, '10');
  await page.locator('.st-bottom nav button').first().click();
  await page.locator('dialog input[type=checkbox]').first().check();
  await page.getByLabel('Move destination').selectOption({ label: 'Session 1' });
  await button(page, 'Move').click();
  await expect(page.locator('.st-listing')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await button(page, 'Other').click();
  await page.locator('.st-row').filter({ hasText: 'Session 1' }).click();
  await page.locator('.st-bottom nav button').first().click();
  await expect(page.locator('.st-listing')).toHaveCount(6);
  await page.locator('dialog input[type=checkbox]').first().check();
  await button(page, 'Delete 1').click();
  await button(page, 'Undo').click();
  await button(page, 'Session 1').click();
  await button(page, 'Duplicate').click();
  await expect(button(page, 'Session 1 copy')).toBeVisible();
  await page.reload();
  await expect(button(page, 'Session 1 copy')).toBeVisible();
  await expect(page.locator('.st-bottom small')).toHaveText('6');
});
test('event changes, scramble races and puzzle diagrams', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await timer(page);
  const select = page.getByLabel('Event', { exact: true });
  await select.selectOption('444');
  await select.selectOption('222');
  await expect(page.getByTestId('scramble')).not.toHaveText('Generating…');
  const first = await page.getByTestId('scramble').innerText();
  await page.waitForTimeout(700);
  expect(await page.getByTestId('scramble').innerText()).toBe(first);
  for (const event of Object.keys(events)) {
    await select.selectOption(event);
    await expect(page.locator('.st-net')).toBeAttached();
    if (event.startsWith('3')) {
      await expect(page.locator('.st-net rect')).toHaveCount(54);
    } else {
      // TwistyPlayer renders the SVG inside a closed shadow root.
      await expect(page.locator('.st-net twisty-player'), event).toBeVisible();
      await expect
        .poll(() =>
          page.locator('twisty-player').evaluate(async (player) => {
            const p = player as import('cubing/twisty').TwistyPlayer;
            return (await p.experimentalModel.currentPattern.get()).isIdentical(
              (await p.experimentalModel.kpuzzle.get()).defaultPattern(),
            );
          }),
        )
        .toBe(false);
    }
  }
  expect(errors).toEqual([]);
});
test('inspection, splits, algorithm drill and competition fixed sequences', async ({ page }) => {
  await timer(page);
  await button(page, 'Inspection').click();
  await page.keyboard.press('Space');
  await expect(page.locator('.speed')).toHaveAttribute('data-phase', 'inspection');
  await start(page);
  await page.keyboard.press('Escape');
  await button(page, 'Training').click();
  await page.locator('.st-case button').filter({ hasText: 'OLL · Sune' }).click();
  const scramble = await page.getByTestId('scramble').innerText();
  await manual(page, '2.44');
  await expect(page.getByTestId('scramble')).toHaveText(scramble);
  await button(page, 'Training').click();
  await button(page, 'Return to full solves').click();
  await expect(page.locator('.st-bottom small')).toHaveText('0');
  await button(page, 'Training').click();
  await button(page, 'Start competition').click();
  await expect(page.locator('.st-label')).toContainText('1 / 5');
  const fixed = await page.getByTestId('scramble').innerText();
  await page.reload();
  await expect(page.getByTestId('scramble')).toHaveText(fixed);
  for (let i = 0; i < 5; i++) await manual(page, '15.2');
  await page.getByText('Round complete · Review results').click();
  await expect(page.locator('dialog')).toContainText('5/5 · 15.20');
});
