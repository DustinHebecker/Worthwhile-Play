import { expect, test, type Page } from '@playwright/test';
import { readSave, startGame } from '../../packages/testing/src/e2e';
import { en } from '../../packages/games/adventure-b/src/content/en';
import { ADVENTURE_UI_MESSAGES } from '../../packages/adventure-engine/src/view/messages';
import { compile } from '../../packages/adventure-engine/src/compile';
import { initialState, step } from '../../packages/adventure-engine/src/engine';
import type { Action, AdventureState } from '../../packages/adventure-engine/src/types';
import { ADVENTURE_B } from '../../packages/games/adventure-b/src/structure';
import * as W from '../../packages/games/adventure-b/test/walkthrough';

const root = (page: Page) => page.getByTestId('game-root');
const id = (page: Page, testId: string) => root(page).getByTestId(testId);
const text = (key: string): string => en[key] as string;
const PAUSED = ADVENTURE_UI_MESSAGES.en?.['adv.time.paused'] as string;
const RUNNING = ADVENTURE_UI_MESSAGES.en?.['adv.time.running'] as string;

interface SavedAdventure {
  scene: string;
  chapter: number;
  flags: Record<string, number>;
  items: string[];
  ended: string | null;
  time?: { stages: Record<string, number>; room: { id: string; ticks: number; busy: number; objects: Record<string, number>; effects: Record<string, string> } | null };
}
const saved = async (page: Page) => ((await readSave(page, 'adventure-b')) as { state: SavedAdventure }).state;

/**
 * Taps a visible part of a place on the picture (in time rooms, its way-on button and effect badge sit on it, so
 * the tap goes where the place itself shows). A place covered entirely is opened like a keyboard would reach it.
 */
async function tapSpot(page: Page, hs: string): Promise<void> {
  const spot = id(page, `spot-${hs}`);
  await spot.scrollIntoViewIfNeeded();
  const point = await spot.evaluate((el) => {
    const r = el.getBoundingClientRect();
    for (const fy of [0.5, 0.3, 0.7, 0.15, 0.85, 0.4, 0.6, 0.08, 0.92])
      for (const fx of [0.5, 0.3, 0.7, 0.15, 0.85, 0.08, 0.92]) {
        const x = r.left + r.width * fx;
        const y = r.top + r.height * fy;
        if (document.elementFromPoint(x, y) === el) return { x, y };
      }
    return null;
  });
  if (point) await page.mouse.click(point.x, point.y);
  else await spot.dispatchEvent('click');
}

/** Tap a place on the picture and choose an action in the popover that opens there. */
async function tap(page: Page, hs: string, action: string): Promise<void> {
  await tapSpot(page, hs);
  const pop = id(page, 'popover');
  await expect(pop).toBeInViewport();
  await pop.getByTestId(`act-${action}-${hs}`).click();
  await expect(id(page, 'popover')).toHaveCount(0);
}

/** The powers the desk under the picture offers for a thing. */
const powersOf = (page: Page, obj: string): Promise<string[]> =>
  id(page, 'desk').locator(`[data-testid^="desk-"][data-testid$="-${obj}"]`).evaluateAll((els) => els.map((e) => e.getAttribute('data-testid') ?? '').filter((x) => !x.startsWith('desk-state-')));

/**
 * Takes time into the hand: one beat by key, then the room from its start again. From here on nothing moves unless the
 * test lets a beat pass (the step mode of the time bar), so the golden walkthrough plays exactly as in the engine.
 */
async function byHand(page: Page): Promise<void> {
  await expect(id(page, 'time-play')).toBeVisible();
  await page.keyboard.press('n');
  await id(page, 'time-reset').click();
  await expect(id(page, 'time-beat')).toHaveText(/\b0\b/);
}

/** Lets beats pass one by one. */
async function beats(page: Page, n: number): Promise<void> {
  for (let i = 0; i < n; i++) await page.keyboard.press('n');
}

/** Plays a stretch of the walkthrough inside a time room: the desk's switches, the list of things, beats by key. */
async function playRoom(page: Page, actions: readonly Action[]): Promise<void> {
  for (const a of actions) {
    if (a.a === 'wait') await beats(page, a.beats);
    else if (a.a === 'power') await id(page, `desk-${a.power}-${a.obj}`).click();
    else if (a.a === 'release') await id(page, 'desk').locator(`[data-testid$="-${a.obj}"][aria-pressed="true"]`).click();
    else if (a.a === 'use' || a.a === 'take' || a.a === 'useItem' || a.a === 'examine') {
      if (a.a === 'useItem') await select(page, a.item);
      await id(page, `hs-${a.hs}`).click();
      await id(page, `act-${a.a}-${a.hs}`).click();
    } else throw new Error(`not a room move: ${JSON.stringify(a)}`);
  }
}

/** Closes the page in the middle of a room and comes back: the room is exactly as it was, and time stands still. */
async function reloadInRoom(page: Page, effects: Record<string, string>): Promise<void> {
  await expect.poll(async () => (await saved(page)).time?.room?.effects).toEqual(effects);
  // The save follows the last action after a moment: wait until it no longer changes.
  let last = '';
  await expect
    .poll(async () => {
      const [was, now] = [last, JSON.stringify((await saved(page)).time?.room)];
      last = now;
      return was === now;
    }, { intervals: [300] })
    .toBe(true);
  const before = (await saved(page)).time?.room;
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'time-flow')).toHaveText(PAUSED);
  expect((await saved(page)).time?.room).toEqual(before);
  for (const obj of Object.keys(effects)) await expect(id(page, `chip-${obj}`)).toBeVisible();
}

/** Selects an item for use (a tap on another item while one is selected would combine the two). */
async function select(page: Page, item: string): Promise<void> {
  const pressed = root(page).locator('[data-testid^="item-"][aria-pressed="true"]');
  if ((await pressed.count()) > 0 && (await pressed.getAttribute('data-testid')) !== `item-${item}`) await pressed.click();
  if ((await id(page, `item-${item}`).getAttribute('aria-pressed')) !== 'true') await id(page, `item-${item}`).click();
}

async function connect(page: Page, x: string, y: string): Promise<void> {
  if ((await id(page, 'journal').getAttribute('open')) === null) await id(page, 'journal').locator('summary').click();
  await id(page, `clue-${x}`).click();
  await id(page, `clue-${y}`).click();
  await id(page, 'connect').click();
}

/** The bay by tapping: ask Ilo, deduce the safe setting, unseal hold, open the grille, climb in. */
async function playBay(page: Page): Promise<void> {
  await tap(page, 'console', 'talk');
  for (const o of ['what', 'more', 'out', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'log', 'examine');
  await tap(page, 'rig', 'examine');
  await connect(page, 'log-steps', 'rig-limit');
  await tap(page, 'console', 'talk');
  for (const o of ['setting', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'locker', 'use');
  await select(page, 'driver');
  await tap(page, 'grille', 'useItem');
  await tap(page, 'grille', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.duct.name'));
}

const ADV = compile(ADVENTURE_B);
/** Writes a save to the app's IndexedDB (the record shape the app itself wrote). */
async function writeSave(page: Page, record: unknown): Promise<void> {
  await page.evaluate(
    (rec) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('worthwhile-play');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          db.onversionchange = () => db.close();
          const put = db.transaction('saves', 'readwrite').objectStore('saves').put(rec);
          put.onsuccess = () => {
            db.close();
            resolve();
          };
          put.onerror = () => {
            db.close();
            reject(put.error);
          };
        };
      }),
    record
  );
}
/**
 * Starts the adventure at a later chapter: the engine plays the golden walkthrough's earlier chapters (in Node), the
 * result is written as the game's save, and the page resumes it — so each test taps only its own chapter.
 */
