import { expect, test, type Page } from '@playwright/test';
import { readSave, startGame } from '../../packages/testing/src/e2e';
import { en } from '../../packages/games/adventure-b/src/content/en';
import { compile } from '../../packages/adventure-engine/src/compile';
import { initialState, step } from '../../packages/adventure-engine/src/engine';
import type { Action, AdventureState } from '../../packages/adventure-engine/src/types';
import { ADVENTURE_B } from '../../packages/games/adventure-b/src/structure';
import { CHAPTER_1_WALK, CHAPTER_2_WALK, CHAPTER_3_WALK, CHAPTER_4_WALK, CHAPTER_5_WALK, CHAPTER_6_WALK } from '../../packages/games/adventure-b/test/walkthrough';

const root = (page: Page) => page.getByTestId('game-root');
const id = (page: Page, testId: string) => root(page).getByTestId(testId);
const text = (key: string): string => en[key] as string;

interface SavedAdventure {
  scene: string;
  chapter: number;
  flags: Record<string, number>;
  items: string[];
  ended: string | null;
  time?: { stages: Record<string, number>; room: { id: string; beat: number; objects: Record<string, number>; effects: Record<string, string> } | null };
}
const saved = async (page: Page) => ((await readSave(page, 'adventure-b')) as { state: SavedAdventure }).state;

