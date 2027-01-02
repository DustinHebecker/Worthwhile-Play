import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload as resumesAfterReload, readSave } from '../../packages/testing/src/e2e';

const root = (page: Page) => page.getByTestId('game-root');
const id = (page: Page, testId: string) => root(page).getByTestId(testId);
interface SavedRace {
  phase: string;
  tick: number;
  laps: number;
  mode: string;
  mods: Record<string, string>;
  difficulty: string;
  cars: { car: string; x: number; y: number; nextGate: number; lap: number; boost: { held: string | null; turbo: number } }[];
  pickups: string;
}
type Choices = Readonly<Record<string, string | number | boolean>>;
/** Where a choice is made in the game's own menu (ADR 0017 opt-out: the host shows no settings for this game). */
const PAGE: Readonly<Record<string, string>> = { mode: 'home', track: 'home', car: 'garage', tyres: 'garage', gearing: 'garage', weight: 'garage' };
/**
 * Light graphics unless a test asks for others: software WebGL on a busy CI machine draws the high level at one or two
 * frames per second, and the race clock moves at most 0.1 s per frame.
 */
const startFromMenu = async (page: Page, wanted: Choices = {}) => {
  const choices: Choices = { quality: 'low', ...wanted };
  await expect(id(page, 'menu')).toBeVisible();
  for (const at of ['home', 'garage', 'options']) {
    const here = Object.entries(choices).filter(([k]) => (PAGE[k] ?? 'options') === at);
    if (!here.length) continue;
    if (at !== 'home') await id(page, `menu-${at}`).click();
    for (const [k, v] of here) {
      if (typeof v === 'boolean') await id(page, 'auto-throttle').setChecked(v);
      else await id(page, `choose-${k}`).locator(`input[value="${v}"]`).check();
    }
    if (at !== 'home') await id(page, 'menu-back').click();
  }
  await id(page, 'start').click();
  await expect(id(page, 'stage')).toBeVisible();
};
const startRace = async (page: Page, choices: Choices) => {
  await page.goto('/games/rc-racer');
  await startFromMenu(page, choices);
};
const expectResumeAfterReload = (page: Page, act: (p: Page) => Promise<void>, choices: Choices) =>
  resumesAfterReload(page, 'rc-racer', async (p) => {
    await startFromMenu(p, choices);
    await act(p);
  });
// The race clock moves at most 0.1 s per frame, so with few frames per second (software WebGL on a busy CI machine) a race
// takes longer than its own time. Wait for what the race shows, never for a stretch of real time.
const SLOW = { timeout: 75_000 };
test.describe.configure({ timeout: 180_000 });
/** By touch the race waits for a tap once the picture fills the screen; with a keyboard it counts down at once. */
const tapStart = async (page: Page) => {
  const start = id(page, 'start');
  await expect(start.or(id(page, 'countdown'))).toBeVisible();
  if (await start.isVisible()) await start.click();
};
/** The countdown is over and the cars may drive. */
const raceStarts = async (page: Page) => {
  // Already running on a fast machine: nothing to tap, nothing to wait for.
  if (/0:0\d\.\d*[1-9]/.test((await id(page, 'hud-time').textContent()) ?? '')) return;
  await tapStart(page);
  await expect(id(page, 'overlay')).toBeHidden(SLOW);
};
/** The race clock in the HUD, seconds. */
const raceClock = async (page: Page): Promise<number> => {
  const [, m, s] = /(\d+):(\d+\.\d+)/.exec((await id(page, 'hud-time').textContent()) ?? '') ?? [];
  return Number(m) * 60 + Number(s);
};
const raceReaches = (page: Page, seconds: number) => expect.poll(() => raceClock(page), SLOW).toBeGreaterThanOrEqual(seconds);
/** The HUD shows `text` at some moment. Checked on every frame: a car crosses a patch in less time than between two ordinary polls. */
const hudShows = (page: Page, testId: string, text: string) =>
  page.waitForFunction(([i, want]) => (document.querySelector(`[data-testid="${i}"]`)?.textContent ?? '').includes(want as string), [testId, text], { polling: 'raf', ...SLOW });
