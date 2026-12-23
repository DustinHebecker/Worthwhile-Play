import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave, startGame } from '../../packages/testing/src/e2e';
import { en } from '../../packages/games/adventure-c/src/content/en';
import { compile } from '../../packages/adventure-engine/src/compile';
import { initialState, step } from '../../packages/adventure-engine/src/engine';
import type { Action, AdventureState } from '../../packages/adventure-engine/src/types';
import { ADVENTURE_C } from '../../packages/games/adventure-c/src/structure';
import * as W from '../../packages/games/adventure-c/test/walkthrough';

const root = (page: Page) => page.getByTestId('game-root');
const id = (page: Page, testId: string) => root(page).getByTestId(testId);
/** Open a place in the text view and choose one of its actions. */
async function act(page: Page, hs: string, action: string): Promise<void> {
  await id(page, `hs-${hs}`).click();
  await id(page, `act-${action}-${hs}`).click();
}

interface SavedAdventure {
  scene: string;
  chapter: number;
  flags: Record<string, number>;
  items: string[];
  selected: string | null;
  dialogue: { id: string; node: string } | null;
  ended: string | null;
}
const saved = async (page: Page) => ((await readSave(page, 'adventure-c')) as { state: SavedAdventure }).state;

/** Tapping helpers on the picture (popover actions), the inventory and the journal. */
function ui(page: Page) {
  const figure = root(page).locator('.wp-adv__figure');
  /** Tap a place on the picture and choose an action in the popover that opens there. */
  const tap = async (hs: string, action: string) => {
    await id(page, `spot-${hs}`).click();
    const pop = id(page, 'popover');
    await expect(pop).toBeInViewport();
    const [p, f] = await Promise.all([pop.boundingBox(), figure.boundingBox()]);
    expect(p && f && p.y >= f.y - 1 && p.y + p.height <= f.y + f.height + 1, `${hs}: popover inside the picture`).toBe(true);
    await pop.getByTestId(`act-${action}-${hs}`).click();
    await expect(id(page, 'popover')).toHaveCount(0);
  };
  /** Selects an item for use (a tap on another item while one is selected would combine the two). */
  const select = async (item: string) => {
    const pressed = root(page).locator('[data-testid^="item-"][aria-pressed="true"]');
    if ((await pressed.count()) > 0 && (await pressed.getAttribute('data-testid')) !== `item-${item}`) await pressed.click();
    if ((await id(page, `item-${item}`).getAttribute('aria-pressed')) !== 'true') await id(page, `item-${item}`).click();
  };
  /** Opens a panel (journal, map) unless it is open already. */
  const openPanel = async (panel: string) => {
    if ((await id(page, panel).getAttribute('open')) === null) await id(page, panel).locator('summary').click();
  };
  const connect = async (x: string, y: string) => {
    await openPanel('journal');
    await id(page, `clue-${x}`).click();
    await id(page, `clue-${y}`).click();
    await id(page, 'connect').click();
  };
  const present = async (clue: string, hs: string) => {
    await id(page, `spot-${hs}`).click();
    await id(page, `present-${hs}`).click();
    await id(page, `act-present-${clue}-${hs}`).click();
  };
  return { tap, select, openPanel, connect, present };
}

const ADV = compile(ADVENTURE_C);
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
 * Starts the adventure at a later chapter: the engine plays the golden walkthrough's earlier chapters (in
 * Node), the result is written as the game's save, and the page resumes it — so each test taps only its own
 * chapters and stays well inside the test timeout.
 */