/** Tap a place on the picture and choose an action in the popover that opens there. */
async function tap(page: Page, hs: string, action: string): Promise<void> {
  await id(page, `spot-${hs}`).click();
  const pop = id(page, 'popover');
  await expect(pop).toBeInViewport();
  await pop.getByTestId(`act-${action}-${hs}`).click();
  await expect(id(page, 'popover')).toHaveCount(0);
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
  // The vent duct (hold, capacity 1): the near fan's gap reaches the floor after two beats.
  await expect(id(page, 'time-panel')).toBeVisible();
  await expect(id(page, 'time-marked-fan-a')).toBeVisible();
  await id(page, 'time-wait-1').click();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-fan-a')).toHaveText(text('obj.fan-a.open'));
  await id(page, 'time-hold-fan-a').click();
  await expect(id(page, 'time-effect-fan-a')).toBeVisible();
  await tap(page, 'crawl', 'use');
  await expect(id(page, 'time-state-crawler')).toHaveText(text('obj.crawler.in-a'));
  // Capacity 1: the far fan's hold is refused while the near fan is held.
  await expect(id(page, 'time-hold-fan-b')).toHaveAttribute('aria-disabled', 'true');
  // Closing the page mid-room loses nothing: the room resumes exactly (positions, the hold, the beat).
  // Wait for the save that carries the crawl too (the hold alone is saved one step earlier).
  await expect
    .poll(async () => {
      const room = (await saved(page)).time?.room;
      return { effects: room?.effects, crawled: (room?.objects.crawler ?? 0) > 0 };
    })
    .toEqual({ effects: { 'fan-a': 'hold' }, crawled: true });
  const before = (await saved(page)).time?.room;
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.duct.name'));
  expect((await saved(page)).time?.room).toEqual(before);
  await expect(id(page, 'time-state-crawler')).toHaveText(text('obj.crawler.in-a'));
  await expect(id(page, 'time-state-fan-a')).toHaveText(text('obj.fan-a.open'));
  await expect(id(page, 'time-effect-fan-a')).toBeVisible();
  await expect(id(page, 'time-beat')).toContainText(String(before?.beat));
  await tap(page, 'crawl', 'use');
  await expect(id(page, 'time-state-crawler')).toHaveText(text('obj.crawler.middle'));
  await id(page, 'time-release-fan-a').click();
  await id(page, 'time-wait-1').click();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-fan-b')).toHaveText(text('obj.fan-b.open'));
  await id(page, 'time-hold-fan-b').click();
  await tap(page, 'crawl', 'use');
  await tap(page, 'crawl', 'use');
  // The outer ring.
  await expect(id(page, 'scene-name')).toHaveText(text('scene.ring.name'));
  await tap(page, 'speaker', 'talk');
  for (const o of ['lab', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'jacket', 'take');
  await select(page, 'card');
  await tap(page, 'dock', 'useItem');
  await tap(page, 'lab-door', 'use');
  // The shear lab (slow, real time; its clock is paused on entry). Without slow the shutter wins: harmless.
  await expect(id(page, 'scene-name')).toHaveText(text('scene.lab.name'));
  await expect(id(page, 'clock-status')).toBeVisible();
  await expect(id(page, 'time-hold-shutter')).toHaveAttribute('aria-disabled', 'true');
  await tap(page, 'plate', 'use');
  await tap(page, 'core', 'use');
  await tap(page, 'core', 'take');
  await expect(id(page, 'time-failed')).toBeVisible();
  await expect(id(page, 'outcome')).toContainText(text('room.lab.failed.0'));
  await id(page, 'time-reset').click();
  await expect(id(page, 'time-state-shutter')).toHaveText(text('obj.shutter.open'));
  await id(page, 'time-slow-shutter').click();
  await tap(page, 'plate', 'use');
  await tap(page, 'core', 'use');
  await tap(page, 'core', 'take');
  await tap(page, 'doorway', 'use');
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

test('adventure-b: chapter 2 (the Bronze-Age site) can be played by tapping, with rewinds and a reload in the middle of the river', async ({ page }) => {
  await startAt(page, CHAPTER_1_WALK);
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
  await expect(id(page, 'time-hold-slab')).toHaveAttribute('aria-disabled', 'true');
  await tap(page, 'stake', 'use');
  await expect(id(page, 'time-state-slab')).toHaveText(text('obj.slab.across'));
  await tap(page, 'slope', 'use');
  await expect(id(page, 'time-state-slab')).toHaveText(text('obj.slab.cracked'));
  await id(page, 'time-rewind-slab-1').click();
  await expect(id(page, 'time-state-slab')).toHaveText(text('obj.slab.across'));
  await tap(page, 'slab', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.hill.name'));
  await expect(id(page, 'item-packers')).toBeVisible();
  // The river bend: load the beam as the raft brushes the bank; it rides on to the rapids.
  await tap(page, 'river-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.river.name'));
  await id(page, 'time-wait-1').click();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-raft')).toHaveText(text('obj.raft.bend'));
  await tap(page, 'beam', 'use');
  await expect(id(page, 'time-state-raft')).toHaveText(text('obj.raft.rapids'));
  // Closing the page mid-room loses nothing: the room resumes exactly, its rewind memory included.
  await expect.poll(async () => (await saved(page)).time?.room?.objects['beam']).toBe(2);
  const before = (await saved(page)).time?.room;
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.river.name'));
  expect((await saved(page)).time?.room).toEqual(before);
  await expect(id(page, 'time-state-beam')).toHaveText(text('obj.beam.loaded'));
  // Rewind the raft three changes back: upstream to the landing, beam and all.
  await id(page, 'time-rewind-raft-3').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.hill.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.river.solved.0'));
  // The stone circle: the boulder hauls the stone up; hold it, pack the pit, rewind the boulder back to the pit.
  await tap(page, 'circle-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.circle.name'));
  await tap(page, 'chock', 'use');
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-stone')).toHaveText(text('obj.stone.upright'));
  await id(page, 'time-hold-stone').click();
  await select(page, 'packers');
  await tap(page, 'pit', 'useItem');
  await expect(id(page, 'time-state-pit')).toHaveText(text('obj.pit.filled'));
  await id(page, 'time-rewind-rammer-2').click();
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
  await startAt(page, [...CHAPTER_1_WALK, ...CHAPTER_2_WALK]);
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
  await expect(id(page, 'time-hold-crate')).toHaveAttribute('aria-disabled', 'true');
  await id(page, 'time-hold-arm').click();
  await expect(id(page, 'time-effect-arm')).toBeVisible();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-crate')).toHaveText(text('obj.crate.ground'));
  await tap(page, 'cask', 'use');
  await expect(id(page, 'time-state-cask')).toHaveText(text('obj.cask.crate'));
  // Closing the page mid-room loses nothing: the room resumes exactly, the hold and the rewind memory included.
  await expect.poll(async () => (await saved(page)).time?.room?.objects['cask']).toBe(2);
  const before = (await saved(page)).time?.room;
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.yard.name'));
  expect((await saved(page)).time?.room).toEqual(before);
  await expect(id(page, 'time-state-cask')).toHaveText(text('obj.cask.crate'));
  await expect(id(page, 'time-effect-arm')).toBeVisible();
  // Rewind the crate two changes back: up to the hook, cask and all.
  await id(page, 'time-rewind-crate-2').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.quay.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.yard.solved.0'));
  // The lock: hasten the stalled tide until it rises, release it, let it come level, slow it, open and heave.
  await tap(page, 'lock-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.lock.name'));
  await expect(id(page, 'time-hold-tide')).toHaveAttribute('aria-disabled', 'true');
  await id(page, 'time-hasten-tide').click();
  await expect(id(page, 'time-state-tide')).toHaveText(text('obj.tide.flooding'));
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-tide')).toHaveText(text('obj.tide.rising'));
  await id(page, 'time-release-tide').click();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-tide')).toHaveText(text('obj.tide.level'));
  await id(page, 'time-slow-tide').click();
  await tap(page, 'gate', 'use');
  await expect(id(page, 'time-state-gate')).toHaveText(text('obj.gate.open'));
  for (let i = 0; i < 3; i++) await tap(page, 'capstan', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.quay.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.lock.solved.0'));
  await expect.poll(async () => (await saved(page)).flags['capacity']).toBe(2);
  // The harbour wall (real time, paused on entry): hasten the fog and slow the fuse at the same time.
  await tap(page, 'master', 'talk');
  for (const o of ['gun', 'bye']) await id(page, `opt-${o}`).click();
  await tap(page, 'wall-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.wall.name'));
  await expect(id(page, 'clock-status')).toBeVisible();
  await id(page, 'time-hasten-fog').click();
  await expect(id(page, 'time-state-fuse')).toHaveText(text('obj.fuse.short'));
  await expect(id(page, 'time-slow-fuse')).not.toHaveAttribute('aria-disabled', 'true');
  await id(page, 'time-slow-fuse').click();
  await expect(id(page, 'time-state-fog')).toHaveText(text('obj.fog.clearing'));
  await id(page, 'time-wait-1').click();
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
  await startAt(page, [...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK]);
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
  await expect(id(page, 'time-hold-canister')).toHaveAttribute('aria-disabled', 'true');
  await id(page, 'time-hold-trolley').click();
  await id(page, 'time-slow-canister').click();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-canister')).toHaveText(text('obj.canister.under'));
  await tap(page, 'hook', 'use');
  await expect(id(page, 'time-state-hook')).toHaveText(text('obj.hook.on'));
  // Closing the page mid-room loses nothing: the room resumes exactly, both effects included.
  await expect.poll(async () => (await saved(page)).time?.room?.objects['hook']).toBe(2);
  const before = (await saved(page)).time?.room;
  expect(before?.effects).toEqual({ trolley: 'hold', canister: 'slow' });
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.stores.name'));
  expect((await saved(page)).time?.room).toEqual(before);
  await expect(id(page, 'time-effect-trolley')).toBeVisible();
  await expect(id(page, 'time-effect-canister')).toBeVisible();
  await tap(page, 'hook', 'use');
  await tap(page, 'hook', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.spine.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.stores.solved.0'));
  // The core lift: hold the cage at the landing, pour the resin, hasten it hard.
  await tap(page, 'lift-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.lift.name'));
  await id(page, 'time-hold-cage').click();
  await select(page, 'resin');
  await tap(page, 'rail', 'useItem');
  await expect(id(page, 'time-state-resin')).toHaveText(text('obj.resin.wet'));
  await id(page, 'time-hasten-resin').click();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.spine.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.lift.solved.0'));
  // The anchor's ninth pylon + the founding charter: the tuner held to the pylon opens a third slot.
  await tap(page, 'anchor', 'examine');
  await connect(page, 'founding', 'anchor-stone');
  await select(page, 'tuner');
  await tap(page, 'anchor', 'useItem');
  await expect(id(page, 'outcome')).toContainText(text('hs.spine.anchor.item.tuner.1'));
  await expect.poll(async () => (await saved(page)).flags['capacity']).toBe(3);
  // The shear core (real time, paused on entry): hold the ring, slow the shield, hasten the cell — three at once.
  await tap(page, 'lift-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.shear.name'));
  await expect(id(page, 'clock-status')).toBeVisible();
  await id(page, 'time-hold-port-ring').click();
  await id(page, 'time-slow-shield').click();
  await id(page, 'time-hasten-cell').click();
  await expect(id(page, 'time-effect-cell')).toBeVisible();
  await id(page, 'time-wait-1').click();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-cell')).toHaveText(text('obj.cell.full'));
  await tap(page, 'port', 'use');
  await tap(page, 'port', 'use');
  // The recorder wakes: the chapter screen, then the fold opens onto the night of the calibration (chapter 5).
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect(root(page)).toContainText(text('room.shear.solved.0'));
  await expect(root(page)).toContainText(text('chapter.changed'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.scene, s.flags['recorder-woken']]; }).toEqual([null, 4, 'night-bay', 1]);
});