const saved = async (page: Page) => ((await readSave(page, 'rc-racer')) as { state: SavedRace }).state;
/** Puts the player's car of a paused race elsewhere on its track, by way of the save, and drives on from there: what lies far along a lap takes a slow machine minutes to reach. */
const driveOnFrom = async (page: Page, car: Partial<Record<'x' | 'y' | 'h' | 'vx' | 'vy' | 'w' | 'lap' | 'nextGate', number>>) => {
  const record = (await readSave(page, 'rc-racer')) as { state: SavedRace };
  const moved = { ...record, state: { ...record.state, cars: record.state.cars.map((c, i) => (i === 0 ? { ...c, ...car } : c)) } };
  // Not under the running game: it would save its own race over this one on leaving.
  await page.goto('/');
  await page.evaluate(
    (rec) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('worthwhile-play');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          db.onversionchange = () => db.close();
          const put = db.transaction('saves', 'readwrite').objectStore('saves').put(rec);
          put.onsuccess = () => (db.close(), resolve());
          put.onerror = () => (db.close(), reject(put.error));
        };
      }),
    moved
  );
  await page.goto('/games/rc-racer');
  await page.getByTestId('continue').click();
  await id(page, 'continue-race').click();
};

test('rc-racer: a race driven for a few seconds and paused survives a reload exactly, paused', async ({ page }) => {
  await expectResumeAfterReload(
    page,
    async (p) => {
      // Start in the menu counts down straight away; the stage has the focus, so the keys drive.
      await tapStart(p);
      await expect(id(p, 'countdown')).toBeVisible();
      await expect(id(p, 'overlay')).toBeHidden(SLOW);
      await p.keyboard.down('ArrowUp');
      await raceReaches(p, 1.5);
      await p.keyboard.up('ArrowUp');
      await p.keyboard.press('p');
      await expect(id(p, 'continue-race')).toBeVisible();
    },
    { mode: 'time', car: 'racer', laps: 3, autoThrottle: false }
  );
  // Restored: paused with the explanation, the same lap counter, and the car where it was.
  await expect(id(page, 'continue-race')).toBeVisible();
  await expect(id(page, 'hud-lap')).toHaveText('Lap 1/3');
  const s = await saved(page);
  expect(s.phase).toBe('running');
  expect(s.cars).toHaveLength(1);
  expect(s.cars[0]!.car).toBe('racer');
  expect(s.tick).toBeGreaterThan(30);
  expect(s.cars[0]!.lap).toBe(1);
});

test('rc-racer: renders with WebGL, drives on, and pauses when the page is hidden', async ({ page }) => {
  // What a computer with a mouse gets by itself (automatic: high first, lower if the frames are slow).
  await startRace(page, { mode: 'time', car: 'truck', laps: 3, autoThrottle: true, quality: 'auto' });
  await expect(id(page, 'no-webgl')).toHaveCount(0);
  await expect(root(page).locator('canvas')).toBeVisible();
  await raceStarts(page);
  // Auto-throttle: the car accelerates without a key.
  await expect.poll(async () => (await saved(page)).tick, SLOW).toBeGreaterThan(60);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(id(page, 'continue-race')).toBeVisible();
});

test('rc-racer: a race against three computer cars shows the position and resumes exactly after a reload', async ({ page }) => {
  await expectResumeAfterReload(
    page,
    async (p) => {
      await raceStarts(p);
      await expect(id(p, 'hud-place')).toHaveText(/^Position [1-4]\/4$/);
      // The computer cars drive off; after a moment the player pauses.
      await raceReaches(p, 2);
      await p.keyboard.press('p');
      await expect(id(p, 'continue-race')).toBeVisible();
    },
    { difficulty: 'easy', mode: 'race', opponents: 3, car: 'buggy', laps: 3, autoThrottle: true }
  );
  const s = await saved(page);
  expect([s.mode, s.difficulty, s.cars.length]).toEqual(['race', 'easy', 4]);
  // The computer cars have left the grid.
  expect(s.cars.slice(1).some((c) => c.lap >= 1)).toBe(true);
  await expect(id(page, 'hud-place')).toHaveText(/^Position [1-4]\/4$/);
});

test('rc-racer: driving over a booster pad shows the booster, Space uses it, and the race resumes exactly', async ({ page }) => {
  await expectResumeAfterReload(
    page,
    async (p) => {
      await raceStarts(p);
      // In the garden a car nobody steers rolls over the first row of pads, 3 s after the start. (In the kids' room only after 17 s.)
      await expect(id(p, 'hud-booster')).toBeVisible(SLOW);
      await expect(id(p, 'hud-booster').locator('strong')).toHaveText(/^(Turbo|Rocket|Oil|Spring)$/);
      // What it does stands beside its name.
      await expect(id(p, 'hud-booster-what')).not.toBeEmpty();
      const held = (await id(p, 'hud-booster').textContent()) ?? '';
      await p.keyboard.press('Space');
      // Used: gone, or already replaced by the next pad of the row (each has another booster). A rocket may have hit the car
      // just then; the press then counts when it has stopped spinning. Checked on every frame.
      await p.waitForFunction((was) => {
        const el = document.querySelector<HTMLElement>('[data-testid="hud-booster"]');
        return el !== null && (el.hidden || el.textContent !== was);
      }, held, { polling: 'raf', ...SLOW });
      await p.keyboard.press('p');
      await expect(id(p, 'continue-race')).toBeVisible();
    },
    { track: 'garden-6', difficulty: 'easy', mode: 'race', opponents: 1, boosters: 'fixed', car: 'buggy', laps: 3, autoThrottle: true }
  );
  const s = await saved(page);
  expect(s.pickups).toBe('fixed');
});

