import { expect, test, type Page } from '@playwright/test';
import { missionOf } from '../../packages/games/rc-flight/src/missions';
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

/** Puts the parcel of the first mission into its ring in the stored flight, as if it had just come down there. */
const bringParcel = (page: Page, p: readonly number[]) =>
  page.evaluate(
    (at) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('worthwhile-play');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const saves = db.transaction('saves', 'readwrite').objectStore('saves');
          const get = saves.get('rc-flight');
          get.onsuccess = () => {
            const save = get.result as { state: { story: object; items: object[]; hoist: object } };
            const { state } = save;
            const items = state.items.map((i) => ({ ...i, at: 'rest', p: at, v: [0, 0, 0] }));
            const put = saves.put({ ...save, state: { ...state, items, story: { ...state.story, step: 2 }, hoist: { ...state.hoist, held: -1 } } });
            put.onsuccess = () => {
              db.close();
              resolve();
            };
          };
        };
      }),
    p
  );

test('the first mission goes on after a reload, and once it is done the second one is open', async ({ page }) => {
  await light(page);
  await page.goto('/games/rc-flight');
  const mode = (value: string) => id(page, 'choose-mode').locator(`input[value="${value}"]`);
  const mission = (value: string) => id(page, 'choose-mission').locator(`input[value="${value}"]`);
  await mode('story').check();
  await expect(id(page, 'mission-about')).toContainText('Mission 1');
  await expect(mission('parcel')).toBeChecked();
  await expect(mission('pizza')).toBeDisabled();
  await id(page, 'start').click();
  await expect(id(page, 'throw').or(id(page, 'countdown'))).toBeVisible();
  if (await id(page, 'throw').isVisible()) await id(page, 'throw').click();
  await expect(id(page, 'task')).toHaveText('Fly into the pillar of light.', SLOW);
  await expect.poll(async () => (await flight(page))?.phase, SLOW).toBe('flying');
  await id(page, 'stage').press('p');
  await expect(id(page, 'order')).toContainText('The first parcel');
  await expect.poll(async () => (await flight(page))?.phase).toBe('flying');
  const paused = await flight(page);
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'order')).toContainText('The first parcel');
  expect((await flight(page))?.body).toEqual(paused?.body);

  // The flight itself is a matter of the other tests: here the parcel comes down in its ring.
  const last = missionOf('parcel').steps[2]!;
  await page.goto('/');
  await bringParcel(page, 'zone' in last ? last.zone.p : []);
  await page.goto('/games/rc-flight');
  await page.getByTestId('continue').click();
  await id(page, 'continue-flight').click();
  await expect(id(page, 'mission-end')).toBeVisible(SLOW);
  await expect(id(page, 'next-mission')).toContainText('Pizza for two terraces');
  await id(page, 'next-mission').click();
  await expect(id(page, 'mission-about')).toContainText('Mission 2');
  // Another flight in between, and a new page: it stays open.
  await mode('free').check();
  await page.reload();
  await page.getByTestId('continue').click();
  await mode('story').check();
  await expect(mission('pizza')).toBeEnabled();
  await expect(mission('fetch')).toBeDisabled();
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