async function startAt(page: Page, before: readonly Action[]): Promise<void> {
  await startGame(page, 'adventure-c');
  await expect.poll(async () => (await readSave(page, 'adventure-c')) !== undefined).toBe(true);
  const record = (await readSave(page, 'adventure-c')) as { state: AdventureState };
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

test('adventure-c: a selected letter and who you are survive a reload exactly', async ({ page }) => {
  await expectResumeAfterReload(page, 'adventure-c', async (p) => {
    await act(p, 'letter-dog', 'take');
    await id(p, 'item-letter-dog').click();
  });
  expect((await saved(page)).selected).toBe('letter-dog');
  await expect(id(page, 'item-letter-dog')).toHaveAttribute('aria-pressed', 'true');
  await expect(id(page, 'guise')).toContainText(en['guise.clerk.name'] as string);
});

test('adventure-c: the prologue can be played with the keyboard only, through the text view', async ({ page }) => {
  await startGame(page, 'adventure-c');
  await expect(id(page, 'scene-name')).toHaveText(en['scene.sorting-room.name'] as string);
  const press = async (testId: string) => {
    await id(page, testId).focus();
    await page.keyboard.press('Enter');
  };
  for (const [item, hole] of [['letter-door', 'hole-station'], ['letter-light', 'hole-harbour'], ['letter-dog', 'hole-hill']] as const) {
    await press(`hs-${item}`);
    await press(`act-take-${item}`);
    await press(`item-${item}`);
    await press(`hs-${hole}`);
    await press(`act-useItem-${hole}`);
  }
  await press('hs-messenger');
  await press('act-talk-messenger');
  await press('item-letter-nobody');
  await press('hs-hatch');
  await press('act-useItem-hatch');
  await press('chapter-continue');
  await expect(id(page, 'scene-name')).toHaveText(en['scene.registry.name'] as string);
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.ended, s.scene]; }).toEqual([1, null, 'registry']);
});

test('adventure-c: prologue and chapter 1 can be played by tapping the picture; a wrong pigeonhole gives the letter back', async ({ page }) => {
  await startGame(page, 'adventure-c');
  const { tap, select, connect } = ui(page);
  await tap('rounds', 'examine');
  await tap('letter-door', 'take');
  await select('letter-door');
  await tap('hole-hill', 'useItem');
  await expect(id(page, 'item-letter-door')).toBeVisible();
  await tap('hole-station', 'useItem');
  await expect(id(page, 'item-letter-door')).toHaveCount(0);
  for (const [item, hole] of [['letter-light', 'hole-harbour'], ['letter-dog', 'hole-hill']] as const) {
    await tap(item, 'take');
    await select(item);
    await tap(hole, 'useItem');
  }
  await tap('messenger', 'talk');
  await select('letter-nobody');
  await tap('hatch', 'useItem');
  await id(page, 'chapter-continue').click();
  for (const hs of ['slip-train', 'timetable', 'slip-dinner', 'slip-opera']) await tap(hs, 'examine');
  await connect('train-slip', 'train-days');
  await connect('dinner-slip', 'opera-slip');
  await connect('no-such-train', 'two-places');
  await tap('stair', 'use');
  await tap('director', 'talk');
  for (const o of ['invented', 'letter', 'who', 'me', 'accept']) await id(page, `opt-${o}`).click();
  await tap('door', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.scene]; }).toEqual([null, 'stamp-room']);
});

test('adventure-c: chapter 2 can be played by tapping: permit, fork, shoes; shown out once, a reload in the middle of the porter’s questions', async ({ page }) => {
  await startAt(page, [...W.PROLOGUE_WALK, ...W.CHAPTER_1_WALK]);
  const { tap } = ui(page);
  for (const a of W.PERMIT_WALK) await tap((a as { hs: string }).hs, 'use');
  await expect(id(page, 'item-permit')).toBeVisible();
  await tap('street', 'use');
  await tap('sand-board', 'examine');
  await tap('fork-middle', 'take');
  await tap('old-tuner', 'talk');
  for (const o of ['piano', 'bye']) await id(page, `opt-${o}`).click();
  await tap('felt-shoes', 'take');
  await tap('gate', 'use');
  await expect(id(page, 'guise')).toContainText(en['guise.tuner.name'] as string);
  // Two wrong answers: shown out, and everything is still there.
  await expect(id(page, 'fight-intent')).toHaveText(en['duel.porter.intent.hand'] as string);
  for (const m of ['praise-cap', 'praise-cap']) await id(page, `move-${m}`).click();
  await expect(id(page, 'outcome')).toContainText(en['duel.porter.lost'] as string);
  await id(page, 'move-show-permit').click();
  await expect.poll(async () => (await saved(page)).flags['porter-sure']).toBe(1);
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'fight-intent')).toHaveText(en['duel.porter.intent.glance'] as string);
  for (const m of ['lift-foot', 'name-key']) await id(page, `move-${m}`).click();
  await tap('piano', 'use');
  await tap('revolving-door', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.scene]; }).toEqual([null, 'platform']);
});