async function startAt(page: Page, before: readonly Action[]): Promise<void> {
  await startGame(page, 'adventure-b');
  await expect.poll(async () => (await readSave(page, 'adventure-b')) !== undefined).toBe(true);
  const record = (await readSave(page, 'adventure-b')) as { state: AdventureState };
  const state = before.reduce((s, a) => {
    const r = step(ADV, s, a);
    if (!r.out.ok) throw new Error(`walkthrough step refused: ${JSON.stringify(a)}`);
    return r.state;
  }, initialState(ADV, record.state.seed));
  await writeSave(page, { ...record, state });
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('game-root')).toBeVisible();
  const next = id(page, 'chapter-continue');
  if (await next.isVisible()) await next.click();
}

test('adventure-b: chapter 1 can be played by tapping, through both time rooms, with a reload in the middle of the duct', async ({ page }) => {
  await startGame(page, 'adventure-b');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.bay.name'));
  await playBay(page);
  // The vent duct (hold, capacity 1), played in the picture: the time bar right under it, a first-time tip, and Ilo,
  // along in the tuner, saying what the tuner does here and which fan to watch. Time stands still until you let it run.
  await expect(id(page, 'outcome')).toContainText(text('scene.duct.enter.0'));
  await expect(id(page, 'time-bar')).toBeInViewport();
  await expect(id(page, 'coach')).toBeVisible();
  await expect(id(page, 'mark-fan-a')).toBeVisible();
  await expect(id(page, 'time-flow')).toHaveText(PAUSED);
  await byHand(page);
  // The way on is labelled on the picture; not yet open. The near fan's gap reaches the floor after two beats.
  await expect(id(page, 'way-crawl')).toHaveClass(/wp-adv__way--closed/);
  await beats(page, 2);
  await expect(id(page, 'desk-state-fan-a')).toHaveText(text('obj.fan-a.open'));
  await expect(id(page, 'way-crawl')).toHaveClass(/wp-adv__way--open/);
  await expect(id(page, 'way-crawl')).toContainText(text('hs.duct.crawl.way.use'));
  // One tap on the fan holds it, no menu.
  await tapSpot(page, 'fan-a');
  await expect(id(page, 'popover')).toHaveCount(0);
  await expect(id(page, 'chip-fan-a')).toBeVisible();
  await id(page, 'way-crawl').click();
  await expect(id(page, 'time-state-crawler')).toHaveText(text('obj.crawler.in-a'));
  await reloadInRoom(page, { 'fan-a': 'hold' });
  await expect(id(page, 'time-state-crawler')).toHaveText(text('obj.crawler.in-a'));
  await beats(page, 1);
  await id(page, 'way-crawl').click();
  await expect(id(page, 'time-state-crawler')).toHaveText(text('obj.crawler.middle'));
  await expect(id(page, 'outcome')).toContainText(text('hs.duct.crawl.use.1'));
  // The device manages one thing: a tap on the far fan, its gap at the floor, lets go of the near one by itself.
  for (let i = 0; i < 6 && (await id(page, 'desk-state-fan-b').textContent()) !== text('obj.fan-b.open'); i++) await beats(page, 1);
  await expect(id(page, 'desk-state-fan-b')).toHaveText(text('obj.fan-b.open'));
  await tapSpot(page, 'fan-b');
  await expect(id(page, 'chip-fan-b')).toBeVisible();
  await expect(id(page, 'chip-fan-a')).toHaveCount(0);
  await id(page, 'way-crawl').click();
  await id(page, 'way-crawl').click();
  // The outer ring: the fold through the window, the chief's plan, Ilo; the card alone does not unseal slow.
  await expect(id(page, 'scene-name')).toHaveText(text('scene.ring.name'));
  await tap(page, 'window', 'examine');
  await expect(id(page, 'outcome')).toContainText(text('hs.ring.window.examine.0'));
  await tap(page, 'board', 'examine');
  await tap(page, 'speaker', 'talk');
  for (const o of ['lab', 'more', 'chief', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'jacket', 'take');
  await select(page, 'card');
  await tap(page, 'dock', 'useItem');
  await expect(id(page, 'outcome')).toContainText(text('hs.ring.dock.item.card.1'));
  // The recorder and the port: three beats against four moves; slowed, six. Then the dock takes the card.
  await tap(page, 'jacket', 'examine');
  await tap(page, 'lab-door', 'examine');
  await connect(page, 'chief-voice', 'lab-timing');
  await select(page, 'card');
  await tap(page, 'dock', 'useItem');
  await expect(id(page, 'outcome')).toContainText(text('hs.ring.dock.item.card.0'));
  await tap(page, 'lab-door', 'use');
  await expect(id(page, 'outcome')).toContainText(text('hs.ring.lab-door.use.1'));
  // The shear lab (slow). Without slow the shutter wins: harmless, and Reset room sets everything back.
  await expect(id(page, 'scene-name')).toHaveText(text('scene.lab.name'));
  await expect(id(page, 'time-flow')).toHaveText(PAUSED);
  await expect(id(page, 'coach')).toHaveCount(0);
  await byHand(page);
  // The shutter is marked for slow only: hold is not offered.
  expect(await powersOf(page, 'shutter')).toEqual(['desk-slow-shutter']);
  await expect(id(page, 'way-doorway')).toBeInViewport();
  await id(page, 'way-plate').click();
  await beats(page, 3);
  await expect(id(page, 'time-failed')).toBeVisible();
  await expect(id(page, 'outcome')).toContainText(text('room.lab.failed.0'));
  await id(page, 'time-reset').click();
  await expect(id(page, 'time-state-shutter')).toHaveText(text('obj.shutter.open'));
  await tapSpot(page, 'shutter');
  await expect(id(page, 'chip-shutter')).toBeVisible();
  // The ways on follow what works now: step off, unclamp, take, duck out.
  for (const hs of ['plate', 'core', 'core', 'doorway']) {
    await expect(id(page, `way-${hs}`)).toHaveClass(/wp-adv__way--open/);
    await id(page, `way-${hs}`).click();
  }
  await expect(id(page, 'scene-name')).toHaveText(text('scene.ring.name'));
  await select(page, 'core');
  await tap(page, 'dock', 'useItem');
  // The chapter turn: the fold pulls the technician to the Bronze-Age hill.
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.scene, s.chapter, s.time?.stages]; }).toEqual([null, 'hill', 1, { duct: 1, lab: 1 }]);
  await id(page, 'chapter-continue').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.hill.name'));
  await expect(id(page, 'era')).toContainText(text('era.bronze.name'));
});

/** Waits, frame by frame, until a thing in the running room shows a state (a player watching the picture). */
async function when(page: Page, obj: string, state: string): Promise<void> {
  await page.waitForFunction(([testId, words]) => document.querySelector(`[data-testid="${testId}"]`)?.textContent === words, [`desk-state-${obj}`, text(`obj.${obj}.${state}`)] as const, { timeout: 20_000 });
}

