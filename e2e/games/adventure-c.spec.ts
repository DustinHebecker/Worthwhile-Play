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
  await expect.poll(async () => (await saved(page)).ended).toBe('ticket-end');
});