test('rc-racer: the bathroom track names its slippery tiles and resumes exactly after a reload', async ({ page }) => {
  await expectResumeAfterReload(
    page,
    async (p) => {
      await hudShows(p, 'hud-surface', 'Tiles: slippery');
      await raceStarts(p);
      await raceReaches(p, 1.2);
      await p.keyboard.press('p');
      await expect(id(p, 'continue-race')).toBeVisible();
    },
    { track: 'bathroom-5', mode: 'time', car: 'truck', laps: 3, autoThrottle: true }
  );
  const s = (await readSave(page, 'rc-racer')) as { state: { track: string } };
  expect(s.state.track).toBe('bathroom-5');
});

test('rc-racer: a building-site race crosses gravel and resumes exactly after a reload', async ({ page }) => {
  await expectResumeAfterReload(
    page,
    async (p) => {
      // Behind the start the road leads over heaps of gravel.
      await tapStart(p);
      await hudShows(p, 'hud-surface', 'Gravel: slides');
      await p.keyboard.press('p');
      await expect(id(p, 'continue-race')).toBeVisible();
    },
    { difficulty: 'medium', track: 'building-site-5', mode: 'race', opponents: 3, boosters: 'fixed', car: 'racer', laps: 3, autoThrottle: true }
  );
  const s = (await readSave(page, 'rc-racer')) as { state: { track: string; cars: unknown[] } };
  expect([s.state.track, s.state.cars.length]).toEqual(['building-site-5', 4]);
});

test('rc-racer: the factory names its conveyor belt and a race there resumes exactly after a reload', async ({ page }) => {
  await expectResumeAfterReload(
    page,
    async (p) => {
      await raceStarts(p);
      await p.keyboard.press('p');
      await expect(id(p, 'continue-race')).toBeVisible();
      await expect.poll(async () => (await saved(p)).phase).toBe('running');
      // The belts lie in the last third of the lap: on from a few metres before them.
      await driveOnFrom(p, { x: 64, y: 9.8, h: Math.PI, vx: -3, vy: 0, w: 0, lap: 1, nextGate: 27 });
      await hudShows(p, 'hud-surface', 'Conveyor belt: carries you along');
      await p.keyboard.press('p');
      await expect(id(p, 'continue-race')).toBeVisible();
    },
    { difficulty: 'easy', track: 'factory-5', mode: 'race', opponents: 1, boosters: 'off', car: 'buggy', laps: 3, autoThrottle: true }
  );
  expect(((await readSave(page, 'rc-racer')) as { state: { track: string } }).state.track).toBe('factory-5');
});

test('rc-racer: parts chosen in the garage are fitted and survive a reload', async ({ page }) => {
  const parts = { tyres: 'offroad', gearing: 'short', weight: 'heavy' };
  await expectResumeAfterReload(
    page,
    async (p) => {
      await raceStarts(p);
      await raceReaches(p, 0.8);
      await p.keyboard.press('p');
      await expect(id(p, 'continue-race')).toBeVisible();
    },
    { track: 'garden-6', mode: 'time', car: 'buggy', ...parts, laps: 3, autoThrottle: true }
  );
  expect((await saved(page)).mods).toEqual(parts);
});