const TO_TRAIN = [...W.PROLOGUE_WALK, ...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK];

test('adventure-c: chapter 3 can be played by tapping: caught once on the round, a reload in the middle of it, then the peg and the van', async ({ page }) => {
  await startAt(page, TO_TRAIN);
  const { tap } = ui(page);
  await tap('late-messenger', 'talk');
  await tap('carriage', 'use');
  // Straight to five while he is on his way there: taken back, nothing lost.
  await tap('door-five', 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.wagon.door-five.use.2'] as string);
  await tap('door-seven', 'use');
  await tap('door-five', 'use');
  await expect(id(page, 'item-scissors')).toBeVisible();
  await expect.poll(async () => (await saved(page)).flags['round']).toBe(2);
  await page.reload();
  await page.getByTestId('continue').click();
  await expect.poll(async () => { const s = await saved(page); return [s.flags['round'], s.flags['place']]; }).toEqual([2, 1]);
  await tap('folding-seat', 'use');
  await tap('door-seven', 'use');
  await tap('lady', 'talk');
  for (const o of ['peg', 'bye']) await id(page, `opt-${o}`).click();
  await expect(id(page, 'item-first-half')).toBeVisible();
  for (const hs of ['door-eight', 'door-eight', 'van-door']) await tap(hs, 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.scene]; }).toEqual([4, 'van']);
});

test('adventure-c: chapter 4 can be played by tapping: the stick, the torn half, the light read across both halves', async ({ page }) => {
  await startAt(page, [...TO_TRAIN, ...W.CHAPTER_3_WALK]);
  const { tap, select } = ui(page);
  await expect(id(page, 'fight-intent')).toHaveText(en['duel.stick.intent.lunge'] as string);
  for (const a of W.STICK_WALK) await id(page, `move-${(a as { move: string }).move}`).click();
  await expect(id(page, 'outcome')).toContainText(en['duel.stick.won'] as string);
  await tap('gentleman', 'talk');
  for (const o of ['orders', 'bye']) await id(page, `opt-${o}`).click();
  await tap('half-waves', 'take');
  await expect(id(page, 'item-second-half')).toHaveCount(0);
  await tap('half-teeth', 'take');
  await select('first-half');
  await id(page, 'item-second-half').click();
  await expect(id(page, 'item-light-book')).toBeVisible();
  await tap('lookout', 'examine');
  await tap('open-book', 'examine');
  await tap('label-ferry', 'use');
  await expect.poll(async () => (await saved(page)).scene).toBe('van');
  await tap('label-spa', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.scene]; }).toEqual([5, 'bath-cabin']);
});

test('adventure-c: chapter 5 can be played by tapping: recognised once, then two covers in one day and the third spring', async ({ page }) => {
  await startAt(page, [...TO_TRAIN, ...W.CHAPTER_3_WALK, ...W.CHAPTER_4_WALK]);
  const { tap, select, connect } = ui(page);
  await tap('trunk', 'use');
  await tap('to-music', 'use');
  await tap('pianist', 'talk');
  await tap('out-music', 'use');
  await tap('screen', 'use');
  await expect(id(page, 'guise')).toContainText(en['guise.guest.name'] as string);
  // The pianist knows a tuner, not a guest.
  await tap('to-music', 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.bath-cabin.to-music.use.0'] as string);
  await tap('couch', 'use');
  await tap('to-pump', 'use');
  await tap('attendant', 'talk');
  await tap('spring-three', 'use');
  await tap('out-pump', 'use');
  await tap('screen', 'use');
  await tap('to-music', 'use');
  await select('glass');
  await tap('spa-piano', 'useItem');
  await expect(id(page, 'item-consul-letter')).toBeVisible();
  await tap('out-music', 'use');
  await connect('paid-in-stamps', 'old-form');
  await tap('to-station', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.scene]; }).toEqual([6, 'tea-kitchen']);
  await id(page, 'chapter-continue').click();
  await expect(id(page, 'guise')).toContainText(en['guise.clerk.name'] as string);
});

