import { expect, test } from '@playwright/test';

test('a link with a full stop stuck to it still opens the game', async ({ page }) => {
  await page.goto('/games/tic-tac-toe.');
  await expect(page.getByTestId('game-root').or(page.getByTestId('start-game')).first()).toBeVisible();
});

test('a returning visitor learns that an unknown game does not exist after looking for a newer release', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(async () => { await page.reload(); return page.evaluate(() => Boolean(navigator.serviceWorker.controller)); }).toBe(true);
  await page.goto('/games/never-heard-of');
  await expect(page.getByTestId('missing')).toContainText('This game does not exist.');
  await expect(page.getByTestId('missing').getByRole('link')).toHaveAttribute('href', '/');
});

test('a build file missing for a moment, as while a new release goes live, heals by itself', async ({ page }) => {
  // The server answers with the app's HTML instead of the script.
  const missing = { times: 2 };
  await page.route(/\/static\/index-[^/]*\.js$/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html>' }), missing);
  await page.goto('/games/chess');
  await expect(page.locator('h1')).toHaveText('Chess', { timeout: 20_000 });
});
