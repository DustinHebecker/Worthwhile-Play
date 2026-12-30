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
