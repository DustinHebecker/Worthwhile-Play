import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave, startGame } from '../../packages/testing/src/e2e';

const GAME = 'card-bluff';
interface Saved {
  phase: string;
  turn: number;
  doubts: number;
  hands: string[][];
  said: { seat: number; n: number }[];
}
const saved = async (page: Page) => ((await readSave(page, GAME)) as { state: Saved } | undefined)?.state;
const hand = (page: Page) => page.locator('.wp-hand-card');

async function sitDown(page: Page, names = ['Anna', 'Ben', 'Cleo']) {
  for (const [i, name] of names.entries()) {
    if (i > 2) await page.getByTestId('add-player').click();
    await page.getByTestId(`player-${i + 1}`).fill(name);
  }
  await page.getByTestId('deal').click();
  await expect(page.getByTestId('handover')).toContainText(names[0] as string);
}
/** Whoever has the device lays what is chosen already, or the first card. */
async function lay(page: Page) {
  await page.getByTestId('i-am').click();
  await expect(page.getByTestId('mine')).toBeVisible();
  if (!(await page.locator('.wp-hand-card[aria-pressed="true"]').count())) await hand(page).first().click({ position: { x: 12, y: 12 } });
  await page.getByTestId('lay').click();
  await expect(hand(page)).toHaveCount(0);
}
const tooWide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('the game goes on after a reload, with the device on the table', async ({ page }) => {
  await expectResumeAfterReload(page, GAME, async (p) => {
    await sitDown(p);
    await lay(p);
    await p.getByTestId('i-am').click();
    await expect(p.getByTestId('mine')).toBeVisible();
  });
  await expect(page.getByTestId('claim')).toContainText('Anna');
  await expect(page.getByTestId('handover')).toContainText('Ben');
  await expect(hand(page)).toHaveCount(0);
});

test('anybody doubts without being handed the device, even while the next hand is open', async ({ page }) => {
  await startGame(page, GAME);
  await sitDown(page);
  await lay(page);
  await page.getByTestId('doubt').click();
  await page.getByTestId('doubter-3').click();
  await expect(page.getByTestId('shown')).toContainText('Anna');
  await expect.poll(async () => (await saved(page))?.doubts).toBe(1);
  await lay(page);
  await expect(page.getByTestId('shown')).toHaveCount(0);
  await page.getByTestId('i-am').click();
  await page.getByTestId('stop-doubt').click();
  await expect(hand(page)).toHaveCount(0);
  await page.getByTestId('doubter-1').click();
  await expect.poll(async () => (await saved(page))?.doubts).toBe(2);
});

test('going back in the browser and coming again shows no hand', async ({ page }) => {
  await page.goto('/');
  await startGame(page, GAME);
  await sitDown(page);
  await page.getByTestId('i-am').click();
  await expect.poll(async () => (await saved(page))?.phase).toBe('play');
  await page.goBack();
  await page.goForward();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('handover')).toBeVisible();
  await expect(hand(page)).toHaveCount(0);
});

test('a turn with the keyboard alone', async ({ page }) => {
  await startGame(page, GAME);
  await sitDown(page);
  await expect(page.getByTestId('i-am')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('mine')).toBeVisible();
  if (!(await page.locator('.wp-hand-card[aria-pressed="true"]').count())) {
    await expect(hand(page).first()).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
  }
  await expect(page.getByTestId('lay')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('claim')).toBeVisible();
  await expect(page.getByTestId('i-am')).toBeFocused();
});

test('hands of 17 and 18 cards fit on a small screen, and targets are large enough', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await startGame(page, GAME);
  await expect.poll(() => tooWide(page)).toBeLessThanOrEqual(0);
  await page.locator('details', { has: page.getByTestId('deck') }).locator('summary').click();
  await page.getByTestId('deck').selectOption('52');
  await page.getByTestId('claims').selectOption('same');
  await sitDown(page);
  await page.getByTestId('i-am').click();
  await expect(hand(page)).toHaveCount(18);
  await expect.poll(() => tooWide(page)).toBeLessThanOrEqual(0);
  const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.wp-bluff button')].filter((b) => {
    const r = b.getBoundingClientRect();
    return r.width < 44 || r.height < 44;
  }).length);
  expect(small).toBe(0);
});
