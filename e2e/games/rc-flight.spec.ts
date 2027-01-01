import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave } from '../../packages/testing/src/e2e';

const id = (page: Page, testId: string) => page.getByTestId('game-root').getByTestId(testId);
interface SavedFlight {
  phase: string;
  tick: number;
  assist: string;
  body: { p: number[]; w: number[] };
}
const flight = async (page: Page) => ((await readSave(page, 'rc-flight')) as { state: SavedFlight } | undefined)?.state;
// Software 3D on a busy machine draws few frames, and the flight's clock moves at most 0.1 s per frame: wait for the flight.
const SLOW = { timeout: 90_000 };
test.describe.configure({ timeout: 180_000 });

/** From the menu into the air. By touch the flight waits for a tap once the picture fills the screen. */
const takeOff = async (page: Page) => {
  await id(page, 'start').click();
  await expect(id(page, 'throw').or(id(page, 'countdown'))).toBeVisible();
  if (await id(page, 'throw').isVisible()) await id(page, 'throw').click();
  // The last half second before the throw shows no number any more: only speed means that it flies.
  await expect(id(page, 'hud-speed')).toHaveText(/[1-9]\d* km\/h/, SLOW);
};
/** Light graphics: chosen before the first 3D picture through the game's stored preference. */
const light = (page: Page) => page.addInitScript(() => localStorage.setItem('wp:pref:rc-flight:quality', JSON.stringify('low')));

test('a flight is saved in the air and goes on from there after a reload', async ({ page }) => {
  await light(page);
  let paused: SavedFlight | undefined;
  await expectResumeAfterReload(page, 'rc-flight', async (p) => {
    await takeOff(p);
    await id(p, 'stage').press('p');
    await expect(id(p, 'continue-flight')).toBeVisible();
    await expect.poll(async () => (await flight(p))?.phase).toBe('flying');
    paused = await flight(p);
  });
  await expect(id(page, 'continue-flight')).toBeVisible();
  expect((await flight(page))?.body).toEqual(paused?.body);
  await id(page, 'continue-flight').click();
  await expect.poll(async () => (await flight(page))?.tick ?? 0, SLOW).toBeGreaterThan(paused!.tick);
});

test('draws the place in 3D', async ({ page }) => {
  await light(page);
  await page.goto('/games/rc-flight');
  await takeOff(page);
  await expect(id(page, 'stage').locator('canvas')).toBeVisible();
  await expect(id(page, 'no-webgl')).toHaveCount(0);
  // By touch the flight has filled the screen from its start, elsewhere it stays in the page.
  const stage = (await id(page, 'stage').boundingBox())!;
  const [width, height, touch] = await page.evaluate(() => [innerWidth, innerHeight, matchMedia('(pointer: coarse)').matches] as const);
  if (touch) expect([Math.round(stage.width), Math.round(stage.height)]).toEqual([width, height]);
  else expect(stage.height).toBeLessThan(height);
});

test('a timed flight at another place with another aircraft shows its first gate and survives a reload', async ({ page }) => {
  await light(page);
  await page.goto('/games/rc-flight');
  await id(page, 'choose-mode').locator('input[value="timed"]').check();
  await id(page, 'choose-place').locator('input[value="carrier"]').check();
  await id(page, 'menu-planes').click();
  await id(page, 'choose-plane').locator('input[value="glider"]').check();
  await id(page, 'menu-back').click();
  await takeOff(page);
  await expect(id(page, 'hud-gate')).toContainText('1/12');
  await id(page, 'stage').press('p');
  await expect.poll(async () => (await flight(page))?.phase).toBe('flying');
  const paused = await flight(page);
  expect(paused).toMatchObject({ mode: 'timed', place: 'carrier', plane: 'glider' });
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'continue-flight')).toBeVisible();
  expect(await flight(page)).toEqual(paused);
});

test('a race shows the place, and all aircraft are where they were after a reload', async ({ page }) => {
  await light(page);
  await page.goto('/games/rc-flight');
  await id(page, 'choose-mode').locator('input[value="race"]').check();
  await id(page, 'choose-rivals').locator('input[value="2"]').check();
  await takeOff(page);
  await expect(id(page, 'hud-place')).toHaveText(/[123]\/3/);
  await id(page, 'stage').press('p');
  await expect.poll(async () => (await flight(page))?.phase).toBe('flying');
  const paused = await flight(page);
  expect((paused as unknown as { rivals: unknown[] }).rivals).toHaveLength(2);
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'continue-flight')).toBeVisible();
  expect(await flight(page)).toEqual(paused);
});

