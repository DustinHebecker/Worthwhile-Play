import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave } from '../../packages/testing/src/e2e';

const id = (page: Page, testId: string) => page.getByTestId('game-root').getByTestId(testId);
interface SavedRun { phase: string; clock: number; body: unknown }
const run = async (page: Page) => ((await readSave(page, 'snow-glide')) as { state: SavedRun } | undefined)?.state;
// Software 3D draws few frames: wait for the run, not for the wall clock.
const SLOW = { timeout: 90_000 };
test.describe.configure({ timeout: 180_000 });

test('a run is saved on the way and goes on from there after a reload', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wp:pref:snow-glide:quality', JSON.stringify('low')));
  let paused: SavedRun | undefined;
  await expectResumeAfterReload(page, 'snow-glide', async (p) => {
    await id(p, 'start').click();
    await expect(id(p, 'go').or(id(p, 'countdown'))).toBeVisible();
    if (await id(p, 'go').isVisible()) await id(p, 'go').click();
    await expect(id(p, 'hud-speed')).toHaveText(/[1-9]\d* km\/h/, SLOW);
    await id(p, 'stage').press('p');
    await expect(id(p, 'continue-run')).toBeVisible();
    await expect.poll(async () => (await run(p))?.phase).toBe('running');
    paused = await run(p);
  });
  await expect(id(page, 'continue-run')).toBeVisible();
  expect((await run(page))?.body).toEqual(paused?.body);
  await expect(id(page, 'stage').locator('canvas')).toBeVisible();
  await expect(id(page, 'no-webgl')).toHaveCount(0);
  await id(page, 'continue-run').click();
  await expect.poll(async () => (await run(page))?.clock ?? 0, SLOW).toBeGreaterThan(paused!.clock);
});
