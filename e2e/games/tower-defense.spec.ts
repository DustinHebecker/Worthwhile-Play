import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave, startGame, submitStart } from '../../packages/testing/src/e2e';

const root = (page: Page) => page.getByTestId('game-root');
const game = (page: Page) => root(page).locator('.wp-tower-defense');

test('tower-defense: a build and a paused wave survive a reload at the same tick', async ({ page }) => {
  let tick = '';
  await expectResumeAfterReload(page, 'tower-defense', async (p) => {
    await root(p).getByTestId('cell-2-2').click();
    await root(p).getByTestId('build-gun').click();
    await root(p).getByTestId('cell-2-4').click();
    await root(p).getByTestId('build-gun').click();
    await expect(root(p).getByTestId('credits')).toHaveAttribute('data-value', '100');
    await root(p).getByTestId('start').click();
    await expect(game(p)).toHaveAttribute('data-phase', 'wave');
    await expect.poll(async () => Number(await game(p).getAttribute('data-tick'))).toBeGreaterThan(10);
    await root(p).getByTestId('play').click();
    tick = (await game(p).getAttribute('data-tick')) ?? '';
  });
  await expect(game(page)).toHaveAttribute('data-phase', 'wave');
  await expect(game(page)).toHaveAttribute('data-tick', tick);
  // Resolve the rest at once: back in the build phase of wave 2 with bounties earned.
  await root(page).getByTestId('instant').click();
  await expect(game(page)).toHaveAttribute('data-phase', 'build');
  await expect(game(page)).toHaveAttribute('data-wave-index', '1');
  await expect(root(page).getByTestId('status')).toBeVisible();
  expect(Number(await root(page).getByTestId('credits').getAttribute('data-value'))).toBeGreaterThan(100);
});

test('tower-defense: 44 px cells on a 360 px phone, building and starting by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await startGame(page, 'tower-defense');
  const first = await root(page).getByTestId('cell-0-0').boundingBox();
  const last = await root(page).getByTestId('cell-6-12').boundingBox();
  expect(first!.width).toBeGreaterThanOrEqual(44);
  expect(first!.height).toBeGreaterThanOrEqual(44);
  expect(last!.x + last!.width).toBeLessThanOrEqual(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  await root(page).getByTestId('cell-0-0').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(root(page).getByTestId('cell-2-2')).toBeFocused();
  await page.keyboard.press('1');
  await expect(root(page).getByTestId('credits')).toHaveAttribute('data-value', '200');
  await page.keyboard.press(' ');
  await expect(game(page)).toHaveAttribute('data-phase', 'wave');
});

test('tower-defense: an undefended game is lost, can be retried, and ends calmly on request', async ({ page }) => {
  await startGame(page, 'tower-defense', { difficulty: 'hard' });
  for (let i = 0; i < 6; i++) {
    if ((await game(page).getAttribute('data-phase')) !== 'build') break;
    await root(page).getByTestId('start').click();
    await root(page).getByTestId('instant').click();
    // "Instant" resolves in slices (the page stays responsive): wait for the wave's end.
    await expect(game(page)).not.toHaveAttribute('data-phase', 'wave');
  }
  await expect(game(page)).toHaveAttribute('data-phase', 'lost');
  // A lost game is saved like any other: after a reload it continues with Retry (review of PR #97).
  await expect.poll(async () => ((await readSave(page, 'tower-defense')) as { state?: { phase?: string } } | undefined)?.state?.phase).toBe('lost');
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(game(page)).toHaveAttribute('data-phase', 'lost');
  await root(page).getByTestId('retry').click();
  await expect(game(page)).toHaveAttribute('data-phase', 'build');
  await root(page).getByTestId('start').click();
  await root(page).getByTestId('instant').click();
  await expect(game(page)).toHaveAttribute('data-phase', 'lost');
  await root(page).getByTestId('give-up').click();
  await expect(page.getByTestId('finished')).toBeVisible();
  // Ending the game is final: no retry any more.
  await expect(game(page)).toHaveAttribute('data-phase', 'ended');
  await expect(root(page).getByTestId('retry')).toBeHidden();
});

