import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave, startGame } from '../../packages/testing/src/e2e';

const GAME = 'same-wave';
interface Saved {
  phase: string;
  mark: number;
  place: number;
}
const saved = async (page: Page) => ((await readSave(page, GAME)) as { state: Saved }).state;

/** The person who knows looks (holding) and says so. */
async function look(page: Page) {
  await page.getByTestId('i-am').click();
  await expect(page.getByTestId('bird')).toHaveCount(0);
  const peek = page.getByTestId('peek');
  await peek.hover();
  const before = await peek.boundingBox();
  await page.mouse.down();
  await expect(page.getByTestId('bird')).toBeVisible();
  // It stays under the finger.
  expect(await peek.boundingBox()).toEqual(before);
  await page.mouse.up();
  await expect(page.getByTestId('bird')).toHaveCount(0);
  await page.getByTestId('ready').click();
}

test('resumes after reload with the flag where it hung', async ({ page }) => {
  await expectResumeAfterReload(page, GAME, async (p) => {
    await p.getByTestId('start').click();
    await look(p);
    await p.getByTestId('flag-range').focus();
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowRight');
  });
  await expect(page.getByTestId('flag-range')).toHaveValue('52');
  await expect(page.getByTestId('bird')).toHaveCount(0);
});

test('a reload while somebody looks starts at the handover again', async ({ page }) => {
  await startGame(page, GAME);
  await page.getByTestId('start').click();
  await page.getByTestId('i-am').click();
  await page.getByTestId('peek').focus();
  await page.keyboard.down(' ');
  await expect(page.getByTestId('bird')).toBeVisible();
  await page.keyboard.up(' ');
  await expect.poll(async () => (await saved(page)).phase).toBe('guide');
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('handover')).toBeVisible();
  await expect(page.getByTestId('peek')).toHaveCount(0);
});

test('a whole round, then another one with one press', async ({ page }) => {
  await startGame(page, GAME);
  await page.getByTestId('start').click();
  for (let turn = 0; turn < 2; turn++) {
    await look(page);
    // The flag goes where the line is touched.
    const box = (await page.getByTestId('flag-range').boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2);
    await expect(page.getByTestId('flag-range')).not.toHaveValue('50');
    await page.getByTestId('uncover').click();
    await page.getByTestId('uncover-yes').click();
    await expect(page.getByTestId('bird')).toBeVisible();
    await page.getByTestId('next').click();
  }
  await expect(page.getByTestId('end')).toBeVisible();
  await page.getByTestId('another-round').click();
  await expect(page.getByTestId('handover')).toBeVisible();
});

test('the line runs in the reading direction, and nothing is wider than a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.addInitScript(() => localStorage.setItem('worthwhile-play:ui-locale', 'ar'));
  await startGame(page, GAME);
  await page.getByTestId('start').click();
  await look(page);
  const range = page.getByTestId('flag-range');
  const middle = (await page.getByTestId('flag').boundingBox())!;
  await range.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(range).toHaveValue('51');
  await page.keyboard.press('End');
  await expect(range).toHaveValue('100');
  const end = (await page.getByTestId('flag').boundingBox())!;
  expect(end.x).toBeLessThan(middle.x);
  expect(end.x).toBeGreaterThanOrEqual(0);
  expect((await page.getByTestId('end-b').boundingBox())!.x).toBeLessThan((await page.getByTestId('end-a').boundingBox())!.x);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