test('adventure-b: the duct in running time: Play, a tap holds a fan, the hands follow one another; time waits while you read, and Reset room starts over', async ({ page }) => {
  await startAt(page, W.BAY_WALK);
  await expect(id(page, 'time-flow')).toHaveText(PAUSED);
  await expect(id(page, 'time-beat')).toHaveText(/\b0\b/);
  // Let time run: the fans turn by themselves. Pause, and they stand still.
  await id(page, 'time-play').click();
  await expect(id(page, 'time-flow')).toHaveText(RUNNING);
  await when(page, 'fan-a', 'open');
  await tapSpot(page, 'fan-a');
  await expect(id(page, 'chip-fan-a')).toBeVisible();
  // Two taps in a row: the second move waits until the hands are free. The held fan keeps its gap open meanwhile.
  await id(page, 'way-crawl').click();
  await id(page, 'way-crawl').click();
  await expect(id(page, 'time-state-crawler')).toHaveText(text('obj.crawler.middle'), { timeout: 10_000 });
  // While you read, time waits (here: in the journal).
  await id(page, 'journal').locator('summary').click();
  const read = await id(page, 'time-beat').textContent();
  await page.waitForTimeout(2_500);
  await expect(id(page, 'time-beat')).toHaveText(read ?? '');
  await id(page, 'journal').locator('summary').click();
  // Reset room starts it over, standing still; nothing outside the room is lost.
  await id(page, 'time-reset').click();
  await expect(id(page, 'time-flow')).toHaveText(PAUSED);
  await expect(id(page, 'time-state-crawler')).toHaveText(text('obj.crawler.mouth'));
  // Once more, all the way: hold the near fan, crawl past, hold the far fan (the near one is let go by itself), crawl out.
  await id(page, 'time-play').click();
  await when(page, 'fan-a', 'open');
  await tapSpot(page, 'fan-a');
  await id(page, 'way-crawl').click();
  await id(page, 'way-crawl').click();
  await expect(id(page, 'time-state-crawler')).toHaveText(text('obj.crawler.middle'), { timeout: 10_000 });
  await when(page, 'fan-b', 'open');
  await tapSpot(page, 'fan-b');
  await expect(id(page, 'chip-fan-a')).toHaveCount(0);
  await id(page, 'way-crawl').click();
  await id(page, 'way-crawl').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.ring.name'), { timeout: 10_000 });
  await expect(id(page, 'outcome')).toContainText(text('room.duct.solved.0'));
});

test('adventure-b: chapter 2 (the Bronze-Age site) can be played by tapping, with rewinds and a reload in the middle of the river', async ({ page }) => {
  await startAt(page, W.CHAPTER_1_WALK);
  await expect(id(page, 'scene-name')).toHaveText(text('scene.hill.name'));
  // The elder answers gestures: the chip of the cracked stone, held to the tuner, unseals rewind.
  await tap(page, 'elder', 'talk');
  for (const o of ['tuner', 'more', 'circle', 'bye']) await id(page, `opt-${o}`).click();
  await id(page, 'item-tuner').click();
  await id(page, 'item-shard').click();
  await expect(id(page, 'outcome')).toContainText(text('combo.shard.tuner.0'));
  // The painted hide + what rewind does: the plan, shown to the elder, opens the river.
  await tap(page, 'hide', 'examine');
  await connect(page, 'hide-signs', 'rewind-rule');
  await tap(page, 'elder', 'talk');
  for (const o of ['plan', 'bye']) await id(page, `opt-${o}`).click();
  // The quarry: free the slab, climb down (it has cracked by then), rewind it back across the crack, cross.
  await tap(page, 'quarry-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.quarry.name'));
  expect(await powersOf(page, 'slab')).toEqual(['desk-rewind-slab']);
  await byHand(page);
  await playRoom(page, W.QUARRY_WALK.slice(1, 4));
  await expect(id(page, 'time-state-slab')).toHaveText(text('obj.slab.cracked'));
  // One tap: the slab runs backwards, a state each beat.
  await tapSpot(page, 'slab');
  await expect(id(page, 'chip-slab')).toBeVisible();
  await beats(page, 1);
  await expect(id(page, 'time-state-slab')).toHaveText(text('obj.slab.across'));
  await playRoom(page, W.QUARRY_WALK.slice(6));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.hill.name'));
  await expect(id(page, 'item-packers')).toBeVisible();
  // The river bend: load the beam as the raft brushes the bank; it rides on to the rapids.
  await tap(page, 'river-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.river.name'));
  await byHand(page);
  await playRoom(page, W.RIVER_WALK.slice(1, 3));
  await expect(id(page, 'time-state-raft')).toHaveText(text('obj.raft.bend'));
  await expect(id(page, 'time-state-beam')).toHaveText(text('obj.beam.loaded'));
  // Closing the page mid-room loses nothing: the room resumes exactly, its rewind memory included.
  await reloadInRoom(page, {});
  await expect(id(page, 'time-state-beam')).toHaveText(text('obj.beam.loaded'));
  // The raft runs backwards: upstream to the landing, beam and all.
  await playRoom(page, W.RIVER_WALK.slice(3));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.hill.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.river.solved.0'));
  // The stone circle: the boulder hauls the stone up; hold it, pack the pit, rewind the boulder back to the pit.
  await tap(page, 'circle-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.circle.name'));
  await byHand(page);
  await playRoom(page, W.CIRCLE_WALK.slice(1, 5));
  await expect(id(page, 'time-state-stone')).toHaveText(text('obj.stone.upright'));
  await expect(id(page, 'time-state-pit')).toHaveText(text('obj.pit.filled'));
  await playRoom(page, W.CIRCLE_WALK.slice(5));
  // The stone stands: the chapter screen (a natural stopping point), then the fold carries on to the harbour.
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect(root(page)).toContainText(text('room.circle.solved.0'));
  await expect(root(page)).toContainText(text('chapter.site'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.scene, s.chapter, s.flags['stone-raised']]; }).toEqual([null, 'quay', 2, 1]);
  await id(page, 'chapter-continue').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.quay.name'));
  await expect(id(page, 'era')).toContainText(text('era.harbour.name'));
});

test('adventure-b: chapter 3 (the harbour town) can be played by tapping, with hasten, two effects at once and a reload in the crane yard', async ({ page }) => {
  await startAt(page, [...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK]);
  await expect(id(page, 'scene-name')).toHaveText(text('scene.quay.name'));
  await expect(id(page, 'era')).toContainText(text('era.harbour.name'));
  // The harbour master lends her spyglass; the circle on the hill, whole, unseals hasten.
  await tap(page, 'master', 'talk');
  for (const o of ['tide', 'more', 'brig', 'bye']) await id(page, `opt-${o}`).click();
  await select(page, 'spyglass');
  await tap(page, 'hill', 'useItem');
  await expect(id(page, 'outcome')).toContainText(text('hs.quay.hill.item.spyglass.0'));
  // The lock-keeper's board + what hasten does: the plan, told to the harbour master, opens the lock.
  await tap(page, 'board', 'examine');
  await connect(page, 'lock-board', 'hasten-rule');
  await tap(page, 'master', 'talk');
  for (const o of ['plan', 'bye']) await id(page, `opt-${o}`).click();
  // The crane yard: hold the second crane's arm, let the crate land, roll the cask in.
  await tap(page, 'yard-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.yard.name'));
  expect(await powersOf(page, 'crate')).toEqual(['desk-rewind-crate']);
  await byHand(page);
  await playRoom(page, W.YARD_WALK.slice(1, 4));
  await expect(id(page, 'time-state-crate')).toHaveText(text('obj.crate.ground'));
  await expect(id(page, 'time-state-cask')).toHaveText(text('obj.cask.crate'));
  // Closing the page mid-room loses nothing: the room resumes exactly, the hold and the rewind memory included.
  await reloadInRoom(page, { arm: 'hold' });
  // The crate runs backwards: up to the hook, cask and all.
  await playRoom(page, W.YARD_WALK.slice(4));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.quay.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.yard.solved.0'));
  // The lock: hasten the stalled tide until it rises, release it, let it come level, slow it, open and heave.
  await tap(page, 'lock-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.lock.name'));
  expect(await powersOf(page, 'tide')).toEqual(['desk-slow-tide', 'desk-hasten-tide']);
  await byHand(page);
  await playRoom(page, W.LOCK_WALK.slice(1, 6));
  await expect(id(page, 'time-state-tide')).toHaveText(text('obj.tide.level'));
  await playRoom(page, W.LOCK_WALK.slice(6));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.quay.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.lock.solved.0'));
  await expect.poll(async () => (await saved(page)).flags['capacity']).toBe(2);
  // The harbour wall: hasten the fog and hold the fuse at the same time.
  await tap(page, 'master', 'talk');
  for (const o of ['gun', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'wall-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.wall.name'));
  await byHand(page);
  await playRoom(page, W.WALL_WALK.slice(1));
  // The brig crosses the bar: the chapter screen, then the fold carries the technician forward to the station.
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect(root(page)).toContainText(text('room.wall.solved.0'));
  await expect(root(page)).toContainText(text('chapter.harbour'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.scene, s.chapter, s.flags['brig-sailed']]; }).toEqual([null, 'bay', 3, 1]);
  await id(page, 'chapter-continue').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.bay.name'));
  await expect(id(page, 'era')).toContainText(text('era.now.name'));
});

