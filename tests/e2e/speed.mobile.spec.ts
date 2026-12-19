import { test, expect } from '@playwright/test';
test('mobile settings and recent actions keep the timer clear', async ({ page }) => {
  await page.goto('/#/timer');
  await expect(page.locator('.st-net')).toBeAttached();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await expect(button('Inspection')).toBeHidden();
  await expect(button('Keyboard shortcuts')).toBeHidden();
  await button('Preview').tap();
  await expect(page.locator('dialog .st-diagram rect')).toHaveCount(54);
  await page.getByTitle('Close', { exact: true }).tap();
  await page.getByTitle('Timer settings').tap();
  await expect(button('Keyboard shortcuts')).toBeVisible();
  await button('Inspection').tap();
  await page.getByLabel('15-second inspection').check();
  await page.getByTitle('Close', { exact: true }).tap();
  await expect(page.locator('.st-touchhint')).toContainText('inspect');
  for (const time of ['10.21', '13.40']) {
    await button('Manual').tap();
    await page.locator('dialog input').first().fill(time);
    await button('Save time').tap();
  }
  await expect(page.locator('.st-trash:visible')).toHaveCount(0);
  await page.locator('.st-time').last().tap();
  await expect(page.locator('dialog .st-action-row button').first()).toHaveAttribute('title', 'Delete solve');
  await page.locator('dialog').getByTitle('Delete solve').tap();
  await expect(page.locator('.st-entry')).toHaveCount(1);
  await button('Undo change').tap();
  await expect(page.locator('.st-entry')).toHaveCount(2);
  await button('Solve actions').tap();
  await page.locator('dialog').getByTitle('Edit solve').tap();
  await expect(page.locator('dialog textarea')).toBeVisible();
});
test('touch starts on release, cancellation, two hands, narrow and landscape', async ({ page }) => {
  await page.goto('/#/timer');
  await expect(page.locator('.st-net')).toBeAttached();
  const state = page.locator('.speed'),
    pad = page.locator('.st-pad');
  const client = await page.context().newCDPSession(page);
  const finger = { x: 140, y: 415, id: 1 },
    other = { x: 245, y: 425, id: 2 };
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expect(state).toHaveAttribute('data-phase', 'cancelled');
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
  await expect(state).toHaveAttribute('data-phase', 'ready');
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(state).toHaveAttribute('data-phase', 'running');
  await pad.tap();
  await expect(state).toHaveAttribute('data-phase', 'finished');
  await page.getByTitle('Timer settings').tap();
  await page.getByRole('combobox', { name: 'Input', exact: true }).selectOption('Two hands');
  await page.getByTitle('Close').tap();
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger, other] });
  await expect(state).toHaveAttribute('data-phase', 'ready');
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(state).toHaveAttribute('data-phase', 'running');
  await pad.tap();
  await expect(state).toHaveAttribute('data-phase', 'finished');
  await expect(page.locator('.st-bottom small')).toHaveText('2');
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(page.getByTestId('digits')).toBeInViewport();
    await expect(page.locator('.st-bottom nav')).toBeInViewport();
  }
});
