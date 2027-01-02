import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave } from '../../packages/testing/src/e2e';

const GAME = 'impostor';
const NAMES = ['Anna', 'Ben', 'Cleo'];

interface Saved { state: { phase: string; word: string; odd: number[] } }
const saved = async (page: Page) => ((await readSave(page, GAME)) as Saved).state;
/** The word by itself: "hat" is also in "that". */
const whole = (word: string) => new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu');

async function deal(page: Page, way: 'word' | 'pair' = 'word') {
  await expect(page.getByTestId('start')).toBeVisible();
  for (const [i, name] of NAMES.entries()) await page.getByTestId(`player-${i + 1}`).fill(name);
  await page.getByTestId(`way-${way}`).check();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('handover')).toBeVisible();
}
/** One person's look with the space bar: the text, and the size of everything around it. */
async function look(page: Page) {
  await page.getByTestId('i-am').click();
  const sizes = () => page.evaluate(() => ['secret', 'peek', 'looked'].map((id) => {
    const { x, y, width, height } = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
    return [x, y, width, height].map(Math.round);
  }));
  const before = await sizes();
  await page.getByTestId('peek').focus();
  await page.keyboard.down('Space');
  await expect(page.getByTestId('lines')).toBeVisible();
  const text = await page.getByTestId('lines').innerText();
  expect(await sizes()).toEqual(before);
  expect(await page.getByTestId('secret').evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  await page.keyboard.up('Space');
  await expect(page.getByTestId('lines')).toHaveCount(0);
  await page.getByTestId('looked').click();
  return { text, sizes: before };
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
  await expect(page.getByTestId('game-root')).not.toContainText(whole((await saved(page)).word));
});

test('a round: everybody looks at a screen of the same size, a secret vote, the word at the end', async ({ page }) => {
  await page.goto(`/games/${GAME}`);
  await deal(page);
  const looks = [await look(page), await look(page), await look(page)];
  expect(looks[1]!.sizes).toEqual(looks[0]!.sizes);
  expect(looks[2]!.sizes).toEqual(looks[0]!.sizes);
  await expect(page.getByTestId('table')).toBeVisible();
  const { word, odd } = await saved(page);
  looks.forEach(({ text }, i) => (odd.includes(i) ? expect(text).not.toMatch(whole(word)) : expect(text).toMatch(whole(word))));
  await page.getByTestId('device').click();
  for (let i = 0; i < 3; i++) {
    await page.getByTestId('i-am').click();
    await page.getByTestId(`suspect-${i === 0 ? 2 : 1}`).check();
    await page.getByTestId('voted').click();
  }
  await expect(page.getByTestId('unmask')).toContainText(NAMES[odd[0]!]!);
  await expect(page.getByTestId('unmask')).not.toContainText(whole(word));
  await page.getByTestId('uncover-word').click();
  await expect(page.getByTestId('revealed')).toContainText(word);
  await expect(page.getByTestId('finished')).toBeVisible();
});

test('two words, pointing by hand', async ({ page }) => {
  await page.goto(`/games/${GAME}`);
  await deal(page, 'pair');
  const texts = [await look(page), await look(page), await look(page)].map((l) => l.text);
  expect(new Set(texts).size).toBe(2);
  await page.getByTestId('hand').click();
  await page.getByTestId('uncover').click();
  await expect(page.getByTestId('revealed')).toContainText((await saved(page)).word);
});

test('fits a 360px-wide phone, with targets of 44px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/games/${GAME}`);
  await expect(page.getByTestId('start')).toBeVisible();
  const check = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const small = await page.getByTestId('game-root').locator('button:visible, label:visible').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44).map((e) => e.textContent));
    expect(small).toEqual([]);
  };
  await check();
  await deal(page);
  for (let i = 0; i < 3; i++) await look(page);
  await check();
  await page.getByTestId('device').click();
  await page.getByTestId('i-am').click();
  await check();
});
