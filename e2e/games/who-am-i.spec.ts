import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave } from '../../packages/testing/src/e2e';

const GAME = 'who-am-i';
const NAMES = ['Anna', 'Ben', 'Cleo'];

interface Saved { state: { phase: string; seat: number; figures: { name: string }[] } }
const figures = async (page: Page) => ((await readSave(page, GAME)) as Saved).state.figures.map((f) => f.name);

/** Types the names of three people into the open setup and deals. */
async function deal(page: Page, way: 'secret' | 'front' | 'guess' = 'secret') {
  await expect(page.getByTestId('start')).toBeVisible();
  if (!(await page.getByTestId('player-3').isVisible())) await page.getByTestId('add-player').click();
  for (const [i, name] of NAMES.entries()) await page.getByTestId(`player-${i + 1}`).fill(name);
  await page.getByTestId(`way-${way}`).check();
  await page.getByTestId('start').click();
  await expect(page.getByTestId(way === 'front' ? 'front' : 'handover')).toBeVisible();
}
async function hold(page: Page, during: () => Promise<void>) {
  await page.getByTestId('peek').focus();
  await page.keyboard.down('Space');
  await during();
  await page.keyboard.up('Space');
  await expect(page.getByTestId('figure')).toHaveCount(0);
}
async function look(page: Page) {
  await page.getByTestId('i-am').click();
  await hold(page, () => expect(page.getByTestId('figure')).toBeVisible());
  await page.getByTestId('looked').click();
}

test('opens on its setup; the second round begins with two presses', async ({ page }) => {
  await page.goto(`/games/${GAME}`);
  await expect(page.getByTestId('start')).toBeFocused();
  await deal(page);
  await page.getByTestId('new-game').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('player-3')).toHaveValue('Cleo');
  await page.getByTestId('start').click();
  await expect(page.getByTestId('handover')).toContainText('Anna');
});

test('resumes after reload at the handover, never with an open secret', async ({ page }) => {
  await expectResumeAfterReload(page, GAME, async (p) => {
    await deal(p);
    await look(p);
    await p.getByTestId('i-am').click();
    await expect(p.getByTestId('peek')).toBeVisible();
  });
  await expect(page.getByTestId('handover')).toContainText('Ben');
  await expect(page.getByTestId('peek')).toHaveCount(0);
  const html = await page.content();
  for (const name of await figures(page)) expect(html).not.toContain(name);
});

test('a round with the finger or the mouse: look, table, look again, uncover', async ({ page }) => {
  await page.goto(`/games/${GAME}`);
  await deal(page);
  await page.getByTestId('i-am').click();
  const box = (await page.getByTestId('peek').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.getByTestId('figure')).toHaveCount(1);
  await page.mouse.up();
  await expect(page.getByTestId('figure')).toHaveCount(0);
  await page.getByTestId('looked').click();
  await look(page);
  await look(page);
  await expect(page.getByTestId('table')).toBeVisible();
  const all = await figures(page);
  expect(new Set(all).size).toBe(3);
  await page.getByTestId('again').click();
  await page.getByTestId('again-2').click();
  await page.getByTestId('i-am').click();
  await hold(page, () => expect(page.getByTestId('figure')).toContainText(all[1]!));
  await page.getByTestId('looked').click();
  await page.getByTestId('found-1').click();
  await page.getByTestId('reveal').click();
  await page.getByTestId('reveal-yes').click();
  for (const name of all) await expect(page.getByTestId('revealed')).toContainText(name);
  await expect(page.getByTestId('finished')).toBeVisible();
});

test('the other way shows everybody’s figure but the own one', async ({ page }) => {
  await page.goto(`/games/${GAME}`);
  await deal(page, 'guess');
  await expect(page.getByTestId('handover')).toContainText('except Anna');
  for (let i = 0; i < 3; i++) await look(page);
  const all = await figures(page);
  await page.getByTestId('again').click();
  await page.getByTestId('again-1').click();
  await page.getByTestId('i-am').click();
  await hold(page, async () => {
    await expect(page.getByTestId('figure')).toHaveCount(2);
    await expect(page.getByTestId('secret')).not.toContainText(all[0]!);
  });
});

test('fits a 360px-wide phone, with targets of 44px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/games/${GAME}`);
  await expect(page.getByTestId('start')).toBeVisible();
  const check = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const small = await page.getByTestId('game-root').locator('button:visible, label.who__option:visible').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44).map((e) => e.textContent));
    expect(small).toEqual([]);
  };
  await check();
  await deal(page);
  await check();
  await page.getByTestId('i-am').click();
  await check();
  await page.getByTestId('peek').click();
  await page.getByTestId('looked').click();
  await look(page);
  await look(page);
  await check();
});

test('the phone on the forehead: a figure fills the screen, a touch covers it, the next one follows', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/games/${GAME}`);
  await deal(page, 'front');
  // Saved a moment after the start.
  await expect.poll(async () => ((await readSave(page, GAME)) as Saved | undefined)?.state.figures.length).toBe(3);
  const names = await figures(page);
  await expect(page.getByTestId('front')).toContainText('Anna');
  expect(await page.content()).not.toContain(names[0]!);
  await page.getByTestId('show').click();
  const sign = page.getByTestId('sign');
  await expect(sign).toContainText(names[0]!);
  // All of it is in the picture, and in large letters.
  const fits = () => sign.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight && parseFloat(getComputedStyle(e.querySelector('strong')!).fontSize) >= 28);
  await expect.poll(fits).toBe(true);
  await sign.click();
  await expect(sign).toHaveCount(0);
  expect(await page.content()).not.toContain(names[0]!);
  await page.getByTestId('onward').click();
  await expect(page.getByTestId('front')).toContainText('Ben');
  await page.getByTestId('show').click();
  await expect(sign).toContainText(names[1]!);
});
