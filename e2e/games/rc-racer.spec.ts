import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave, startGame } from '../../packages/testing/src/e2e';

const root = (page: Page) => page.getByTestId('game-root');
const id = (page: Page, testId: string) => root(page).getByTestId(testId);
interface SavedRace {
  phase: string;
  tick: number;
  laps: number;
  player: { car: string; x: number; y: number; nextGate: number; lap: number };
}
const saved = async (page: Page) => ((await readSave(page, 'rc-racer')) as { state: SavedRace }).state;

test('rc-racer: a race driven for a few seconds and paused survives a reload exactly, paused', async ({ page }) => {
  await expectResumeAfterReload(
    page,
    'rc-racer',
    async (p) => {
      // Start on the start screen counts down straight away; the stage has the focus, so the keys drive.
      await expect(id(p, 'countdown')).toBeVisible();
      await expect(id(p, 'overlay')).toBeHidden({ timeout: 6000 });
      await p.keyboard.down('ArrowUp');
      await p.waitForTimeout(1500);
      await p.keyboard.up('ArrowUp');
      await p.keyboard.press('p');
      await expect(id(p, 'continue-race')).toBeVisible();
    },
    { settings: { car: 'racer', laps: 3, autoThrottle: false } }
  );
  // Restored: paused with the explanation, the same lap counter, and the car where it was.
  await expect(id(page, 'continue-race')).toBeVisible();
  await expect(id(page, 'hud-lap')).toHaveText('Lap 1/3');
  const s = await saved(page);
  expect(s.phase).toBe('running');
  expect(s.player.car).toBe('racer');
  expect(s.tick).toBeGreaterThan(30);
  expect(s.player.lap).toBe(1);
});

test('rc-racer: renders with WebGL, drives on, and pauses when the page is hidden', async ({ page }) => {
  await startGame(page, 'rc-racer', { settings: { car: 'truck', laps: 3, autoThrottle: true } });
  await expect(id(page, 'no-webgl')).toHaveCount(0);
  await expect(root(page).locator('canvas')).toBeVisible();
  await expect(id(page, 'overlay')).toBeHidden({ timeout: 6000 });
  // Auto-throttle: the car accelerates without a key.
  await expect.poll(async () => (await saved(page)).tick, { timeout: 8000 }).toBeGreaterThan(60);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(id(page, 'continue-race')).toBeVisible();
});
