import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave } from '../../packages/testing/src/e2e';

const GAME = 'same-wave';
const NAMES = ['Anna', 'Ben'];

interface Saved { state: { phase: string; turns: { mark: number; guess: number; ends: { low: string } }[] } }
const lastTurn = async (page: Page) => ((await readSave(page, GAME)) as Saved).state.turns.at(-1)!;

async function begin(page: Page) {
  await expect(page.getByTestId('start')).toBeVisible();
  for (const [i, name] of NAMES.entries()) await page.getByTestId(`player-${i + 1}`).fill(name);
  await page.getByTestId('start').click();
  await expect(page.getByTestId('handover')).toBeVisible();
}
const mark = (page: Page) => page.locator('.between__slat.is-mark');
async function look(page: Page) {
  await page.getByTestId('i-am').click();
  await page.getByTestId('peek').focus();
  await page.keyboard.down('Space');
  await expect(mark(page)).toHaveCount(1);
  await page.keyboard.up('Space');
  await expect(mark(page)).toHaveCount(0);
  await page.getByTestId('looked').click();
}

test('opens on its setup; the second game begins with two presses', async ({ page }) => {
  await page.goto(`/games/${GAME}`);
  await expect(page.getByTestId('start')).toBeFocused();
  await begin(page);
  await page.getByTestId('new-game').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('player-2')).toHaveValue('Ben');
  await page.getByTestId('start').click();
  await expect(page.getByTestId('handover')).toContainText('Anna');
});

test('resumes after reload with the place where it was, and with the mark covered', async ({ page }) => {
  await expectResumeAfterReload(page, GAME, async (p) => {
    await begin(p);
    await look(p);
    await p.getByTestId('to-high').click();
    await p.getByTestId('to-high').click();
  });
  await expect(page.getByTestId('slider')).toHaveValue('12');
  await expect(mark(page)).toHaveCount(0);
});

test('starts at the handover after a reload during a look', async ({ page }) => {
  await expectResumeAfterReload(page, GAME, async (p) => {
    await begin(p);
    await p.getByTestId('i-am').click();
    await expect(p.getByTestId('peek')).toBeVisible();
  });
  await expect(page.getByTestId('handover')).toContainText('Anna');
  await expect(page.getByTestId('peek')).toHaveCount(0);
});

test('a whole game: look, agree with the keyboard, uncover, hand on, look back', async ({ page }) => {
  await page.goto(`/games/${GAME}`);
  await begin(page);
  for (const [i, name] of NAMES.entries()) {
    await expect(page.getByTestId('handover')).toContainText(name);
    await look(page);
    await page.getByTestId('slider').focus();
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('slider')).toHaveValue('1');
    await expect(mark(page)).toHaveCount(0);
    await page.getByTestId('uncover').click();
    await expect(mark(page)).toHaveCount(1);
    const { mark: at } = await lastTurn(page);
    await expect(page.locator('.between__slat').nth(at)).toHaveClass(/is-mark/);
    await expect(page.getByTestId('finished')).toHaveCount(0);
    await page.getByTestId('next').click();
    if (i === 1) await expect(page.getByTestId('end')).toBeVisible();
  }
  await expect(page.getByTestId('finished')).toBeVisible();
});

test('fits a 360px-wide phone, with targets of 44px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/games/${GAME}`);
  await expect(page.getByTestId('start')).toBeVisible();
  const check = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const small = await page.getByTestId('game-root').locator('button:visible, label:visible, input[type="range"]:visible').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44).map((e) => e.textContent));
    expect(small).toEqual([]);
  };
  await check();
  await begin(page);
  await look(page);
  // The tag of the place may not leave the page at either end.
  await page.getByTestId('slider').focus();
  for (const key of ['Home', 'End']) {
    await page.keyboard.press(key);
    await check();
  }
  await page.getByTestId('uncover').click();
  await check();
});