test('adventure-c: chapter 6 can be played by tapping: a wrong set of slips is refused with a reason, the right one comes back', async ({ page }) => {
  await startAt(page, [...TO_TRAIN, ...W.CHAPTER_3_WALK, ...W.CHAPTER_4_WALK, ...W.CHAPTER_5_WALK]);
  const { tap } = ui(page);
  const say = async (...options: string[]) => {
    await tap('kitchen-messenger', 'talk');
    for (const o of options) await id(page, `opt-${o}`).click();
  };
  await say('leak', 'bye');
  await tap('to-corridor', 'use');
  for (const p of ['registrar', 'cutter', 'director']) await tap(`sunday-${p}`, 'talk');
  for (const p of ['registrar', 'cutter', 'director']) await tap(`tray-${p}`, 'use');
  await tap('to-kitchen', 'use');
  await say('send-same', 'bye');
  await tap('to-corridor', 'use');
  for (const hs of ['tray-registrar', 'tray-cutter', 'tray-cutter']) await tap(hs, 'use');
  await tap('to-kitchen', 'use');
  await say('send', 'read');
  await tap('evening-letter', 'examine');
  await tap('area-steps', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.scene, s.ended]; }).toEqual([7, 'old-town', null]);
});

test('adventure-c: chapter 7 can be played by tapping: the keeper has nobody on her bridge, a reload in the middle of the chase, then she turns it', async ({ page }) => {
  await startAt(page, W.through(6));
  const { tap, select } = ui(page);
  // He stands across the swing bridge, in the way.
  await tap('to-swing', 'use');
  await tap('to-tram', 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.old-town.to-tram.use.1'] as string);
  await tap('to-post', 'use');
  await tap('to-fish', 'use');
  // The line after each step says where he is now.
  await expect(id(page, 'outcome')).toContainText(en['hs.old-town.watcher.examine.3'] as string);
  await tap('to-post', 'use');
  await expect.poll(async () => (await saved(page)).flags['walk-foe']).toBe(3);
  await page.reload();
  await page.getByTestId('continue').click();
  for (const hs of ['to-swing', 'to-tram', 'to-hut']) await tap(hs, 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.old-town.watcher.examine.5'] as string);
  await tap('bridge-keeper', 'talk');
  await expect.poll(async () => (await saved(page)).scene).toBe('kiosk');
  await tap('kiosk-seller', 'talk');
  await select('yesterdays-paper');
  await tap('kiosk-lamp', 'useItem');
  await tap('coast-tram', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.scene]; }).toEqual([8, 'cable-station']);
});

test('adventure-c: chapter 8 can be played by tapping: two silences, the lie of the lightship, the ice house', async ({ page }) => {
  await startAt(page, W.through(7));
  const { tap, connect } = ui(page);
  for (let i = 0; i < 3; i++) await tap('loop-a', 'use');
  await tap('telegram', 'examine');
  await tap('to-lighthouse', 'use');
  for (let i = 0; i < 3; i++) await tap('loop-b', 'use');
  await tap('rope-back', 'use');
  await tap('to-chart', 'use');
  await tap('isle-ice-house', 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.sea-chart.isle-ice-house.use.1'] as string);
  await tap('chart-horn', 'examine');
  await connect('lightship-report', 'horn-true');
  await tap('fold-chart', 'use');
  await tap('operator', 'talk');
  for (const o of ['notch', 'bye']) await id(page, `opt-${o}`).click();
  await tap('to-chart', 'use');
  await tap('isle-chapel', 'use');
  await expect.poll(async () => (await saved(page)).scene).toBe('sea-chart');
  await tap('isle-ice-house', 'use');
  for (const hs of ['strip', 'key-label']) await tap(hs, 'examine');
  await tap('ice-door', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.scene]; }).toEqual([9, 'ferry-deck']);
});

