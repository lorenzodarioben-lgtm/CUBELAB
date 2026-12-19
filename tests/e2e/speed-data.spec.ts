import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
test('backup preview is non-destructive, append deduplicates and replace can be undone', async ({ page }) => {
  await page.goto('/#/timer');
  await expect(page.locator('.st-net')).toBeAttached();
  await page.getByRole('button', { name: 'Manual', exact: true }).click();
  await page.locator('dialog input').first().fill('1:02.345');
  await page.getByText('Save time').click();
  const dialog = page.locator('dialog');
  await page.getByTitle('Timer settings').click();
  await dialog.getByText('Data', { exact: true }).click();
  const download = page.waitForEvent('download');
  await dialog.getByText('Backup JSON').click();
  const file = await readFile(await (await download).path());
  const data = JSON.parse(file.toString());
  expect(data.solves[0].raw).toBe(62345);
  const upload = (buffer: Buffer) =>
    dialog.locator('input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer });
  await upload(file);
  await expect(dialog).toContainText('0 new solves');
  await upload(Buffer.from(JSON.stringify({ ...data, solves: [...data.solves, { ...data.solves[0], id: 'broken', raw: -1 }] })));
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog.getByText('Confirm import')).toHaveCount(0);
  data.solves[0].raw = 20000;
  await upload(Buffer.from(JSON.stringify(data)));
  await dialog.locator('select').selectOption({ label: 'Replace' });
  page.once('dialog', (q) => q.accept());
  await dialog.getByText('Confirm import').click();
  await expect(page.getByTestId('digits')).toHaveText('20.00');
  await page.getByText('Undo change').click();
  await expect(page.getByTestId('digits')).toHaveText('1:02.34');
  await page.reload();
  await expect(page.getByTestId('digits')).toHaveText('1:02.34');
});
test('invalid custom sequences cannot replace the current scramble and valid custom solves retain their notation', async ({
  page,
}) => {
  await page.goto('/#/timer');
  await expect(page.locator('.st-net')).toBeAttached();
  const field = page.getByLabel('Custom scramble');
  await page.getByTitle('Scramble options').click();
  await field.fill('Invalid');
  await page.getByText('Use scramble').click();
  await expect(page.locator('dialog [role=alert]')).toBeVisible();
  await field.fill("R U R'");
  await page.getByText('Use scramble').click();
  await expect(page.getByTestId('scramble')).toHaveText("R U R'");
  await page.locator('.st-bottom nav button').last().click();
  await page.locator('dialog input').first().fill('20');
  await page.getByText('Save time').click();
  await page.locator('.st-log .st-time').first().click();
  await expect(page.locator('dialog code')).toHaveText("R U R'");
});