test('adventure-b: chapter 5 (the calibration night) can be played by tapping, with three effects at once and a reload in the lab', async ({ page }) => {
  await startAt(page, [...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK]);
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
  await id(page, 'time-wait-1').click();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-night-fan')).toHaveText(text('obj.night-fan.open'));
  await id(page, 'time-hold-night-fan').click();
  await tap(page, 'crawl', 'use');
  await tap(page, 'crawl', 'use');
  await expect(id(page, 'time-state-lens')).toHaveText(text('obj.lens.grate'));
  await id(page, 'time-rewind-lens-2').click();
  await expect(id(page, 'time-state-lens')).toHaveText(text('obj.lens.floor'));
  await tap(page, 'lens', 'take');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.night-ring.name'));
  // The lab (slow + hasten at once): hasten the frost off the cover, slow the heat shutter.
  await tap(page, 'lab-door', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.night-lab.name'));
  await id(page, 'time-hasten-frost').click();
  await id(page, 'time-slow-night-shutter').click();
  await expect(id(page, 'time-state-frost')).toHaveText(text('obj.frost.clear'));
  // Closing the page mid-room loses nothing: the room resumes exactly, both effects included.
  await expect.poll(async () => (await saved(page)).time?.room?.effects).toEqual({ frost: 'hasten', 'night-shutter': 'slow' });
  const before = (await saved(page)).time?.room;
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.night-lab.name'));
  expect((await saved(page)).time?.room).toEqual(before);
  await expect(id(page, 'time-effect-frost')).toBeVisible();
  await expect(id(page, 'time-effect-night-shutter')).toBeVisible();
  await tap(page, 'cover', 'use');
  await tap(page, 'key', 'take');
  await tap(page, 'doorway', 'use');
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
  // Inside the rig (real time, paused on entry): hold the ring, let the vent puff, slow it, hasten the glass.
  await expect(id(page, 'clock-status')).toBeVisible();
  await id(page, 'time-hold-inner').click();
  await id(page, 'time-wait-1').click();
  await id(page, 'time-slow-vent').click();
  await id(page, 'time-hasten-glass').click();
  await expect(id(page, 'time-effect-glass')).toBeVisible();
  for (let i = 0; i < 3; i++) await id(page, 'time-wait-1').click();
  // The switch flips with no hand on it: the chapter screen, then the fold carries the technician on to the founding.
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect(root(page)).toContainText(text('room.night-rig.solved.0'));
  await expect(root(page)).toContainText(text('chapter.night'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.flags['night-seen'], s.scene]; }).toEqual([null, 5, 1, 'found-spine']);
});