test('adventure-b: chapter 4 (the station, changed) can be played by tapping, with three effects at once and a reload in the stores', async ({ page }) => {
  await startAt(page, [...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK, ...W.CHAPTER_3_WALK]);
  await expect(id(page, 'scene-name')).toHaveText(text('scene.bay.name'));
  await expect(id(page, 'era')).toContainText(text('era.now.name'));
  // The changed bay: the log reaches back to the founding charter; Ilo knows a new history; the bulkhead opens.
  await tap(page, 'log', 'examine');
  await expect(id(page, 'outcome')).toContainText(text('hs.bay.log.examine.1'));
  await tap(page, 'console', 'talk');
  for (const o of ['changed', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.spine.name'));
  await tap(page, 'speaker', 'talk');
  for (const o of ['core', 'bye']) await id(page, `opt-${o}`).click();
  // The stores (two effects at once): hold the trolley over the belt, slow the canister.
  await tap(page, 'stores-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.stores.name'));
  expect(await powersOf(page, 'canister')).toEqual(['desk-slow-canister']);
  await byHand(page);
  await playRoom(page, W.STORES_WALK.slice(1, 4));
  // Closing the page mid-room loses nothing: the room resumes exactly, both effects included.
  await reloadInRoom(page, { trolley: 'hold', canister: 'slow' });
  await playRoom(page, W.STORES_WALK.slice(4, 5));
  await expect(id(page, 'time-state-canister')).toHaveText(text('obj.canister.under'));
  await playRoom(page, W.STORES_WALK.slice(5));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.spine.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.stores.solved.0'));
  // The core lift: hold the cage at the landing, pour the resin, hasten it hard.
  await tap(page, 'lift-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.lift.name'));
  await byHand(page);
  await playRoom(page, W.LIFT_WALK.slice(1));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.spine.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.lift.solved.0'));
  // The anchor's ninth pylon + the founding charter: the tuner held to the pylon opens a third slot.
  await tap(page, 'anchor', 'examine');
  await connect(page, 'founding', 'anchor-stone');
  await select(page, 'tuner');
  await tap(page, 'anchor', 'useItem');
  await expect(id(page, 'outcome')).toContainText(text('hs.spine.anchor.item.tuner.1'));
  await expect.poll(async () => (await saved(page)).flags['capacity']).toBe(3);
  // The shear core: hold the ring, slow the shield, hasten the cell — three at once.
  await tap(page, 'lift-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.shear.name'));
  await byHand(page);
  await playRoom(page, W.SHEAR_WALK.slice(1, 5));
  await expect(id(page, 'time-state-cell')).toHaveText(text('obj.cell.full'));
  await playRoom(page, W.SHEAR_WALK.slice(5));
  // The recorder wakes: the chapter screen, then the fold opens onto the night of the calibration (chapter 5).
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect(root(page)).toContainText(text('room.shear.solved.0'));
  await expect(root(page)).toContainText(text('chapter.changed'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.scene, s.flags['recorder-woken']]; }).toEqual([null, 4, 'night-bay', 1]);
});

