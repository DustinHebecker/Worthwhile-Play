import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave, startGame } from '../../packages/testing/src/e2e';

const GAME = 'crazy-eights';
interface Saved {
  phase: string;
  turn: number;
  hands: string[][];
  seats: { name: string; computer: boolean }[];
}
const saved = async (page: Page) => ((await readSave(page, GAME)) as { state: Saved } | undefined)?.state;

/** Anna and Ben (and more) sit down; the first hand is not open yet. */
async function sitDown(page: Page, names = ['Anna', 'Ben']) {
  for (const [i, name] of names.entries()) {
    if (i > 0) await page.getByTestId('add-player').click();
    await page.getByTestId(`player-${i + 1}`).fill(name);
  }
  await page.getByTestId('deal').click();
  await expect(page.getByTestId('handover')).toContainText(names[0] as string);
}
/** One turn of whoever has the device. */
async function turn(page: Page) {
  if (await page.getByTestId('i-am').count()) await page.getByTestId('i-am').click();
  const free = page.locator('.wp-hand-card:not([aria-disabled="true"])');
  if (await free.count()) await free.first().click({ position: { x: 12, y: 12 } });
  else await page.getByTestId('keep').click();
  if (await page.getByTestId('wish').count()) await page.getByTestId('wish-H').click();
}

test('the game goes on after a reload, at the handover', async ({ page }) => {
  await expectResumeAfterReload(page, GAME, async (p) => {
    await sitDown(p);
    await turn(p);
    if (await p.getByTestId('i-am').count()) await p.getByTestId('i-am').click();
    await expect(p.getByTestId('mine')).toBeVisible();
  });
  await expect(page.getByTestId('handover')).toBeVisible();
  await expect(page.locator('.wp-hand-card')).toHaveCount(0);
});

test('three people play a round on one device; a hand is there only for its owner', async ({ page }) => {
  test.slow();
  await startGame(page, GAME);
  await sitDown(page, ['Anna', 'Ben', 'Cleo']);
  for (let i = 0; i < 250 && !(await page.getByTestId('over').count()); i++) {
    if (await page.getByTestId('i-am').count()) await expect(page.locator('.wp-hand-card')).toHaveCount(0);
    await turn(page);
  }
  await expect(page.getByTestId('over')).toBeVisible();
  await page.getByTestId('next-round').click();
  await expect(page.getByTestId('handover')).toContainText('Ben');
});

test('going back in the browser and coming again shows no hand', async ({ page }) => {
  await page.goto('/');
  await startGame(page, GAME);
  await sitDown(page);
  await page.getByTestId('i-am').click();
  await expect(page.getByTestId('mine')).toBeVisible();
  await expect.poll(async () => (await saved(page))?.phase).toBe('play');
  await page.goBack();
  await page.goForward();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('handover')).toBeVisible();
  await expect(page.locator('.wp-hand-card')).toHaveCount(0);
});

test('one person plays against computers without handing on, also with the keyboard alone', async ({ page }) => {
  await startGame(page, GAME);
  await page.getByTestId('player-1').fill('Anna');
  await page.getByTestId('deal').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('mine')).toBeVisible();
  await expect(page.getByTestId('handover')).toHaveCount(0);
  const hand = async () => JSON.stringify((await saved(page))?.hands[0]);
  await expect.poll(hand).not.toBe(undefined);
  await page.keyboard.press('Enter');
  if (await page.getByTestId('wish').count()) await page.keyboard.press('Enter');
  // The computers have answered, and it is Anna's turn again (or somebody has won).
  await expect.poll(() => page.getByTestId('since').locator('li').count()).toBeGreaterThan(1);
});

test('a double tap on “I am …” lays no card, wherever the cards come up', async ({ page }) => {
  await startGame(page, GAME);
  await sitDown(page);
  // Every card lies under the finger: the whole hand is moved to where the button was.
  await page.addStyleTag({ content: '.wp-hand-card { position: fixed !important; inset: 0; inline-size: 100vw !important; block-size: 100vh; }' });
  await page.getByTestId('i-am').dblclick();
  await expect.poll(async () => (await saved(page))?.turn).toBe(0);
  await expect(page.getByTestId('mine')).toBeVisible();
});

/** Anna holds 15 cards: the save is changed while another page is open, then the game goes on. */
async function manyCards(page: Page) {
  await expect.poll(async () => (await saved(page))?.phase).toBe('play');
  await page.goto('/');
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('worthwhile-play');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('saves', 'readwrite');
          const saves = tx.objectStore('saves');
          const get = saves.get(id);
          get.onsuccess = () => {
            const save = get.result as { state: { stock: string[]; hands: string[][] } };
            save.state.hands[0]!.push(...save.state.stock.splice(0, 10));
            saves.put(save);
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
    GAME
  );
  await page.goto(`/games/${GAME}`);
  await page.getByTestId('continue').click();
}

const tooWide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('a hand of 15 cards fits on a small screen, and targets are large enough', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await startGame(page, GAME);
  await expect.poll(() => tooWide(page)).toBeLessThanOrEqual(0);
  await sitDown(page);
  await manyCards(page);
  await page.getByTestId('i-am').click();
  await expect(page.locator('.wp-hand-card')).toHaveCount(15);
  await expect.poll(() => tooWide(page)).toBeLessThanOrEqual(0);
  const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.wp-mau button')].filter((b) => {
    const r = b.getBoundingClientRect();
    return r.width < 44 || r.height < 44;
  }).length);
  expect(small).toBe(0);
});