test('adventure-b: chapter 6 (the founding) can be played by tapping, with riding, three effects at once and a reload at the socket', async ({ page }) => {
  await startAt(page, [...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK]);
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
  await id(page, 'time-wait-1').click();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-pallet')).toHaveText(text('obj.pallet.floor'));
  await id(page, 'time-hold-collar').click();
  await select(page, 'ninth-core');
  await tap(page, 'pallet', 'useItem');
  await expect(id(page, 'time-state-hoist-core')).toHaveText(text('obj.hoist-core.pallet'));
  await expect(id(page, 'time-rests-hoist-core')).toBeVisible();
  await id(page, 'time-rewind-pallet-2').click();
  await expect(id(page, 'time-state-hoist-core')).toHaveText(text('obj.hoist-core.seated'));
  await id(page, 'time-release-collar').click();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.found-spine.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.hoist.solved.0'));
  // The raising (hold + slow at once): slow the grout, hold the pylon over the socket — then close the page.
  await tap(page, 'ninth', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.raise.name'));
  await id(page, 'time-slow-grout').click();
  await id(page, 'time-hold-swing').click();
  await expect(id(page, 'time-state-swing')).toHaveText(text('obj.swing.over'));
  await expect.poll(async () => (await saved(page)).time?.room?.effects).toEqual({ grout: 'slow', swing: 'hold' });
  const before = (await saved(page)).time?.room;
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.raise.name'));
  expect((await saved(page)).time?.room).toEqual(before);
  await expect(id(page, 'time-effect-grout')).toBeVisible();
  await expect(id(page, 'time-effect-swing')).toBeVisible();
  await tap(page, 'winch', 'use');
  await tap(page, 'winch', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.found-spine.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.raise.solved.0'));
  // The wedging (real time, paused on entry; hold + slow + hasten at once).
  await tap(page, 'ninth', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.wedge.name'));
  await expect(id(page, 'clock-status')).toBeVisible();
  // Bring the two hammers into step (slow the light one, hasten the ram), pull the signal, hold the pylon plumb.
  await id(page, 'time-slow-hammer').click();
  await id(page, 'time-hasten-ram').click();
  await tap(page, 'signal', 'use');
  await expect(id(page, 'time-state-signal')).toHaveText(text('obj.signal.pulled'));
  await expect(id(page, 'time-state-sway')).toHaveText(text('obj.sway.plumb'));
  await id(page, 'time-hold-sway').click();
  await expect(id(page, 'time-effect-sway')).toBeVisible();
  await expect(id(page, 'time-effect-ram')).toBeVisible();
  for (let i = 0; i < 3; i++) await id(page, 'time-wait-1').click();
  // The ninth pylon is wedged, your mark on its core: the chapter screen, then the fold carries the technician on to the
  // harbour, decades later.
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect(root(page)).toContainText(text('room.wedge.solved.0'));
  await expect(root(page)).toContainText(text('chapter.founding'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.flags['ninth-set'], s.scene]; }).toEqual([null, 6, 1, 'late-quay']);
});

test('adventure-b: chapter 7 (the harbour, decades later) can be played by tapping, breaking open and mending, and a reload below the wall', async ({ page }) => {
  await startAt(page, [...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK]);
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
  // Below the wall (real time, paused on entry): hasten the stern open, slow the flood — then close the page.
  await expect(id(page, 'clock-status')).toBeVisible();
  await id(page, 'time-hasten-stern').click();
  await id(page, 'time-slow-flood').click();
  await expect(id(page, 'time-state-stern')).toHaveText(text('obj.stern.split'));
  await expect.poll(async () => (await saved(page)).time?.room?.effects).toEqual({ stern: 'hasten', flood: 'slow' });
  const before = (await saved(page)).time?.room;
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.late-wall.name'));
  expect((await saved(page)).time?.room).toEqual(before);
  await expect(id(page, 'time-effect-stern')).toBeVisible();
  await expect(id(page, 'time-effect-flood')).toBeVisible();
  // Release the stern before it falls apart, prise the log out and take it, then rewind the stern to whole.
  await id(page, 'time-release-stern').click();
  await tap(page, 'locker', 'use');
  await tap(page, 'locker', 'take');
  await expect(id(page, 'time-state-log-box')).toHaveText(text('obj.log-box.carried'));
  await id(page, 'time-rewind-stern-2').click();
  await expect(id(page, 'scene-name')).toHaveText(text('scene.late-quay.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.late-wall.solved.0'));
  // The log read with the harbour master: the line the station's copy lacks.
  await tap(page, 'master', 'talk');
  for (const o of ['log', 'bye']) await id(page, `opt-${o}`).click();
  await expect(root(page)).toContainText(text('clue.second-line'));
  await tap(page, 'yard-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.late-yard.name'));
  // The yard (slow, then hold): slowed, the jib stops over the lighter; held there, the block goes down in two turns.
  await id(page, 'time-slow-jib').click();
  await id(page, 'time-wait-1').click();
  await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-jib')).toHaveText(text('obj.jib.lighter'));
  await id(page, 'time-release-jib').click();
  await id(page, 'time-hold-jib').click();
  await tap(page, 'winch', 'use');
  await tap(page, 'winch', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.late-quay.name'));
  await expect(id(page, 'outcome')).toContainText(text('room.late-yard.solved.0'));
  // The lock (hold + rewind): hold the brig, let the flood lift her, heave her in, take the flood back.
  await tap(page, 'lock-path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(text('scene.late-lock.name'));
  await id(page, 'time-hold-old-brig').click();
  for (let i = 0; i < 3; i++) await id(page, 'time-wait-1').click();
  await expect(id(page, 'time-state-old-brig')).toHaveText(text('obj.old-brig.afloat'));
  await tap(page, 'capstan', 'use');
  await expect(id(page, 'time-state-old-brig')).toHaveText(text('obj.old-brig.docked'));
  await id(page, 'time-rewind-late-tide-5').click();
  // The brig on the blocks in the dock: the chapter screen, and for now the end of the adventure.
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect(root(page)).toContainText(text('room.late-lock.solved.0'));
  await expect(root(page)).toContainText(text('chapter.harbour-late'));
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.chapter, s.flags['log-saved'], s.flags['brig-home']]; }).toEqual(['harbour-late-end', 7, 1, 1]);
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
  await press('time-wait-1');
  await press('time-wait-1');
  await press('time-hold-fan-a');
  // Focus moves to the replacement control (hold → release).
  await expect(id(page, 'time-release-fan-a')).toBeFocused();
  await keyAct('crawl', 'use');
  await keyAct('crawl', 'use');
  await press('time-release-fan-a');
  await id(page, 'time-wait-count').selectOption('2');
  await press('time-wait');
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
  const width = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(width).toBeLessThanOrEqual(1);
});