test('adventure-c: chapter 9 can be played by tapping: two honest sighs, a third that is not', async ({ page }) => {
  await startAt(page, W.through(8));
  const { tap } = ui(page);
  await tap('gangway', 'use');
  await expect.poll(async () => (await saved(page)).scene).toBe('ferry-deck');
  await tap('saloon-door', 'use');
  await tap('card-king', 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.ferry-saloon.card-king.use.0'] as string);
  await tap('face', 'use');
  await tap('card-knave', 'use');
  await tap('card-knave', 'use');
  await tap('widow', 'examine');
  await expect(id(page, 'outcome')).toContainText(en['hs.ferry-saloon.widow.examine.3'] as string);
  // She takes the sigh for the Knave and lays the King: Nobody beats the King.
  await tap('card-nobody', 'use');
  await expect(id(page, 'item-invitation')).toBeVisible();
  await tap('to-deck', 'use');
  await tap('gangway', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.scene]; }).toEqual([10, 'embassy-steps']);
  await expect(id(page, 'guise')).toHaveCount(0);
  await id(page, 'chapter-continue').click();
  await expect(id(page, 'guise')).toContainText(en['guise.dancer.name'] as string);
});

test('adventure-c: chapter 10 can be played by tapping: seen in the light, then one dark evening with three covers', async ({ page }) => {
  await startAt(page, W.through(9));
  const { tap, connect } = ui(page);
  for (const a of W.SHOES_WALK) await id(page, `move-${(a as { move: string }).move}`).click();
  await tap('embassy-door', 'use');
  // In the light everybody sees the guest; as the tuner you are then recognised.
  await tap('to-garden', 'use');
  await tap('garden-lady', 'talk');
  await expect(id(page, 'outcome')).toContainText(en['hs.winter-garden.garden-lady.talk.1'] as string);
  await tap('out-garden', 'use');
  await tap('hook-tuner', 'use');
  await tap('to-ballroom', 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.cloakroom.to-ballroom.use.0'] as string);
  await tap('hook-inspector', 'use');
  await expect(id(page, 'guise')).toContainText(en['guise.inspector.name'] as string);
  await tap('to-gallery', 'use');
  await tap('switchboard', 'use');
  await tap('out-gallery', 'use');
  await tap('hook-tuner', 'use');
  await expect.poll(async () => (await saved(page)).flags['ball-cover']).toBe(3);
  await page.reload();
  await page.getByTestId('continue').click();
  await expect.poll(async () => (await saved(page)).flags['dark']).toBe(4);
  await tap('to-garden', 'use');
  await tap('garden-lady', 'talk');
  await tap('out-garden', 'use');
  await tap('to-ballroom', 'use');
  await tap('ball-consul', 'talk');
  await tap('out-ballroom', 'use');
  await expect(id(page, 'item-letter-windward')).toBeVisible();
  await expect(id(page, 'item-letter-leeward')).toBeVisible();
  await connect('windward-night', 'leeward-night');
  await tap('hook-dancer', 'use');
  await tap('to-steps', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.scene, s.ended]; }).toEqual([11, 'watch-bench', null]);
});

/** Chooses options of the conversation that is open, one after the other. */
const say = async (page: Page, ...options: string[]): Promise<void> => {
  for (const o of options) await id(page, `opt-${o}`).click();
};

test('adventure-c: chapter 11 can be played by tapping: “Nobody” said too early, a new sheet, a reload in the middle of the form', async ({ page }) => {
  await startAt(page, W.through(10));
  const { tap } = ui(page);
  await expect(id(page, 'guise')).toContainText(en['guise.nobody.name'] as string);
  await tap('form-board', 'examine');
  await expect(id(page, 'outcome')).toContainText(en['hs.watch-bench.form-board.examine.0'] as string);
  await tap('question-door', 'use');
  // It is true, and it helps with the first question; with the last one it is gone.
  for (const x of ['nobody', 'invited', 'dark', 'line']) await tap(`say-${x}`, 'use');
  await tap('say-nobody', 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.question-room.say-nobody.use.0'] as string);
  for (const x of ['paper', 'invited', 'dark']) await tap(`say-${x}`, 'use');
  await expect.poll(async () => (await saved(page)).flags['form-line']).toBe(3);
  await page.reload();
  await page.getByTestId('continue').click();
  await tap('commissioner', 'examine');
  await expect(id(page, 'outcome')).toContainText(en['hs.question-room.commissioner.examine.3'] as string);
  for (const x of ['line', 'nobody']) await tap(`say-${x}`, 'use');
  await expect(id(page, 'spot-say-nobody')).toHaveCount(0);
  await tap('commissioner', 'talk');
  await say(page, 'free', 'ships', 'stop', 'post', 'bye');
  await tap('to-bench', 'use');
  await tap('watch-exit', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.scene]; }).toEqual([12, 'night-room']);
});