test('adventure-b: chapter 5 (the calibration night) can be played by tapping, with three effects at once and a reload in the lab', async ({ page }) => {
  await startAt(page, [...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK, ...W.CHAPTER_3_WALK, ...W.CHAPTER_4_WALK]);
  await expect(id(page, 'scene-name')).toHaveText(text('scene.night-bay.name'));
  await expect(id(page, 'era')).toContainText(text('era.calibration.name'));
  // The deviation: the live log's clock is a beat ahead of the recording; deduced, the open grille can be followed.
  await tap(page, 'grille', 'use');
  await expect(id(page, 'outcome')).toContainText(text('hs.night-bay.grille.use.2'));
  await tap(page, 'log', 'examine');
  await expect(id(page, 'outcome')).toContainText(text('hs.night-bay.log.examine.0'));
  await connect(page, 'night-record', 'night-clock');
  await tap(page, 'grille', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.night-duct.name'));
  // The duct (hold + rewind): past the held fan, the brass cap has dropped through the grate — rewind it back.
  await byHand(page);
  await playRoom(page, W.NIGHT_DUCT_WALK.slice(0, 4));
  await expect(id(page, 'time-state-lens')).toHaveText(text('obj.lens.grate'));
  await playRoom(page, W.NIGHT_DUCT_WALK.slice(4));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.night-ring.name'));
  // The lab (slow + hasten at once): hasten the frost off the cover, slow the heat shutter.
  await tap(page, 'lab-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.night-lab.name'));
  await byHand(page);
  await playRoom(page, W.NIGHT_LAB_WALK.slice(0, 2));
  // Closing the page mid-room loses nothing: the room resumes exactly, both effects included.
  await reloadInRoom(page, { frost: 'hasten', 'night-shutter': 'slow' });
  await playRoom(page, W.NIGHT_LAB_WALK.slice(2, 3));
  await expect(id(page, 'time-state-frost')).toHaveText(text('obj.frost.clear'));
  await playRoom(page, W.NIGHT_LAB_WALK.slice(3));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.night-ring.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.night-lab.solved.0'));
  // Back in the bay: the chief, told what the deviations mean, opens the rig.
  if ((await id(page, 'map').getAttribute('open')) === null) await id(page, 'map').locator('summary').click();
  await id(page, 'travel-night-bay').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.night-bay.name'));
  await tap(page, 'chief', 'talk');
  for (const o of ['layer', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'rig', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.night-rig.name'));
  // Inside the rig: hold the ring, slow the vent, hasten the glass.
  await byHand(page);
  await playRoom(page, W.NIGHT_RIG_WALK);
  // The switch flips with no hand on it: the chapter screen, then the fold carries the technician on to the founding.
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect(root(page)).toContainText(text('room.night-rig.solved.0'));
  await expect(root(page)).toContainText(text('chapter.night'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.flags['night-seen'], s.scene]; }).toEqual([null, 5, 1, 'found-spine']);
});

test('adventure-b: chapter 6 (the founding) can be played by tapping, with riding, three effects at once and a reload at the socket', async ({ page }) => {
  await startAt(page, [...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK, ...W.CHAPTER_3_WALK, ...W.CHAPTER_4_WALK, ...W.CHAPTER_5_WALK]);
  await expect(id(page, 'scene-name')).toHaveText(text('scene.found-spine.name'));
  await expect(id(page, 'era')).toContainText(text('era.founding.name'));
  // The anchor tuned to the circle because of the brig's log; the engineer tells what the ninth pylon needs.
  await tap(page, 'anchor', 'examine');
  await expect(id(page, 'outcome')).toContainText(text('hs.found-spine.anchor.examine.0'));
  await tap(page, 'workshop-door', 'use');
  await expect(id(page, 'outcome')).toContainText(text('hs.found-spine.workshop-door.use.1'));
  await tap(page, 'engineer', 'talk');
  for (const o of ['ninth', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'workshop-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.workshop.name'));
  // The workshop: the tuner itself and the interlock's note; the charter names two strangers; the deduction.
  await tap(page, 'bench', 'examine');
  await expect(id(page, 'outcome')).toContainText(text('hs.workshop.bench.examine.0'));
  await select(page, 'cap');
  await tap(page, 'bench', 'useItem');
  await expect(id(page, 'outcome')).toContainText(text('hs.workshop.bench.item.cap.0'));
  await tap(page, 'charter', 'examine');
  await connect(page, 'interlock-note', 'marked-switch');
  await expect(root(page)).toContainText(text('deduce.interlock-note.marked-switch.0'));
  await tap(page, 'door', 'use');
  await tap(page, 'engineer', 'talk');
  for (const o of ['line', 'bye']) await id(page, `opt-${o}`).click();
  if ((await id(page, 'map').getAttribute('open')) === null) await id(page, 'map').locator('summary').click();
  await id(page, 'travel-workshop').click();
  await tap(page, 'crates', 'take');
  await expect(id(page, 'outcome')).toContainText(text('hs.workshop.crates.take.0'));
  await tap(page, 'door', 'use');
  await tap(page, 'ninth', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.hoist.name'));
  // The hoist (hold + rewind): the core rides up on the rewound pallet while the collar is held hot.
  await byHand(page);
  await playRoom(page, W.HOIST_WALK.slice(0, 3));
  await expect(id(page, 'time-state-hoist-core')).toHaveText(text('obj.hoist-core.pallet'));
  await expect(id(page, 'time-rests-hoist-core')).toHaveCount(1);
  await playRoom(page, W.HOIST_WALK.slice(3, 5));
  await expect(id(page, 'time-state-hoist-core')).toHaveText(text('obj.hoist-core.seated'));
  await playRoom(page, W.HOIST_WALK.slice(5));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.found-spine.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.hoist.solved.0'));
  // The raising (hold + slow at once): slow the grout, hold the pylon over the socket — then close the page.
  await tap(page, 'ninth', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.raise.name'));
  await byHand(page);
  await playRoom(page, W.RAISE_WALK.slice(1, 4));
  await expect(id(page, 'time-state-swing')).toHaveText(text('obj.swing.over'));
  await reloadInRoom(page, { grout: 'slow', swing: 'hold' });
  // Back in the room time stands still; the first turn of the winch sets it running, the second waits for the hands.
  await playRoom(page, W.RAISE_WALK.slice(4));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.found-spine.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.raise.solved.0'));
  // The wedging (hold + slow + hasten at once).
  await tap(page, 'ninth', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.wedge.name'));
  // Bring the two hammers into step (slow the light one, hasten the ram), pull the signal, hold the pylon plumb.
  await byHand(page);
  await playRoom(page, W.WEDGE_WALK.slice(1, 6));
  await expect(id(page, 'time-state-signal')).toHaveText(text('obj.signal.pulled'));
  await expect(id(page, 'time-state-sway')).toHaveText(text('obj.sway.plumb'));
  await playRoom(page, W.WEDGE_WALK.slice(6));
  // The ninth pylon is wedged, your mark on its core: the chapter screen, then the fold carries the technician on to the
  // harbour, decades later.
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect(root(page)).toContainText(text('room.wedge.solved.0'));
  await expect(root(page)).toContainText(text('chapter.founding'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.flags['ninth-set'], s.scene]; }).toEqual([null, 6, 1, 'late-quay']);
});

test('adventure-b: chapter 7 (the harbour, decades later) can be played by tapping, breaking open and mending, and a reload below the wall', async ({ page }) => {
  await startAt(page, [...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK, ...W.CHAPTER_3_WALK, ...W.CHAPTER_4_WALK, ...W.CHAPTER_5_WALK, ...W.CHAPTER_6_WALK]);
  await expect(id(page, 'scene-name')).toHaveText(text('scene.late-quay.name'));
  await expect(id(page, 'era')).toContainText(text('era.harbour-late.name'));
  // The old brig came home because she once sailed; the harbour master tells what happened to her.
  await tap(page, 'brig', 'examine');
  await expect(id(page, 'outcome')).toContainText(text('hs.late-quay.brig.examine.0'));
  await tap(page, 'wall-path', 'use');
  await expect(id(page, 'outcome')).toContainText(text('hs.late-quay.wall-path.use.2'));
  await tap(page, 'master', 'talk');
  for (const o of ['brig', 'bye']) await id(page, `opt-${o}`).click();
  // The deduction: the stern locker + the rewind rule, told to the harbour master; down to the brig.
  await connect(page, 'stern-locker', 'rewind-rule');
  await expect(root(page)).toContainText(text('deduce.rewind-rule.stern-locker.0'));
  await tap(page, 'master', 'talk');
  for (const o of ['mend', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'wall-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.late-wall.name'));
  // Below the wall: hasten the stern open, slow the flood — then close the page.
  await byHand(page);
  await playRoom(page, W.LATE_WALL_WALK.slice(0, 2));
  await reloadInRoom(page, { stern: 'hasten', flood: 'slow' });
  // Release the stern before it falls apart, prise the log out and take it, then rewind the stern to whole.
  await playRoom(page, W.LATE_WALL_WALK.slice(2, 6));
  await expect(id(page, 'time-state-log-box')).toHaveText(text('obj.log-box.carried'));
  await playRoom(page, W.LATE_WALL_WALK.slice(6));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.late-quay.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.late-wall.solved.0'));
  // The log read with the harbour master: the line the station's copy lacks.
  await tap(page, 'master', 'talk');
  for (const o of ['log', 'bye']) await id(page, `opt-${o}`).click();
  await expect(root(page)).toContainText(text('clue.second-line'));
  await tap(page, 'yard-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.late-yard.name'));
  // The yard (slow, then hold): slowed, the jib stops over the lighter; held there, the block goes down in two turns.
  await byHand(page);
  await playRoom(page, W.LATE_YARD_WALK.slice(0, 2));
  await expect(id(page, 'time-state-jib')).toHaveText(text('obj.jib.lighter'));
  await playRoom(page, W.LATE_YARD_WALK.slice(2));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.late-quay.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.late-yard.solved.0'));
  // The lock (hold + rewind): hold the brig, let the flood lift her, heave her in, take the flood back.
  await tap(page, 'lock-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.late-lock.name'));
  await byHand(page);
  await playRoom(page, W.LATE_LOCK_WALK.slice(1, 4));
  await expect(id(page, 'time-state-old-brig')).toHaveText(text('obj.old-brig.docked'));
  await playRoom(page, W.LATE_LOCK_WALK.slice(4));
  // The brig on the blocks in the dock: the chapter screen; then the fold carries on to the hill, generations later.
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect(root(page)).toContainText(text('room.late-lock.solved.0'));
  await expect(root(page)).toContainText(text('chapter.harbour-late'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.scene, s.flags['log-saved'], s.flags['brig-home']]; }).toEqual([null, 7, 'hill-late', 1, 1]);
});

