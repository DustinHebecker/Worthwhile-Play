import { expect, test, type Page } from '@playwright/test';
import { readSave, startGame } from '../../packages/testing/src/e2e';
import { en } from '../../packages/games/adventure-b/src/content/en';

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

test('adventure-b: the slice can be played by tapping, through both time rooms, with a reload in the middle of the duct', async ({ page }) => {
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
  await expect(id(page, 'chapter-continue')).toBeVisible();
  await expect.poll(async () => { const s = await saved(page); return [s.ended, s.time?.stages]; }).toEqual(['slice-end', { duct: 1, lab: 1 }]);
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
