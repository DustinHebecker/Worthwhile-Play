import { expect, test, type Page } from '@playwright/test';
import { expectResumeAfterReload, readSave, startGame } from '../../packages/testing/src/e2e';
import { en } from '../../packages/games/adventure-a/src/content/en';
import { compile } from '../../packages/adventure-engine/src/compile';
import { initialState, step } from '../../packages/adventure-engine/src/engine';
import type { Action, AdventureState } from '../../packages/adventure-engine/src/types';
import { ADVENTURE_A } from '../../packages/games/adventure-a/src/structure';
import * as W from '../../packages/games/adventure-a/test/walkthrough';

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
const saved = async (page: Page) => ((await readSave(page, 'adventure-a')) as { state: SavedAdventure }).state;

test('adventure-a: an open conversation with a selected item survives a reload exactly', async ({ page }) => {
  await expectResumeAfterReload(page, 'adventure-a', async (p) => {
    await act(p, 'lamp', 'take');
    await id(p, 'item-lamp').click();
    await act(p, 'keeper', 'talk');
    await expect(id(p, 'opt-crossing')).toBeVisible();
  });
  const s = await saved(page);
  expect(s.dialogue).toEqual({ id: 'keeper', node: 'hello' });
  expect(s.selected).toBe('lamp');
  // The restored view shows the conversation, and the selected item once it ends.
  await expect(id(page, 'opt-crossing')).toBeVisible();
  await id(page, 'opt-bye').click();
  await expect(id(page, 'item-lamp')).toHaveAttribute('aria-pressed', 'true');
});

test('adventure-a: the whole prologue can be played with the keyboard only, through the text view', async ({ page }) => {
  await startGame(page, 'adventure-a');
  await expect(id(page, 'scene-name')).toHaveText(en['scene.jetty.name'] as string);
  const press = async (testId: string) => {
    await id(page, testId).focus();
    await page.keyboard.press('Enter');
  };
  const keyAct = async (hs: string, action: string) => {
    await press(`hs-${hs}`);
    await press(`act-${action}-${hs}`);
  };
  await keyAct('lamp', 'take');
  await keyAct('keeper', 'talk');
  await press('opt-crossing');
  await press('opt-bye');
  await keyAct('path', 'use');
  await expect(id(page, 'scene-name')).toHaveText(en['scene.square.name'] as string);
  await keyAct('board', 'examine');
  await expect(id(page, 'outcome')).toContainText(en['hs.square.board.examine.0'] as string);
  await id(page, 'journal').locator('summary').focus();
  await page.keyboard.press('Enter');
  await press('clue-ferry-rule');
  await press('clue-heron-notches');
  await press('connect');
  await keyAct('door', 'use');
  await keyAct('flask', 'take');
  await press('item-lamp');
  await press('item-oil');
  await press('item-lamp-filled');
  await keyAct('hearth', 'useItem');
  await id(page, 'map').locator('summary').focus();
  await page.keyboard.press('Enter');
  await press('travel-jetty');
  await press('item-lamp-lit');
  await keyAct('keeper', 'useItem');
  await keyAct('lock', 'use');
  await keyAct('boat', 'use');
  await press('chapter-continue');
  await expect(id(page, 'scene-name')).toHaveText(en['scene.landing.name'] as string);
  await expect.poll(async () => { const s = await saved(page); return [s.chapter, s.ended, s.scene]; }).toEqual([1, null, 'landing']);
});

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

const ADV = compile(ADVENTURE_A);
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
  await startGame(page, 'adventure-a');
  await expect.poll(async () => (await readSave(page, 'adventure-a')) !== undefined).toBe(true);
  const record = (await readSave(page, 'adventure-a')) as { state: AdventureState };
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