test('rc-racer: on a touch screen the race fills the screen and two thumbs drive it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch devices only; the same zones with a mouse are unit-tested');
  await startRace(page, { mode: 'time', track: 'field-6', car: 'buggy', laps: 3, autoThrottle: false });
  const stage = id(page, 'stage');
  await expect(stage).toHaveClass(/is-full/);
  const box = (await stage.boundingBox())!;
  const view = await page.evaluate(() => [innerWidth, innerHeight]);
  expect([box.x, box.y, Math.round(box.width), Math.round(box.height)]).toEqual([0, 0, ...view]);
  await expect(id(page, 'help')).toContainText('the car accelerates by itself');
  await raceStarts(page);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, points: [number, number][]) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: points.map(([x, y], i) => ({ x: box.width * x, y: box.height * y, id: i })) });
  // No finger down: the car drives off by itself. The left thumb turns it; the start straight of the field runs along +x and a
  // turn to the left is a positive heading. The race is paused with the thumb still down, so the turn cannot go on unseen.
  await raceReaches(page, 1);
  await touch('touchStart', [[0.2, 0.5]]);
  await expect(id(page, 'zone-left')).toHaveClass(/is-down/);
  await raceReaches(page, (await raceClock(page)) + 0.2);
  await page.keyboard.press('p');
  await expect(id(page, 'continue-race')).toBeVisible();
  // The pause is written a moment later than it shows: wait for the save of this very tick.
  const paused = await raceClock(page);
  await expect.poll(async () => Math.floor(((await saved(page)).tick * 100) / 60) / 100, SLOW).toBeCloseTo(paused, 1);
  const [car] = (await saved(page)).cars as unknown as { h: number; vx: number; vy: number }[];
  // Without automatic throttle it would still stand at exactly 0 (it may have met the barrier by now).
  expect(Math.hypot(car!.vx, car!.vy)).toBeGreaterThan(0);
  expect(car!.h).toBeGreaterThan(0);
  await touch('touchEnd', []);
  // Two thumbs at once: one steers, the other brakes.
  await id(page, 'continue-race').click();
  await touch('touchStart', [[0.2, 0.5], [0.8, 0.95]]);
  await expect(id(page, 'zone-brake')).toHaveClass(/is-down/);
  await expect(id(page, 'zone-left')).toHaveClass(/is-down/);
  await touch('touchEnd', []);
  await expect(id(page, 'zone-brake')).not.toHaveClass(/is-down/);
  await id(page, 'pause-icon').click();
  await id(page, 'exit-fullscreen').click();
  await expect(stage).not.toHaveClass(/is-full/);
  await expect(id(page, 'continue-race')).toBeVisible();
});

test('rc-racer: the menu shows pictures of the tracks first, works by keyboard, and keeps the choices and the own races', async ({ page }) => {
  await page.goto('/games/rc-racer');
  // They are drawn one after the other so that the menu itself is there at once: on a busy machine that takes a while.
  await expect(id(page, 'menu').locator('svg[data-preview]')).toHaveCount(12, { timeout: 30_000 });
  // Nothing is wider than the page.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // The focus is on the chosen track: arrows choose, the page behind is one button away, Escape leads back.
  await expect(id(page, 'choose-track').locator('input[value="kids-room-5"]')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(id(page, 'choose-track').locator('input[value="garden-6"]')).toBeChecked();
  await id(page, 'menu-options').focus();
  await page.keyboard.press('Enter');
  await id(page, 'choose-laps').locator('input[value="3"]').check();
  await page.keyboard.press('Escape');
  await expect(id(page, 'menu-options')).toBeFocused();
  await expect(id(page, 'menu-summary')).toContainText('3 laps');
  for (const name of ['start', 'menu-garage', 'menu-options', 'menu-stats']) expect((await id(page, name).boundingBox())!.height, name).toBeGreaterThanOrEqual(44);
  await id(page, 'menu-stats').click();
  await expect(id(page, 'stats-empty')).toBeVisible();
  // The choices are there again after a reload, whether or not the opened game was saved.
  await page.reload();
  const start = page.getByTestId('continue').or(id(page, 'menu'));
  await expect(start.first()).toBeVisible();
  if (await page.getByTestId('continue').isVisible()) await page.getByTestId('continue').click();
  await expect(id(page, 'choose-track').locator('input[value="garden-6"]')).toBeChecked();
});

test('rc-racer: sound begins with the press on Start only, rests in a pause, and stays off when switched off', async ({ page }) => {
  await page.addInitScript(() => {
    const made: AudioContext[] = [];
    Object.assign(window, { madeAudio: made });
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor(o?: AudioContextOptions) {
        super(o);
        made.push(this);
      }
    };
  });
  const audio = () => page.evaluate(() => (window as unknown as { madeAudio: AudioContext[] }).madeAudio.map((c) => c.state));
  await page.goto('/games/rc-racer');
  await expect(id(page, 'menu')).toBeVisible();
  expect(await audio()).toEqual([]);
  await startFromMenu(page, { mode: 'time', laps: 3, autoThrottle: true });
  await expect.poll(audio).toEqual(['running']);
  await raceStarts(page);
  await page.keyboard.press('p');
  await expect(id(page, 'continue-race')).toBeVisible();
  await expect.poll(audio).toEqual(['suspended']);
  await page.keyboard.press('m');
  await expect(id(page, 'sound')).toHaveText('Sound: Off');
  await page.reload();
  await page.getByTestId('continue').click();
  await id(page, 'continue-race').click();
  await expect(id(page, 'overlay')).toBeHidden(SLOW);
  await expect(id(page, 'sound')).toHaveText('Sound: Off');
  expect(await audio()).toEqual([]);
});