test('adventure-b: chapter 8 (the hill, generations later) can be played by tapping, a grove grown with three effects and a reload at the bend', async ({ page }) => {
  await startAt(page, [...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK, ...W.CHAPTER_3_WALK, ...W.CHAPTER_4_WALK, ...W.CHAPTER_5_WALK, ...W.CHAPTER_6_WALK, ...W.CHAPTER_7_WALK]);
  await expect(id(page, 'scene-name')).toHaveText(text('scene.hill-late.name'));
  await expect(id(page, 'era')).toContainText(text('era.bronze-late.name'));
  // Two strangers on the story post; the scratch on the stone you raised runs on under the packing.
  await tap(page, 'post', 'examine');
  await expect(id(page, 'outcome')).toContainText(text('hs.hill-late.post.examine.0'));
  await tap(page, 'stones', 'examine');
  await expect(id(page, 'outcome')).toContainText(text('hs.hill-late.stones.examine.0'));
  await tap(page, 'quarry-path', 'use');
  await expect(id(page, 'outcome')).toContainText(text('hs.hill-late.quarry-path.use.2'));
  // The deduction, acted out for the keeper: she gives the seed basket.
  await connect(page, 'hill-strangers', 'diamond-scratch');
  await expect(root(page)).toContainText(text('deduce.diamond-scratch.hill-strangers.0'));
  await tap(page, 'keeper', 'talk');
  for (const o of ['raised', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'quarry-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.quarry-late.name'));
  // The quarry (hasten + rewind): the basket rides up the growing oak, fills, and comes down as its years are taken back.
  await byHand(page);
  await playRoom(page, W.QUARRY_LATE_WALK.slice(0, 3));
  await expect(id(page, 'time-state-seed-basket')).toHaveText(text('obj.seed-basket.full'));
  await playRoom(page, W.QUARRY_LATE_WALK.slice(3, 6));
  await expect(id(page, 'time-state-oak')).toHaveText(text('obj.oak.sapling'));
  await playRoom(page, W.QUARRY_LATE_WALK.slice(6));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.hill-late.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.quarry-late.solved.0'));
  // The river bend (hold + rewind): the stakes root, the willows are held low — then close the page.
  await tap(page, 'river-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.river-late.name'));
  await byHand(page);
  await playRoom(page, W.RIVER_LATE_WALK.slice(1, 3));
  await reloadInRoom(page, { withies: 'hold' });
  // The flood ebbs; taken back, it comes again and its silt stays.
  await playRoom(page, W.RIVER_LATE_WALK.slice(3));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.hill-late.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.river-late.solved.0'));
  // The slope below the circle: slow the slope, plant, hasten the grove, hold the year.
  await tap(page, 'circle-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.circle-late.name'));
  await byHand(page);
  await playRoom(page, W.CIRCLE_LATE_WALK.slice(1));
  // The grove binds the slope: the chapter screen; then the fold carries on into the station now.
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect(root(page)).toContainText(text('room.circle-late.solved.0'));
  await expect(root(page)).toContainText(text('chapter.grove'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.scene, s.flags['grove-grown']]; }).toEqual([null, 8, 'keel', 1]);
});

test('adventure-b: chapter 9 (the second traveller’s trail) can be played by tapping, around her effects, with a reload in the cargo spur', async ({ page }) => {
  await startAt(page, [...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK, ...W.CHAPTER_3_WALK, ...W.CHAPTER_4_WALK, ...W.CHAPTER_5_WALK, ...W.CHAPTER_6_WALK, ...W.CHAPTER_7_WALK, ...W.CHAPTER_8_WALK]);
  await expect(id(page, 'scene-name')).toHaveText(text('scene.keel.name'));
  await expect(id(page, 'era')).toContainText(text('era.now.name'));
  // The trail of worn diamonds; the shimmer stays shut, the hydroponics door frozen.
  await tap(page, 'marks', 'examine');
  await expect(id(page, 'outcome')).toContainText(text('hs.keel.marks.examine.0'));
  await tap(page, 'shimmer', 'use');
  await expect(id(page, 'outcome')).toContainText(text('hs.keel.shimmer.use.1'));
  await tap(page, 'hydro-door', 'use');
  await expect(id(page, 'outcome')).toContainText(text('hs.keel.hydro-door.use.2'));
  await tap(page, 'spur-hatch', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.spur.name'));
  // The cargo spur: her hold keeps your tuner off the hatch; when it has faded, yours takes over.
  await byHand(page);
  await id(page, 'desk-hold-hatch').click();
  await expect(id(page, 'outcome')).toContainText(text('obj.hatch.blocked.0'));
  await playRoom(page, W.SPUR_WALK.slice(0, 2));
  await expect(id(page, 'time-state-echo-hatch')).toHaveText(text('obj.echo-hatch.faded'));
  await reloadInRoom(page, { hatch: 'hold' });
  await beats(page, 1);
  await playRoom(page, W.SPUR_WALK.slice(2));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.keel.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.spur.solved.0'));
  // The worn cap in the chief's cradle.
  await id(page, 'item-cap').click();
  await id(page, 'item-cradle').click();
  await expect(id(page, 'outcome')).toContainText(text('combo.cap.cradle.0'));
  // Hydroponics (hold + hasten): hasten the ice while her hold keeps the drain open, then hold the drain.
  await tap(page, 'hydro-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.hydro.name'));
  await byHand(page);
  await playRoom(page, W.HYDRO_WALK);
  await expect(id(page, 'scene-name')).toHaveText(text('scene.keel.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.hydro.solved.0'));
  await select(page, 'node');
  await tap(page, 'speaker', 'useItem');
  await expect(id(page, 'outcome')).toContainText(text('hs.keel.speaker.item.node.0'));
  await connect(page, 'cap-seat', 'worn-frame');
  await expect(root(page)).toContainText(text('deduce.cap-seat.worn-frame.0'));
  // The relay bay: slow the hum, hasten the reel; her echo grips the fold, then hold it.
  await tap(page, 'relay-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.relay.name'));
  await byHand(page);
  await playRoom(page, W.RELAY_WALK);
  await expect(id(page, 'scene-name')).toHaveText(text('scene.keel.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.relay.solved.0'));
  // The second deduction, told to Ilo: the fold opens; step into it — the chapter screen.
  await connect(page, 'chief-tuner', 'older-voice');
  await expect(root(page)).toContainText(text('deduce.chief-tuner.older-voice.0'));
  await tap(page, 'speaker', 'talk');
  for (const o of ['older', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'shimmer', 'use');
  await expect(root(page)).toContainText(text('chapter.trail'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.scene, s.flags['trail-done']]; }).toEqual([null, 9, 'far-bay', 1]);
});

test('adventure-b: chapter 10 (the station far in the future) can be played by tapping, with four effects at once and a reload in the heart', async ({ page }) => {
  await startAt(page, W.chapters(1, 9));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.far-bay.name'));
  await expect(id(page, 'era')).toContainText(text('era.far.name'));
  await tap(page, 'ring-door', 'use');
  await expect(id(page, 'outcome')).toContainText(text('hs.far-bay.ring-door.use.2'));
  await tap(page, 'garden-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.far-garden.name'));
  // The wild garden: three hastened beats bring the vines round to their withering; held there, they let you in.
  await byHand(page);
  await playRoom(page, W.FAR_GARDEN_WALK.slice(1, 3));
  await expect(id(page, 'time-state-vines')).toHaveText(text('obj.vines.withered'));
  await playRoom(page, W.FAR_GARDEN_WALK.slice(3));
  await expect(id(page, 'outcome')).toContainText(text('room.far-garden.solved.0'));
  // The fresh cell wakes old Ilo; the ring opens.
  await select(page, 'battery');
  await tap(page, 'lens', 'useItem');
  await expect(id(page, 'outcome')).toContainText(text('hs.far-bay.lens.item.battery.0'));
  await tap(page, 'ring-door', 'use');
  // The broken ring (hold + rewind): hold the panel clear, rewind the chart within reach, hook it, reel it in.
  await byHand(page);
  await playRoom(page, W.FAR_RING_WALK.slice(1, 6));
  await expect(id(page, 'time-state-chart')).toHaveText(text('obj.chart.hooked'));
  await playRoom(page, W.FAR_RING_WALK.slice(6));
  await expect(id(page, 'outcome')).toContainText(text('room.far-ring.solved.0'));
  // Why she did it, told to her: capacity 4 opens the heart.
  await connect(page, 'line-kept', 'tide-chart');
  await tap(page, 'chief', 'talk');
  for (const o of ['why', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'heart-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.far-heart.name'));
  // The heart: four effects at once — then close the page in the middle of it.
  await byHand(page);
  await playRoom(page, W.FAR_HEART_WALK.slice(0, 6));
  await reloadInRoom(page, { iris: 'slow', heat: 'slow', prism: 'hasten', flow: 'hold' });
  await playRoom(page, W.FAR_HEART_WALK.slice(6));
  await expect(root(page)).toContainText(text('chapter.far'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.scene, s.flags['far-steady']]; }).toEqual([null, 10, 'seam', 1]);
});