test('adventure-c: chapter 12 can be played by tapping: the cat, the card with five windows, the registrar, the founder', async ({ page }) => {
  await startAt(page, W.through(11));
  const { tap, select, connect } = ui(page);
  await tap('night-hatch', 'use');
  await tap('first-page', 'examine');
  await tap('label-card', 'take');
  await tap('to-sorting', 'use');
  await select('bathrobe');
  await tap('night-cat', 'useItem');
  await select('grille');
  await tap('night-table', 'useItem');
  await tap('windows', 'examine');
  await expect(id(page, 'outcome')).toContainText(en['hs.night-room.windows.examine.0'] as string);
  for (const hs of ['letter-sheet', 'letter-sheet', 'grille-card', 'grille-card']) await tap(hs, 'use');
  await tap('windows', 'examine');
  await expect(id(page, 'item-love-letter')).toBeVisible();
  await connect('round-hand', 'borrowed-words');
  await tap('night-hatch', 'use');
  // Pressing him while he says nothing does not help; his silence wants a cup of tea.
  for (const m of ['say-label', 'lay-letter', 'pour-tea', 'lay-answers']) await id(page, `move-${m}`).click();
  await expect(id(page, 'fight')).toHaveCount(0);
  await tap('lamp-registrar', 'talk');
  await say(page, 'why', 'answered', 'bye');
  await tap('lamp-back', 'use');
  await connect('first-page', 'steep-hand');
  await tap('night-messenger', 'talk');
  await say(page, 'you', 'enemy', 'letter', 'now', 'ride');
  await tap('night-steps', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.scene]; }).toEqual([13, 'last-evening']);
});

test('adventure-c: chapter 13 can be played by tapping: one waltz for both, three rounds at the table, and the last word', async ({ page }) => {
  await startAt(page, W.through(12));
  const { tap } = ui(page);
  await tap('last-band', 'talk');
  await expect(id(page, 'outcome')).toContainText(en['hs.last-evening.last-band.talk.0'] as string);
  for (const who of ['last-lady', 'last-consul', 'last-band']) await tap(who, 'talk');
  await expect.poll(async () => (await saved(page)).scene).toBe('round-table');
  // One paper for one of them only: that chair is pushed back.
  await tap('place-lady', 'use');
  await tap('table-bell', 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.round-table.table-bell.use.5'] as string);
  for (const hs of ['place-lady', 'place-lady', 'place-consul', 'table-bell']) await tap(hs, 'use');
  await expect.poll(async () => (await saved(page)).flags['table-round']).toBe(1);
  for (const hs of ['place-middle', 'table-bell', 'place-lady', 'place-consul', 'place-consul', 'table-bell']) await tap(hs, 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.round-table.table-bell.use.10'] as string);
  await tap('table-consul', 'talk');
  await say(page, 'retire', 'back', 'stay', 'yes');
  await expect.poll(async () => (await saved(page)).ended).toBe('nobody-stays');
  await expect(root(page)).toContainText(en['ending.nobody-stays'] as string);
});

test('adventure-c: on a phone the scenes that have to be seen at once fit the screen; a place opens its actions below the picture', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  for (const [walk, spot, action] of [[W.through(6), 'to-fish', 'use'], [[...W.through(12), ...W.CHAPTER_13_WALK.slice(0, 5)], 'place-consul', 'use']] as const) {
    await startAt(page, walk);
    const stage = await root(page).locator('.wp-adv__stage').boundingBox();
    expect(stage && stage.x >= 0 && stage.x + stage.width <= 412).toBe(true);
    // Every place is on the screen without panning.
    for (const s of await root(page).locator('[data-testid^="spot-"]').all()) {
      const b = await s.boundingBox();
      expect(b && b.x >= -1 && b.x + b.width <= 413 && b.width >= 43 && b.height >= 43, (await s.getAttribute('data-testid')) ?? '').toBe(true);
    }
    await id(page, `spot-${spot}`).click();
    await expect(id(page, 'popover')).toHaveClass(/wp-adv__menu--sheet/);
    await id(page, 'popover').getByTestId(`act-${action}-${spot}`).click();
    await expect(id(page, 'popover')).toHaveCount(0);
  }
});