test('adventure-a: the prologue and chapter 1 (with a reload on the way) can be played by tapping the picture; actions open on it', async ({ page }) => {
  await startGame(page, 'adventure-a');
  const { tap, select, openPanel, connect } = ui(page);
  await tap('lamp', 'take');
  await tap('keeper', 'talk');
  await id(page, 'opt-crossing').click();
  await id(page, 'opt-bye').click();
  await tap('path', 'use');
  await tap('board', 'examine');
  await id(page, 'journal').locator('summary').click();
  await id(page, 'clue-ferry-rule').click();
  await id(page, 'clue-heron-notches').click();
  await id(page, 'connect').click();
  await tap('door', 'use');
  await tap('flask', 'take');
  await id(page, 'item-lamp').click();
  await id(page, 'item-oil').click();
  await id(page, 'item-lamp-filled').click();
  await tap('hearth', 'useItem');
  await tap('door', 'use');
  await tap('path', 'use');
  await id(page, 'item-lamp-lit').click();
  await tap('keeper', 'useItem');
  await tap('lock', 'use');
  await tap('boat', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 1: the keepers' shore.
  await expect(id(page, 'scene-name')).toHaveText(en['scene.landing.name'] as string);
  await tap('steps', 'use');
  await tap('mender', 'talk');
  for (const o of ['bell', 'more', 'night', 'bye']) await id(page, `opt-${o}`).click();
  await tap('boathouse', 'use');
  await tap('rope', 'take');
  await tap('pole', 'take');
  await tap('rake-head', 'take');
  await tap('door', 'use');
  await select('pole');
  await tap('tower', 'useItem');
  await tap('tower', 'use');
  await tap('marks', 'examine');
  await select('rope');
  await tap('bell', 'useItem');
  await id(page, 'item-pole').click();
  await id(page, 'item-rake-head').click();
  await connect('bell-call', 'bell-marks');
  await tap('bell', 'use');
  // Closing the page mid-chapter loses nothing (once the autosave has caught up, as in expectResumeAfterReload).
  await expect.poll(async () => (await saved(page)).flags['warden-called']).toBe(1);
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toHaveText(en['scene.tower.name'] as string);
  await expect.poll(async () => (await saved(page)).items).toEqual(['rake']);
  await openPanel('map');
  await id(page, 'travel-landing').click();
  await select('rake');
  await tap('wreck', 'useItem');
  await tap('steps', 'use');
  await tap('gatehouse', 'use');
  await tap('warden', 'talk');
  for (const o of ['gate', 'bye']) await id(page, `opt-${o}`).click();
  await connect('mender-story', 'warden-story');
  await id(page, 'spot-warden').click();
  await id(page, 'present-warden').click();
  await id(page, 'act-present-night-contradiction-warden').click();
  await tap('gate', 'use');
  await select('gate-key');
  await tap('gate', 'useItem');
  await id(page, 'chapter-continue').click();
});

test('adventure-a: chapters 2–3 can be played by tapping the picture; actions open on it', async ({ page }) => {
  await startAt(page, [...W.PROLOGUE_WALK, ...W.CHAPTER_1_WALK]);
  const { tap, select, connect } = ui(page);
  // Chapter 2: the sluice works. A wrong order floods the stair; the keepers' wheel resets the water.
  await tap('passage', 'use');
  await tap('lodge', 'use');
  await tap('crank', 'take');
  await tap('oil-can', 'take');
  await tap('door', 'use');
  await tap('gallery', 'use');
  await select('crank');
  await tap('heron', 'useItem');
  await select('oil-can');
  await tap('frog', 'useItem');
  await tap('heron', 'use');
  await tap('fish', 'use');
  await tap('gauges', 'use');
  await tap('stair', 'examine');
  await expect(id(page, 'outcome')).toHaveText(en['hs.gauges.stair.examine.1'] as string);
  await tap('gallery', 'use');
  await tap('wheel', 'use');
  await expect.poll(async () => (await saved(page)).flags['room']).toBe(3);
  await tap('frog', 'use');
  await tap('heron', 'use');
  await tap('fish', 'use');
  await tap('hall', 'use');
  await tap('stair', 'use');
  await tap('shaft', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 3: the archive. The rake from chapter 1 reaches the keys; three cards give the shelf mark.
  await expect(id(page, 'scene-name')).toHaveText(en['scene.reading-room.name'] as string);
  await tap('desk', 'use');
  await tap('cell', 'use');
  await select('rake');
  await tap('keys', 'useItem');
  await tap('chest', 'use');
  await tap('door', 'use');
  await tap('catalogue', 'use');
  for (const card of ['sluice', 'town', 'scratched']) await tap(card, 'examine');
  await connect('card-scratched', 'card-sluice');
  await connect('card-scratched', 'card-town');
  await connect('section-heron', 'shelf-four');
  await tap('back', 'use');
  await select('stacks-key');
  await tap('gate', 'useItem');
  await tap('heron', 'use');
  await select('ledger');
  await id(page, 'item-blotter').click();
  await tap('trapdoor', 'use');
  await id(page, 'chapter-continue').click();
});

test('adventure-a: chapters 4–5 can be played by tapping the picture; actions open on it', async ({ page }) => {
  await startAt(page, [...W.PROLOGUE_WALK, ...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK, ...W.CHAPTER_3_WALK]);
  const { tap, select } = ui(page);
  // Chapter 4: the Undercroft. Wait in the doorway until both lanterns look away; the echo opens topics.
  await expect(id(page, 'scene-name')).toHaveText(en['scene.stair-foot.name'] as string);
  await tap('street', 'use');
  await tap('house', 'use');
  await expect(id(page, 'outcome')).toHaveText(en['hs.street.house.use.2'] as string);
  for (let n = 0; n < 5; n++) await tap('doorway', 'use');
  await tap('house', 'use');
  await tap('echo', 'talk');
  for (const o of ['order', 'more', 'foundry', 'bye']) await id(page, `opt-${o}`).click();
  await tap('gaff', 'take');
  await tap('square', 'use');
  await select('gaff');
  await tap('gate', 'useItem');
  await tap('gate', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 5: the foundry. The key hides in the bell's mould; the hound is fought with labelled moves.
  await expect(id(page, 'scene-name')).toHaveText(en['scene.foundry-hall.name'] as string);
  await tap('office', 'use');
  await tap('desk', 'examine');
  await tap('moulds', 'use');
  await tap('door', 'use');
  await tap('pit', 'use');
  for (let round = 0; round < 2; round++) for (const m of ['strike', 'brace', 'sidestep', 'brace']) await id(page, `move-${m}`).click();
  await id(page, 'move-strike').click();
  await expect(id(page, 'fight')).toHaveCount(0);
  await select('box-key');
  await tap('strongbox', 'useItem');
  await tap('stairs', 'use');
  await tap('furnace', 'use');
  await id(page, 'chapter-continue').click();
});

test('adventure-a: chapters 6–7 can be played by tapping the picture; actions open on it', async ({ page }) => {
  await startAt(page, [...W.PROLOGUE_WALK, ...W.CHAPTER_1_WALK, ...W.CHAPTER_2_WALK, ...W.CHAPTER_3_WALK, ...W.CHAPTER_4_WALK, ...W.CHAPTER_5_WALK]);
  const { tap, select, connect, present } = ui(page);
  // Chapter 6: the council chamber. The clerk's shade is answered with clues from the journal, in order.
  await expect(id(page, 'scene-name')).toHaveText(en['scene.antechamber.name'] as string);
  await tap('board', 'examine');
  await tap('doors', 'use');
  for (const clue of ['summons', 'ledger-entry', 'master-seal']) await present(clue, 'clerk');
  await tap('table', 'examine');
  await tap('minutes', 'examine');
  await connect('minutes-gap', 'seat-plates');
  await tap('records', 'use');
  await tap('slips', 'examine');
  await connect('first-councillor', 'vote-tally');
  await tap('door', 'use');
  await tap('clerk', 'talk');
  for (const o of ['vote', 'bye']) await id(page, `opt-${o}`).click();
  await tap('records', 'use');
  await select('gaff');
  await tap('water-gate', 'useItem');
  await id(page, 'chapter-continue').click();
  // Chapter 7: the canals. Shut the upper paddle before the boat goes in; the eels are open only as they rise.
  await expect(id(page, 'scene-name')).toHaveText(en['scene.quay.name'] as string);
  await tap('pole', 'take');
  await tap('fill-paddle', 'use');
  await tap('fill-paddle', 'use');
  await tap('lock', 'use');
  await tap('empty-paddle', 'use');
  await tap('weir', 'use');
  await tap('lower-gate', 'use');
  for (const m of ['brace', 'jab', 'brace', 'brace', 'jab']) await id(page, `move-${m}`).click();
  await expect(id(page, 'fight')).toHaveCount(0);
  await tap('tunnel', 'use');
  await id(page, 'chapter-continue').click();
});

test('adventure-a: chapters 8–10 can be played by tapping the picture; actions open on it', async ({ page }) => {
  await startAt(page, W.WALKTHROUGH.slice(0, W.WALKTHROUGH.length - W.REST_WALK.length));
  const { tap, select, connect } = ui(page);
  // Chapter 8: the old shafts. The carving orders the stones; a pebble down the side shaft turns the guardian.
  await expect(id(page, 'scene-name')).toHaveText(en['scene.shaft-mouth.name'] as string);
  await tap('relief-door', 'use');
  for (const st of ['stone-2', 'stone-3', 'stone-3']) await tap(st, 'use');
  await tap('door', 'use');
  await tap('rubble', 'take');
  await select('pebbles');
  await tap('well', 'useItem');
  await tap('passage', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 9: the echo halls. Mirrors carry the light; the echoes answer; the lens beats the warden's shade.
  await tap('mirror-1', 'use');
  await tap('mirror-2', 'use');
  await tap('crystal', 'use');
  await tap('crystal', 'take');
  await tap('echoes', 'talk');
  for (const o of ['why', 'bye']) await id(page, `opt-${o}`).click();
  await tap('archway', 'use');
  for (const m of ['flash', 'step-back', 'duck', 'duck', 'flash', 'step-back', 'duck', 'duck', 'flash']) await id(page, `move-${m}`).click();
  await tap('gate', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 10: the wall of names. A rubbing and the founding stone name seat one.
  await tap('lectern', 'take');
  await tap('brazier', 'take');
  await id(page, 'item-charcoal').click();
  await id(page, 'item-vellum').click();
  await select('rubbing-kit');
  await tap('wall', 'useItem');
  await tap('founding-stone', 'examine');
  await connect('rubbing', 'guild-stone');
  await tap('stair', 'use');
  await id(page, 'chapter-continue').click();
});

test('adventure-a: chapters 11–13 to the road north can be played by tapping the picture; actions open on it', async ({ page }) => {
  await startAt(page, W.WALKTHROUGH.slice(0, W.WALKTHROUGH.length - W.CHAPTER_11_WALK.length - W.CHAPTER_12_WALK.length - W.CHAPTER_13_WALK.length - W.NORTH_WALK.length));
  const { tap, select } = ui(page);
  // Chapter 11: the guardian in two phases; the lens lights the beam; the great weight balances it.
  for (const m of ['strike', 'leap', 'brace', 'strike', 'shine', 'shield', 'kneel', 'shine']) await id(page, `move-${m}`).click();
  await tap('gate', 'use');
  await select('lens');
  await tap('socket', 'useItem');
  await tap('great-weight', 'use');
  await tap('inner-gate', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 12: the decision (here: the great sluice closed).
  await tap('venn', 'talk');
  for (const o of ['guild', 'bye']) await id(page, `opt-${o}`).click();
  await tap('charter', 'take');
  await tap('close-wheel', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 13: home. The charter goes to the keepers; the guild's letter waits.
  await expect(id(page, 'scene-name')).toHaveText(en['scene.homecoming.name'] as string);
  await select('charter');
  await tap('warden', 'useItem');
  await tap('road', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.scene]; }).toEqual([null, 'way-hut']);
});

const beforeNorth = W.WALKTHROUGH.slice(0, W.WALKTHROUGH.length - W.NORTH_WALK.length);
test('adventure-a: chapters 14–15 (the pass, the winter village) can be played by tapping the picture', async ({ page }) => {
  await startAt(page, beforeNorth);
  const { tap, select, connect } = ui(page);
  // Chapter 14: snowshoes, then from cairn to cairn; a wrong turn leads back to the hut.
  await expect(id(page, 'scene-name')).toHaveText(en['scene.way-hut.name'] as string);
  await tap('letter', 'examine');
  await tap('wall', 'examine');
  await tap('frames', 'take');
  await tap('chest', 'take');
  await select('frames');
  await id(page, 'item-straps').click();
  await expect(id(page, 'item-snowshoes')).toBeVisible();
  await tap('door', 'use');
  await tap('pine', 'use');
  await expect(id(page, 'scene-name')).toHaveText(en['scene.way-hut.name'] as string);
  await tap('door', 'use');
  for (const way of ['rock', 'pine', 'gap']) await tap(way, 'use');
  await tap('track', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 15: the finished survey and the guest book; told to the bell keeper; the sled loaded.
  await tap('inn-door', 'use');
  await tap('guest-book', 'examine');
  await tap('out', 'use');
  await tap('toll-door', 'use');
  await tap('survey', 'examine');
  await tap('glass-case', 'take');
  await tap('out', 'use');
  await connect('survey-written', 'assessor-early');
  await tap('bell-door', 'use');
  await tap('bell-keeper', 'talk');
  for (const o of ['sham', 'bye']) await id(page, `opt-${o}`).click();
  await tap('out', 'use');
  await tap('smith', 'talk');
  await tap('inn-door', 'use');
  await tap('candles', 'take');
  await tap('out', 'use');
  await select('ice-key');
  await tap('ice-gate', 'useItem');
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.scene]; }).toEqual([null, 'river-ice']);
});

test('adventure-a: chapters 16–17 (the ice road, the dam of ice) can be played by tapping, with a reload in the middle of the crossing', async ({ page }) => {
  await startAt(page, [...beforeNorth, ...W.CHAPTER_14_WALK, ...W.CHAPTER_15_WALK]);
  const { tap, select, connect } = ui(page);
  // Chapter 16: seven moves over the ice — the page closed after the fourth, then the wolf.
  const moves = W.CROSSING_WALK.map((a) => (a as { hs: string }).hs);
  for (const hs of moves.slice(0, 4)) await tap(hs, 'use');
  // The fourth move is saved: embers and you back on the near bank, the pitch on the far one.
  await expect.poll(async () => { const f = (await saved(page)).flags; return ['fire-over', 'pitch-over', 'candles-over', 'self-over'].map((k) => f[k] ?? 0); }).toEqual([0, 1, 0, 0]);
  const before = await saved(page);
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toHaveText(en['scene.river-ice.name'] as string);
  expect(await saved(page)).toEqual(before);
  for (const hs of moves.slice(4)) await tap(hs, 'use');
  await tap('bank', 'use');
  await select('fire-pot');
  await id(page, 'item-pitch').click();
  await expect(id(page, 'item-torch')).toBeVisible();
  for (let i = 0; i < 3; i++) for (const m of ['turn-away', 'turn-away', 'step-aside', 'thrust']) await id(page, `move-${m}`).click();
  await tap('way', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 17: the old marks by candlelight, three stakes from two footings, the door's three signs.
  await select('candles');
  await tap('plaque', 'useItem');
  await tap('ladder', 'use');
  await select('sighting-glass');
  await tap('stake-1', 'useItem');
  await tap('stand', 'use');
  await tap('stake-2', 'useItem');
  await tap('stake-3', 'useItem');
  await tap('field-book', 'examine');
  await connect('old-marks', 'stakes-now');
  await tap('down', 'use');
  for (const sign of ['wave', 'tower', 'key']) await tap(sign, 'use');
  await tap('door', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.scene]; }).toEqual([null, 'warm-gallery']);
});

test('adventure-a: chapters 18–19 (the warm gallery, the winding hall) can be played by tapping, with a reload in the middle of the winches', async ({ page }) => {
  await startAt(page, [...beforeNorth, ...W.PASS_TO_DAM_WALK]);
  const { tap } = ui(page);
  // Chapter 18: the proof first; then four measures out of five and three.
  await tap('pipe', 'examine');
  await tap('seal', 'take');
  await tap('chalk', 'examine');
  await tap('steps', 'use');
  for (const a of W.MEASURE_WALK) await tap((a as { hs: string }).hs, 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.melt-chamber.gate.use.0'] as string);
  await tap('passage', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 19: the stair of stones, raised two notches; the page closed after the third turn.
  await tap('plate', 'examine');
  const winches = W.WINCH_WALK.map((a) => (a as { hs: string }).hs);
  for (const hs of winches.slice(0, 3)) await tap(hs, 'use');
  const stones = async () => { const f = (await saved(page)).flags; return ['stone-1', 'stone-2', 'stone-3', 'sweep'].map((k) => f[k] ?? 0); };
  await expect.poll(stones).toEqual([2, 4, 0, 0]);
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toHaveText(en['scene.winding-hall.name'] as string);
  expect(await stones()).toEqual([2, 4, 0, 0]);
  for (const hs of winches.slice(3)) await tap(hs, 'use');
  await tap('grille', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.scene]; }).toEqual([null, 'ice-wall']);
});

test('adventure-a: chapters 20–21 (the names in the ice, the first keepers) can be played by tapping', async ({ page }) => {
  await startAt(page, [...beforeNorth, ...W.PASS_TO_DAM_WALK, ...W.CHAPTER_18_WALK, ...W.CHAPTER_19_WALK]);
  const { tap, select, connect } = ui(page);
  // Chapter 20: four moments by the candle's height, the list through the magnifier, Marit Holm.
  await select('candles');
  for (const m of ['council', 'boat', 'pass', 'water']) await tap(m, 'useItem');
  await select('magnifier');
  await tap('water', 'useItem');
  await tap('marit', 'talk');
  for (const o of ['names', 'bye']) await id(page, `opt-${o}`).click();
  await tap('way', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 21: two carvings, one reason; then the figure that does the opposite.
  await tap('panel-tell', 'examine');
  await tap('panel-call', 'examine');
  await connect('sign-tell', 'sign-call');
  await tap('floor-stair', 'use');
  await expect(id(page, 'scene-name')).toHaveText(en['scene.mirror-ice.name'] as string);
  for (const a of W.MIRROR_WALK) await tap((a as { hs: string }).hs, 'use');
  await expect(id(page, 'outcome')).toContainText(en['hs.mirror-ice.to-key.use.0'] as string);
  await tap('far-arch', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.scene]; }).toEqual([null, 'lake-shore']);
});

test('adventure-a: chapters 22–23 (the older water, the assessor’s sled) can be played by tapping, with a reload between the two phases of the fight', async ({ page }) => {
  await startAt(page, [...beforeNorth, ...W.PASS_TO_DAM_WALK, ...W.DEEP_WALK]);
  const { tap, select, connect } = ui(page);
  const moves = (as: readonly unknown[]) => as.map((a) => (a as { move: string }).move);
  // Chapter 22: wax out of the candles; the Singer unheard; the page closed; the Singer listening.
  await tap('niche', 'examine');
  await select('candles');
  await id(page, 'item-fire-pot').click();
  await expect(id(page, 'item-ear-wax')).toBeVisible();
  await tap('ledge', 'use');
  for (const m of moves(W.TIDE_WALK)) await id(page, `move-${m}`).click();
  await expect.poll(async () => { const s = await saved(page); return [s.flags['tide-crossed'], s.items.includes('ear-wax')]; }).toEqual([2, false]);
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toHaveText(en['scene.singer-rock.name'] as string);
  // What the Singer is about to do is still announced after the reload.
  await expect(id(page, 'fight-intent')).toHaveText(en['duel.song.intent.verse'] as string);
  for (const m of moves(W.SONG_WALK)) await id(page, `move-${m}`).click();
  await tap('stair', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 23: the chip in the press and in the seal; the letter in the mirror; the letter from home.
  await select('magnifier');
  await tap('seal-press', 'useItem');
  await id(page, 'item-lead-seal').click();
  await connect('press-nick', 'seal-nick');
  await tap('mail-sack', 'examine');
  await tap('back-door', 'use');
  await tap('mirror', 'take');
  await select('hand-mirror');
  await tap('blotter', 'useItem');
  await tap('blue-books', 'examine');
  await connect('guild-order', 'other-survey');
  await tap('out', 'use');
  await tap('lane', 'use');
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.scene]; }).toEqual([null, 'moot-hall']);
});