test('adventure-b: chapter 11 (the station in two layers) can be played by tapping, with a reload in the ballast tank', async ({ page }) => {
  await startAt(page, W.chapters(1, 10));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.seam.name'));
  await tap(page, 'clocks', 'examine');
  await expect(id(page, 'outcome')).toContainText(text('hs.seam.clocks.examine.0'));
  // The shear lab, twice (hold + hasten): her rod kept in the air, your clamp hastened open.
  await tap(page, 'lab-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.twin-lab.name'));
  await byHand(page);
  await playRoom(page, W.TWIN_LAB_WALK);
  await expect(id(page, 'outcome')).toContainText(text('room.twin-lab.solved.0'));
  // Tie the layers at the anchor: deduced, then told to the chief.
  await connect(page, 'drift-clock', 'tide-read');
  await tap(page, 'chief', 'talk');
  for (const o of ['tie', 'bye']) await id(page, `opt-${o}`).click();
  // The ballast tank, twice: hold her hatch at her high water, then the water at yours — and close the page there.
  await tap(page, 'tank-hatch', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.twin-tank.name'));
  await byHand(page);
  await playRoom(page, W.TWIN_TANK_WALK.slice(0, 4));
  await reloadInRoom(page, { 'hatch-b': 'hold' });
  await playRoom(page, W.TWIN_TANK_WALK.slice(4));
  await expect(id(page, 'outcome')).toContainText(text('room.twin-tank.solved.0'));
  // The doors in the seam: slow the edge, hold your door while it stands ajar, cross in two moves.
  await tap(page, 'seam-doors', 'use');
  await byHand(page);
  await playRoom(page, W.TWIN_DOORS_WALK.slice(1, 3));
  await expect(id(page, 'time-state-door-a')).toHaveText(text('obj.door-a.ajar'));
  await playRoom(page, W.TWIN_DOORS_WALK.slice(3));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.scene, s.flags['seam-crossed']]; }).toEqual([null, 11, 'joint', 1]);
});

test('adventure-b: chapter 12 (the anchor, the layers in step) can be played by tapping, with all four powers at once and a reload at the splice', async ({ page }) => {
  await startAt(page, W.chapters(1, 11));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.joint.name'));
  await select(page, 'coupling');
  await tap(page, 'anchor', 'useItem');
  await tap(page, 'catwalk', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.in-step.name'));
  // The catwalk, in step (hold + slow): set off as the steam turns calm; she follows one plank behind.
  await byHand(page);
  await playRoom(page, W.IN_STEP_WALK);
  await expect(id(page, 'outcome')).toContainText(text('room.in-step.solved.0'));
  // The three rings: what each needs is deduced; hers held a beat, the founders' rewound by one change.
  await tap(page, 'rings', 'examine');
  await tap(page, 'chief', 'talk');
  for (const o of ['beats', 'bye']) await id(page, `opt-${o}`).click();
  await connect(page, 'ring-marks', 'her-beat');
  await tap(page, 'ring-stair', 'use');
  await byHand(page);
  await playRoom(page, W.THREE_RINGS_WALK);
  await expect(id(page, 'outcome')).toContainText(text('room.three-rings.solved.0'));
  // The splice: four effects at once — then close the page in the middle of it.
  await tap(page, 'splice-way', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.splice.name'));
  await byHand(page);
  await playRoom(page, W.SPLICE_WALK.slice(1, 9));
  await reloadInRoom(page, { spark: 'slow', tie: 'hasten', 'pull-b': 'hold', 'strand-b': 'hold' });
  await playRoom(page, W.SPLICE_WALK.slice(9));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.scene, s.flags['layers-one']]; }).toEqual([null, 12, 'last-bay', 1]);
});

test('adventure-b: chapter 13 (the finale) can be played by tapping to an ending, with a reload in the last run', async ({ page }) => {
  await startAt(page, W.chapters(1, 12));
  await expect(id(page, 'scene-name')).toHaveText(text('scene.last-bay.name'));
  // The interlock's second setting: deduced, told to both chiefs, then the key.
  await connect(page, 'interlock-note', 'founders-key');
  await tap(page, 'chiefs', 'talk');
  for (const o of ['setting', 'bye']) await id(page, `opt-${o}`).click();
  await select(page, 'seal-key');
  await tap(page, 'panel', 'useItem');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.retune.name'));
  await byHand(page);
  await playRoom(page, W.RETUNE_WALK);
  await expect(id(page, 'outcome')).toContainText(text('room.retune.solved.0'));
  // The last run: run and pylon held, the line slowed, the fold hastened.
  await tap(page, 'rig', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.last-run.name'));
  await byHand(page);
  await playRoom(page, W.LAST_RUN_WALK.slice(2, -1));
  await reloadInRoom(page, { line: 'slow', lean: 'hold', 'seam-mouth': 'hasten', run: 'hold' });
  await playRoom(page, W.LAST_RUN_WALK.slice(-1));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.scene, s.flags['healed']]; }).toEqual([null, 13, 'last-bay', 1]);
  // The chapter's closing words, then both ways are open; stay.
  await expect(root(page)).toContainText(text('chapter.last'));
  await id(page, 'chapter-continue').click();
  await expect(id(page, 'spot-last-fold')).toBeVisible();
  await tap(page, 'door', 'use');
  await expect(root(page)).toContainText(text('ending.steady-end'));
  await expect.poll(async () => (await saved(page)).ended).toBe('steady-end');
});