test('tower-defense: the map is chosen on the start screen and kept in the save', async ({ page }) => {
  await startGame(page, 'tower-defense', { settings: { map: 'twin', length: 'waves' } });
  await expect(root(page).getByTestId('wave')).toContainText('20');
  // Two road entries on the twin map: both corner cells are road.
  await expect(root(page).getByTestId('cell-0-0')).toHaveAttribute('aria-label', /road/);
  await expect(root(page).getByTestId('cell-6-0')).toHaveAttribute('aria-label', /road/);
  // The choice is part of the saved game and survives a reload.
  await expect.poll(async () => ((await readSave(page, 'tower-defense')) as { state?: { mapId?: string } } | undefined)?.state?.mapId).toBe('twin');
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(root(page).getByTestId('cell-6-0')).toHaveAttribute('aria-label', /road/);
  await expect(root(page).getByTestId('wave')).toContainText('20');
});

test('tower-defense: after a new game on a taller map the drawing matches the cells', async ({ page }) => {
  // The game instance is reused for a new game; the canvas must follow the new map's height.
  await startGame(page, 'tower-defense');
  await page.getByTestId('new-game').click();
  await submitStart(page, { settings: { map: 'fork' } });
  const canvas = root(page).locator('canvas.td-canvas');
  await expect.poll(async () => canvas.evaluate((c: HTMLCanvasElement) => c.height / c.width)).toBeCloseTo(15 / 7, 2);
});

test('tower-defense: endless is chosen on the start screen, says so, and survives a reload', async ({ page }) => {
  await startGame(page, 'tower-defense', { settings: { map: 'training', length: 'endless' } });
  await expect(root(page).getByTestId('wave')).toContainText('endless');
  await expect(root(page).getByTestId('wave')).toContainText('110');
  await root(page).getByTestId('cell-2-2').click();
  await root(page).getByTestId('build-gun').click();
  await root(page).getByTestId('start').click();
  await root(page).getByTestId('instant').click();
  await expect(game(page)).toHaveAttribute('data-wave-index', '1');
  await expect.poll(async () => ((await readSave(page, 'tower-defense')) as { state?: { length?: string; wave?: number } } | undefined)?.state?.wave).toBe(1);
  expect(((await readSave(page, 'tower-defense')) as { state?: { length?: string } }).state?.length).toBe('endless');
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(game(page)).toHaveAttribute('data-wave-index', '1');
  await expect(root(page).getByTestId('wave')).toContainText('endless');
});

test('tower-defense: endless is the default on the start screen (owner 2026-11-04)', async ({ page }) => {
  await startGame(page, 'tower-defense');
  await expect(root(page).getByTestId('wave')).toContainText('endless');
});

test('tower-defense: on a phone, Start wave stays at the top and the selection at the bottom while the map scrolls (UX review 2026-12-22)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await startGame(page, 'tower-defense', { settings: { map: 'training', length: 'waves' } });
  // A pad near the bottom of the map: the map is taller than the screen.
  await root(page).getByTestId('cell-6-12').click();
  await expect(root(page).getByTestId('build-gun')).toBeVisible();
  // Scroll the map's middle into view: both bars stay on screen with it.
  await root(page).getByTestId('cell-3-10').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const start = await root(page).getByTestId('start').boundingBox();
  const panel = await root(page).getByTestId('panel').boundingBox();
  const cell = await root(page).getByTestId('cell-3-10').boundingBox();
  expect(start!.y).toBeGreaterThanOrEqual(0);
  expect(panel!.y + panel!.height).toBeLessThanOrEqual(740 + 1);
  // The map's middle shows between them.
  expect(cell!.y).toBeGreaterThanOrEqual(start!.y + start!.height - 1);
  expect(cell!.y + cell!.height).toBeLessThanOrEqual(panel!.y + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  // Building from the bar works as anywhere else.
  await root(page).getByTestId('build-gun').click();
  await expect(root(page).getByTestId('credits')).toHaveAttribute('data-value', '200');
});