test('adventure-a: chapters 24–26 (the moot, the night of the thaw, spring) can be played by tapping to the end of the story', async ({ page }) => {
  await startAt(page, [...beforeNorth, ...W.PASS_TO_DAM_WALK, ...W.DEEP_WALK, ...W.CHAPTER_22_WALK, ...W.CHAPTER_23_WALK]);
  const { tap, select, present } = ui(page);
  // Chapter 24: four claims, four proofs, then the pen.
  await tap('assessor', 'talk');
  await present('dam-moving', 'assessor');
  await select('lead-seal');
  await tap('assessor', 'useItem');
  await present('guild-plan', 'assessor');
  await present('valley-letter', 'assessor');
  await tap('survey', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 25: three people, three posts; Marit Holm; this time the water is let go.
  for (const [who, post] of [['smith', 'pipe'], ['innkeeper', 'bell'], ['bell-keeper', 'lake']] as const) {
    await tap(who, 'talk');
    await id(page, `opt-${post}`).click();
  }
  await tap('lantern', 'use');
  await expect(id(page, 'scene-name')).toHaveText(en['scene.night-crown.name'] as string);
  await tap('marit', 'talk');
  for (const o of ['promise', 'bye']) await id(page, `opt-${o}`).click();
  await tap('gate-wheel', 'use');
  await id(page, 'chapter-continue').click();
  // Chapter 26: the chisel, the wall, the open door.
  await tap('smith', 'talk');
  await tap('track', 'use');
  await select('chisel');
  await tap('wall', 'useItem');
  await tap('door', 'use');
  await expect.poll(async () => (await saved(page)).ended).toBe('released-end');
});

test('adventure-a: a tap on the picture opens the place and brings its actions into view (phones)', async ({ page }) => {
  await startGame(page, 'adventure-a');
  await id(page, 'spot-path').click({ force: true });
  await expect(id(page, 'act-use-path')).toBeInViewport();
});

test('adventure-a: Arabic keeps the picture unmirrored and the text view right-to-left', async ({ page }) => {
  await startGame(page, 'adventure-a');
  await page.getByTestId('language-menu').locator('summary').click();
  await page.getByTestId('header-language').selectOption('ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  // A language switch re-renders the game page; the saved game continues in Arabic.
  await page.getByTestId('continue').click();
  await expect(id(page, 'scene-name')).toBeVisible();
  await expect(root(page).locator('.wp-adv__figure')).toHaveCSS('direction', 'ltr');
  const width = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(width).toBeLessThanOrEqual(1);
});