test('an aircraft stops in the air by its button and still hovers after a reload', async ({ page }) => {
  await light(page);
  await page.goto('/games/rc-flight');
  await id(page, 'choose-place').locator('input[value="carrier"]').check();
  await id(page, 'menu-planes').click();
  await id(page, 'choose-plane').locator('input[value="liftjet"]').check();
  await id(page, 'menu-back').click();
  await takeOff(page);
  const { height } = (await id(page, 'device').boundingBox())!;
  expect(height).toBeGreaterThanOrEqual(44);
  await id(page, 'device').click();
  await id(page, 'stage').press('p');
  await expect(id(page, 'continue-flight')).toBeVisible();
  // The button saves too: wait until the pause is what is stored.
  let paused: SavedFlight | undefined;
  await expect
    .poll(async () => {
      const before = paused?.tick;
      paused = await flight(page);
      return paused !== undefined && paused.tick === before;
    }, { intervals: [1000] })
    .toBe(true);
  expect(paused).toMatchObject({ plane: 'liftjet', on: true });
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'continue-flight')).toBeVisible();
  expect(await flight(page)).toEqual(paused);
});

test('a helicopter stands in the air, flies ahead with the arrow up, and is where it was after a reload', async ({ page }) => {
  await light(page);
  await page.goto('/games/rc-flight');
  await id(page, 'menu-planes').click();
  await id(page, 'choose-rotors').locator('input[value="seacopter"]').check();
  await id(page, 'menu-back').click();
  await id(page, 'start').click();
  await expect(id(page, 'throw').or(id(page, 'countdown'))).toBeVisible();
  if (await id(page, 'throw').isVisible()) await id(page, 'throw').click();
  await expect(id(page, 'hud-throttle')).toHaveText(/holds its height/);
  await id(page, 'stage').focus();
  await page.keyboard.down('ArrowUp');
  // Faster than walking: it has left its place.
  await expect(id(page, 'hud-speed')).toHaveText(/^([89]|[1-9]\d) km\/h/, SLOW);
  await page.keyboard.up('ArrowUp');
  await id(page, 'stage').press('p');
  await expect(id(page, 'continue-flight')).toBeVisible();
  await expect.poll(async () => (await flight(page))?.phase).toBe('flying');
  const paused = await flight(page);
  expect(paused).toMatchObject({ plane: 'seacopter', mishaps: 0 });
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'continue-flight')).toBeVisible();
  expect((await flight(page))?.body).toEqual(paused?.body);
});

test('a flight at dusk in storm gusts lets its winch down and is the same after a reload', async ({ page }) => {
  await light(page);
  await page.goto('/games/rc-flight');
  await id(page, 'choose-time').locator('input[value="dusk"]').check();
  await id(page, 'choose-weather').locator('input[value="gusts"]').check();
  await id(page, 'menu-planes').click();
  await id(page, 'choose-rotors').locator('input[value="heli"]').check();
  await id(page, 'menu-back').click();
  await id(page, 'start').click();
  await expect(id(page, 'throw').or(id(page, 'countdown'))).toBeVisible();
  if (await id(page, 'throw').isVisible()) await id(page, 'throw').click();
  await expect(id(page, 'rope')).toHaveText('Rope down', SLOW);
  expect((await id(page, 'rope').boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await id(page, 'rope').click();
  await expect(id(page, 'rope')).toHaveText('Rope up');
  await id(page, 'stage').press('p');
  await expect(id(page, 'continue-flight')).toBeVisible();
  await expect.poll(async () => (await flight(page))?.phase).toBe('flying');
  const paused = await flight(page);
  expect(paused).toMatchObject({ time: 'dusk', weather: 'gusts', hoist: { down: true } });
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'continue-flight')).toBeVisible();
  expect((await flight(page))?.body).toEqual(paused?.body);
});

test('the button to start stays in view however long the menu is, and hides nothing chosen', async ({ page }) => {
  await page.goto('/games/rc-flight');
  await expect(id(page, 'start')).toBeInViewport({ ratio: 1 });
  const last = id(page, 'choose-place').locator('input').last();
  await last.focus();
  await last.press('Space');
  await expect(last).toBeChecked();
  await expect(id(page, 'start')).toBeInViewport({ ratio: 1 });
  await id(page, 'menu-planes').click();
  const plane = id(page, 'choose-plane').locator('input').last();
  await plane.focus();
  await plane.press('Space');
  await expect(plane).toBeChecked();
  await expect(id(page, 'start')).toBeInViewport({ ratio: 1 });
  const [card, bar] = [await plane.boundingBox(), await id(page, 'about-plane').boundingBox()];
  expect(card!.y + card!.height).toBeLessThanOrEqual(bar!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
