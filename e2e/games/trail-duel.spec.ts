import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave } from '../../packages/testing/src/e2e';

const GAME = 'trail-duel';
const id = (page: Page, testId: string) => page.getByTestId('game-root').getByTestId(testId);
interface Saved { phase: string; t: number; people: string[]; lines: { h: number; alive: boolean }[] }
const saved = async (page: Page) => ((await readSave(page, GAME)) as { state: Saved } | undefined)?.state;

/** Names are kept for all games round one device. */
const sit = (page: Page, names: readonly string[], choice: object = { computers: 0, goal: 'fun' }) =>
  page.addInitScript(([n, c]) => {
    localStorage.setItem('wp:pref:~together:people', JSON.stringify(n));
    localStorage.setItem('wp:pref:trail-duel:choice', JSON.stringify(c));
  }, [names, choice] as const);

test('a round is paused at any moment and goes on after a reload', async ({ page }) => {
  await sit(page, ['Ann'], { computers: 1, goal: 'fun' });
  let before: Saved | undefined;
  await expectResumeAfterReload(page, GAME, async (p) => {
    await id(p, 'start').click();
    await id(p, 'stage').press('ArrowRight');
    await expect(id(p, 'stage')).toHaveAttribute('data-mode', 'play');
    await p.waitForTimeout(700);
    await id(p, 'pause').click();
    await expect(id(p, 'headline')).toHaveText('Paused');
    before = await saved(p);
  });
  expect((await saved(page))?.phase).toBe('running');
  await expect(id(page, 'stage')).toHaveAttribute('data-mode', 'wait');
  // It counts down again before anything moves.
  await id(page, 'stage').press('ArrowLeft');
  await expect(id(page, 'count')).toBeVisible();
  await expect(id(page, 'stage')).toHaveAttribute('data-mode', 'play');
  await page.waitForTimeout(300);
  await id(page, 'pause').click();
  await expect.poll(async () => (await saved(page))?.t ?? 0).toBeGreaterThan(before?.t ?? 0);
});

test('four people round one phone, with their thumbs', async ({ page, isMobile, context }) => {
  test.skip(!isMobile, 'needs a touch screen');
  await page.setViewportSize({ width: 360, height: 740 });
  await sit(page, ['Ann', 'Bo', 'Cy', 'Di']);
  await page.goto(`/games/${GAME}`);
  await id(page, 'start').click();
  await expect(id(page, 'missing')).toContainText('Ann, Bo, Cy, Di');
  const cdp = await context.newCDPSession(page);
  const touchPoints: { id: number; x: number; y: number }[] = [];
  for (const seat of [1, 2, 3, 4]) {
    const box = (await id(page, `pad-${seat}`).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(110);
    touchPoints.push({ id: seat, x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    if (seat < 4) await expect(id(page, 'stage')).toHaveAttribute('data-mode', 'wait');
  }
  await expect(id(page, 'stage')).toHaveAttribute('data-mode', 'play');
  // Everybody points up the screen, whichever way they sit.
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchPoints.map((p) => ({ ...p, y: p.y - 30 })) });
  // The two at the far end set out down the screen and have to turn round; saved every two seconds.
  await expect.poll(async () => Math.max(...((await saved(page))?.lines ?? [{ h: 0 }]).map((line) => Math.abs(line.h - 27000)))).toBeLessThan(500);
  // One lifts the thumb: all threads stop.
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: touchPoints.slice(0, 3) });
  await expect(id(page, 'stage')).toHaveAttribute('data-mode', 'wait');
});

test('two people at one keyboard play a round to its end', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await sit(page, ['Ann', 'Bo']);
  await page.goto(`/games/${GAME}`);
  await id(page, 'start').click();
  await id(page, 'stage').press('a');
  await id(page, 'stage').press('ArrowLeft');
  await expect(id(page, 'stage')).toHaveAttribute('data-mode', 'play');
  // Ann goes round in a circle until she meets her own thread.
  await page.keyboard.down('a');
  await expect(id(page, 'told-1')).toHaveText('Own thread', { timeout: 15_000 });
  await page.keyboard.up('a');
  await expect(id(page, 'scores')).toContainText('1 (+1)');
  await id(page, 'finish').click();
  await expect(id(page, 'first')).toContainText('Bo');
});

// One page each: a window in full screen cannot be resized.
for (const size of [{ width: 360, height: 740 }, { width: 740, height: 360 }]) {
  test(`fits a phone of ${size.width} × ${size.height} without scrolling sideways`, async ({ page }) => {
    await sit(page, ['Ann', 'Bo']);
    await page.setViewportSize(size);
    await page.goto(`/games/${GAME}?new=1`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    // The app cuts off what sticks out, so look at the controls themselves.
    for (const control of ['player-1', 'up-1', 'down-1', 'remove-2', 'start']) {
      const box = (await id(page, control).boundingBox())!;
      expect(box.x, control).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, control).toBeLessThanOrEqual(size.width);
    }
    const start = (await id(page, 'start').boundingBox())!;
    expect(start.height).toBeGreaterThanOrEqual(44);
    await id(page, 'start').click();
    await expect(id(page, 'pad-2')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}