test('adventure-b: the bay and the duct can be played with the keyboard only, through the text view and the time panel', async ({ page }) => {
  await startGame(page, 'adventure-b');
  const press = async (testId: string) => {
    await id(page, testId).focus();
    await page.keyboard.press('Enter');
  };
  const keyAct = async (hs: string, action: string) => {
    await press(`hs-${hs}`);
    await press(`act-${action}-${hs}`);
  };
  await keyAct('console', 'talk');
  await press('opt-what');
  await press('opt-bye');
  await keyAct('log', 'examine');
  await keyAct('rig', 'examine');
  await expect(id(page, 'outcome')).toContainText(text('hs.bay.rig.examine.0'));
  await id(page, 'journal').locator('summary').focus();
  await page.keyboard.press('Enter');
  await press('clue-log-steps');
  await press('clue-rig-limit');
  await press('connect');
  await keyAct('console', 'talk');
  await press('opt-setting');
  await press('opt-bye');
  await keyAct('locker', 'use');
  await press('item-driver');
  await keyAct('grille', 'useItem');
  await keyAct('grille', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.duct.name'));
  // The shortcut N lets one beat pass, and from then on time only moves by hand.
  await page.keyboard.press('n');
  await page.keyboard.press('n');
  await expect(id(page, 'time-beat')).toContainText('2');
  // The device's powers are switches on the desk under the picture; the focus stays on the switch.
  await press('desk-hold-fan-a');
  await expect(id(page, 'desk-hold-fan-a')).toHaveAttribute('aria-pressed', 'true');
  await expect(id(page, 'desk-hold-fan-a')).toBeFocused();
  await keyAct('crawl', 'use');
  await keyAct('crawl', 'use');
  await press('desk-hold-fan-a');
  await expect(id(page, 'desk-hold-fan-a')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('n');
  // In the list of things the same powers head the place's menu.
  await press('hs-fan-b');
  await press('time-hold-fan-b');
  await keyAct('crawl', 'use');
  await keyAct('crawl', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.ring.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.duct.solved.0'));
  await expect.poll(async () => (await saved(page)).time?.stages).toEqual({ duct: 1 });
});

test('adventure-b: Arabic keeps the picture unmirrored and the text view and time panel right-to-left', async ({ page }) => {
  await startGame(page, 'adventure-b');
  await playBay(page);
  await page.getByTestId('language-menu').locator('summary').click();
  await page.getByTestId('header-language').selectOption('ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  // A language switch re-renders the game page; the saved game continues in Arabic, in the room.
  await page.getByTestId('continue').click();
  await expect(id(page, 'time-panel')).toBeVisible();
  await expect(root(page).locator('.wp-adv__figure')).toHaveCSS('direction', 'ltr');
  await expect(id(page, 'time-panel')).toHaveCSS('direction', 'rtl');
  await expect(id(page, 'time-bar')).toHaveCSS('direction', 'rtl');
  const width = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(width).toBeLessThanOrEqual(1);
});

for (const [vw, vh] of [[412, 839], [360, 780]] as const) {
  test(`adventure-b: on a ${vw} px phone a place's actions open as a sheet below the picture, covering neither the place nor leaving the screen`, async ({ page }) => {
    await page.setViewportSize({ width: vw, height: vh });
    await startAt(page, W.BAY_WALK);
    const sheet = async (hs: string) => {
      await tapSpot(page, hs);
      const pop = id(page, 'popover');
      await expect(pop).toBeVisible();
      await expect(pop).toHaveClass(/wp-adv__menu--sheet/);
      await expect(id(page, `spot-${hs}`)).toHaveClass(/wp-adv__spot--linked/);
      const [p, spot, fig] = await Promise.all([pop.boundingBox(), id(page, `spot-${hs}`).boundingBox(), root(page).locator('.wp-adv__figure').boundingBox()]);
      if (!p || !spot || !fig) throw new Error('no layout');
      // The place (and its state) stays visible: the sheet does not cover it, and both are on screen.
      expect(overlap(p, spot), hs).toBe(false);
      for (const b of [p, spot]) {
        expect(b.y, hs).toBeGreaterThanOrEqual(-0.5);
        expect(b.y + b.height, hs).toBeLessThanOrEqual(vh + 0.5);
      }
      expect(p.x, hs).toBeGreaterThanOrEqual(fig.x - 0.5);
      expect(p.x + p.width, hs).toBeLessThanOrEqual(Math.min(vw, fig.x + fig.width + 0.5));
      await pop.getByTestId(`act-close-${hs}`).click();
      await expect(id(page, 'popover')).toHaveCount(0);
    };
    // The duct: the way back at one edge, the far end at the other. (A tap on a fan holds it at once: no sheet.)
    for (const hs of ['back', 'crawl']) await sheet(hs);
    await tapSpot(page, 'fan-a');
    await expect(id(page, 'chip-fan-a')).toBeVisible();
    await expect(id(page, 'popover')).toHaveCount(0);
    // Escape (with the focus in the game, as for the popover) closes it too.
    await tapSpot(page, 'crawl');
    await expect(id(page, 'popover')).toBeVisible();
    await id(page, 'act-close-crawl').focus();
    await page.keyboard.press('Escape');
    await expect(id(page, 'popover')).toHaveCount(0);
    // The lab: the plate (bottom start), the core, the doorway (bottom end).
    await startAt(page, [...W.BAY_WALK, ...W.DUCT_WALK, ...W.RING_WALK]);
    for (const hs of ['plate', 'core', 'doorway']) await sheet(hs);
    // The lock's tide takes two powers: there the sheet offers them.
    await startAt(page, [...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK, ...W.QUAY_WALK, ...W.YARD_WALK, ...W.LOCK_WALK.slice(0, 1)]);
    await sheet('sea');
    const width = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(width).toBeLessThanOrEqual(1);
  });
}

test('adventure-b: on a phone the things here are chips in rows, and a selected item is filled and ticked, unlike the focus', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await startAt(page, [...W.BAY_WALK, ...W.DUCT_WALK]);
  const chips = root(page).locator('.wp-adv__things li > [data-testid^="hs-"]');
  const boxes = await chips.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
  const rows = new Set(boxes.map((b) => Math.round(b.y)));
  expect(rows.size).toBeLessThan(boxes.length);
  for (const b of boxes) {
    expect(b.height).toBeGreaterThanOrEqual(43.5);
    expect(b.right).toBeLessThanOrEqual(360.5);
  }
  // The open one gets a row of its own, its menu below it.
  await id(page, 'hs-window').click();
  const open = root(page).locator('.wp-adv__thing--open');
  await expect(open).toHaveCount(1);
  const [row, list] = await Promise.all([open.boundingBox(), root(page).locator('.wp-adv__things > ul').boundingBox()]);
  expect(Math.abs((row?.width ?? 0) - (list?.width ?? 1))).toBeLessThanOrEqual(1);
  // Selected and focused are two different looks.
  const tuner = id(page, 'item-tuner');
  const look = () => tuner.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e, '::before').content, getComputedStyle(e).outlineStyle]);
  const plain = await look();
  await tuner.focus();
  await page.keyboard.press('Enter');
  await expect(tuner).toHaveAttribute('aria-pressed', 'true');
  await expect(tuner).toBeFocused();
  const both = await look();
  await id(page, 'hs-window').focus();
  const selected = await look();
  expect(selected[0]).not.toBe(plain[0]);
  expect([plain[1], selected[1]]).toEqual(['none', '"✓ "']);
  expect([plain[2], both[2], selected[2]]).toEqual(['none', 'solid', 'none']);
});

test('adventure-b: on a desktop picture the popover still opens on the picture next to its place', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await startAt(page, W.BAY_WALK);
  await tapSpot(page, 'crawl');
  await expect(id(page, 'popover')).toHaveClass(/wp-adv__menu--pop/);
  await expect(root(page).locator('.wp-adv__stage > [data-testid="popover"]')).toHaveCount(1);
});

const overlap = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }): boolean =>
  a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

for (const [vw, vh] of [[412, 839], [360, 780]] as const) {
  test(`adventure-b: at ${vw} px no way button covers a marked time object or its mark (duct, lab, shear core, night rig)`, async ({ page }) => {
    await page.setViewportSize({ width: vw, height: vh });
    const rooms: [string, readonly Action[]][] = [
      ['duct', W.BAY_WALK],
      ['lab', [...W.BAY_WALK, ...W.DUCT_WALK, ...W.RING_WALK]],
      ['shear', [...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK, ...W.CHAPTER_3_WALK, ...W.BAY_NOW_WALK, ...W.STORES_WALK, ...W.LIFT_WALK, ...W.ANCHOR_WALK, ...W.SHEAR_WALK.slice(0, 1)]],
      ['night-rig', [...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK, ...W.CHAPTER_3_WALK, ...W.CHAPTER_4_WALK, ...W.NIGHT_BAY_WALK, ...W.NIGHT_DUCT_WALK, ...W.NIGHT_RING_WALK, ...W.NIGHT_LAB_WALK, ...W.NIGHT_CHIEF_WALK]]
    ];
    for (const [scene, before] of rooms) {
      await startAt(page, before);
      await expect(id(page, 'scene-name')).toHaveText(text(`scene.${scene}.name`));
      const hits = await root(page).evaluate((el) => {
        const box = (e: Element) => e.getBoundingClientRect();
        const marked = [...el.querySelectorAll('.wp-adv__spot--device, .wp-adv__mark')];
        return [...el.querySelectorAll('.wp-adv__way')].flatMap((way) => {
          const a = box(way);
          return marked
            .filter((m) => {
              const b = box(m);
              return b.width > 0 && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
            })
            .map((m) => `${way.getAttribute('data-testid')} covers ${m.getAttribute('data-testid')}`);
        });
      });
      expect(hits, scene).toEqual([]);
      // Every way is a 44 px target, on the picture or in the row below it, and inside the screen.
      for (const b of await root(page).locator('.wp-adv__way').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))) {
        expect(Math.round(b.height), scene).toBeGreaterThanOrEqual(44);
        expect(Math.round(b.width), scene).toBeGreaterThanOrEqual(44);
        expect(b.right, scene).toBeLessThanOrEqual(vw + 0.5);
      }
    }
    // The duct's way on works from wherever it sits (here it is pushed back: the far fan turns).
    await startAt(page, W.BAY_WALK);
    await id(page, 'way-crawl').click();
    await expect(id(page, 'outcome')).not.toBeEmpty();
  });
}
