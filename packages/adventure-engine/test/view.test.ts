// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { createTestContext } from '@wp/testing';
import type { GameModule } from '@wp/game-core';
import { ADVENTURE_UI_MESSAGES, popoverPlacement, shapeBox, type AdventureState, type Speech } from '../src';
import { FIGHT } from './fight';
import { WATCHTOWER } from './fixture';
import { fixtureGame } from './game';

const game = fixtureGame();
beforeAll(() => game.preload?.('en'));

const setup = (speech?: Speech) => {
  const g = speech ? fixtureGame(speech) : game;
  const ctx = createTestContext(g as GameModule<unknown>);
  const inst = g.create(ctx.context);
  inst.newGame({ seed: 1 });
  const root = ctx.context.root;
  const q = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const click = (id: string) => {
    const el = q(id);
    if (!el) throw new Error(`no element ${id}; outcome: ${q('outcome')?.textContent}`);
    el.click();
  };
  return { ctx, inst, root, q, click, state: () => inst.serialize() as AdventureState };
};

describe('adventure view', () => {
  it('shows the scene, its description, the start text and the things here', () => {
    const { root, q } = setup();
    expect(q('scene-name')?.textContent).toBe('en:scene.yard.name');
    expect(root.textContent).toContain('en:scene.yard.desc');
    expect(q('outcome')?.textContent).toBe('en:scene.yard.enter.0');
    expect([...root.querySelectorAll('[data-testid^="hs-"]')].map((b) => b.textContent)).toEqual(['en:hs.yard.rope.name', 'en:hs.yard.keeper.name', 'en:hs.yard.stair.name', 'en:hs.yard.window.name']);
    expect(root.querySelector('svg')?.getAttribute('aria-label')).toBe('en:scene.yard.desc');
  });

  it('shows the description variant that holds, in the text and on the picture (Scene.desc, P18)', async () => {
    const adv = { ...WATCHTOWER, scenes: WATCHTOWER.scenes.map((sc) => (sc.id === 'yard' ? { ...sc, desc: [{ when: { not: { has: 'rope' } } }, {}] } : sc)) };
    const g = fixtureGame(undefined, adv);
    await g.preload?.('en');
    const ctx = createTestContext(g as GameModule<unknown>);
    const inst = g.create(ctx.context);
    inst.newGame({ seed: 1 });
    const root = ctx.context.root;
    expect(root.querySelector('.wp-adv__desc')?.textContent).toBe('en:scene.yard.desc.0');
    root.querySelector<HTMLElement>('[data-testid="hs-rope"]')?.click();
    root.querySelector<HTMLElement>('[data-testid="act-take-rope"]')?.click();
    expect(root.querySelector('.wp-adv__desc')?.textContent).toBe('en:scene.yard.desc.1');
    expect(root.querySelector('svg')?.getAttribute('aria-label')).toBe('en:scene.yard.desc.1');
  });

  it('a place opens its actions; acting closes the menu, shows the outcome and requests a save', () => {
    const { ctx, q, click, state } = setup();
    click('hs-rope');
    expect(q('hs-rope')?.getAttribute('aria-expanded')).toBe('true');
    expect(q('act-take-rope')).not.toBeNull();
    expect(q('act-talk-rope')).toBeNull();
    click('act-take-rope');
    expect(state().items).toEqual(['rope']);
    expect(q('outcome')?.textContent).toBe('en:hs.yard.rope.take.0');
    expect(q('act-take-rope')).toBeNull();
    expect(ctx.saveRequests()).toBe(1);
    expect(q('item-rope')?.textContent).toBe('en:item.rope.name');
  });

  it('a tap on the picture opens the same actions right there on the picture (never acts directly)', () => {
    const { root, q, state } = setup();
    q('spot-keeper')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(state().dialogue).toBeNull();
    const pop = q('popover');
    expect(pop?.parentElement?.classList.contains('wp-adv__stage')).toBe(true);
    expect(pop?.querySelector('[data-testid="act-talk-keeper"]')).not.toBeNull();
    expect(pop?.textContent).toContain('en:hs.yard.keeper.name');
    // Only one menu at a time: the list entry stays closed.
    expect(q('hs-keeper')?.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelectorAll('[data-testid="act-talk-keeper"]').length).toBe(1);
    expect(q('spot-keeper')?.getAttribute('aria-hidden')).toBe('true');
    expect(q('spot-keeper')?.querySelector('title')?.textContent).toBe('en:hs.yard.keeper.name');
  });

  it('acting on the picture closes the popover, keeps the page in place and shows the outcome below the picture', () => {
    const { root, q, click, state } = setup();
    q('spot-rope')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    click('act-take-rope');
    expect(state().items).toEqual(['rope']);
    expect(q('popover')).toBeNull();
    expect(root.contains(document.activeElement) && document.activeElement !== root).toBe(false);
    const order = [...root.querySelectorAll('.wp-adv > *')].map((e) => e.className.split(' ')[0]);
    expect(order.indexOf('wp-adv__outcome')).toBe(order.indexOf('wp-adv__figure') + 1);
    expect(order.indexOf('wp-adv__inventory')).toBeLessThan(order.indexOf('wp-adv__things'));
  });

  it('the popover closes with a second tap, a tap beside every place, its close button or Escape', () => {
    const { root, q, click } = setup();
    const tap = (id: string) => q(id)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    tap('spot-keeper');
    tap('spot-keeper');
    expect(q('popover')).toBeNull();
    tap('spot-keeper');
    root.querySelector('svg')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(q('popover')).toBeNull();
    tap('spot-keeper');
    click('act-close-keeper');
    expect(q('popover')).toBeNull();
    tap('spot-keeper');
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(q('popover')).toBeNull();
    // A tap on another place moves the popover there.
    tap('spot-keeper');
    tap('spot-rope');
    expect(q('popover')?.getAttribute('aria-label')).toBe('en:hs.yard.rope.name');
  });

  it('on the picture, clues to present open as a second step, with a way back', () => {
    const { q, click, state } = setup();
    const at = (hs: string, verb: string) => (click(`hs-${hs}`), click(`act-${verb}-${hs}`));
    const tap = (id: string) => q(id)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    at('keeper', 'talk');
    click('opt-shifts');
    click('opt-thanks');
    at('stair', 'use');
    at('ledger', 'examine');
    click('clue-shifts');
    click('clue-ledger-dates');
    click('connect');
    click('travel-yard');
    tap('spot-keeper');
    expect(q('act-talk-keeper')).not.toBeNull();
    expect(q('act-present-gate-unwatched-keeper')).toBeNull();
    click('present-keeper');
    expect(q('act-talk-keeper')).toBeNull();
    expect(q('popover')?.textContent).toContain('en:clue.gate-unwatched');
    click('back-keeper');
    expect(q('act-present-gate-unwatched-keeper')).toBeNull();
    click('present-keeper');
    click('act-present-gate-unwatched-keeper');
    expect(state().items).toContain('chest-key');
    expect(q('popover')).toBeNull();
    // Reopened, the popover starts with the actions again.
    tap('spot-keeper');
    expect(q('act-talk-keeper')).not.toBeNull();
    // The text view lists the clues directly.
    click('hs-keeper');
    expect(q('present-keeper')).toBeNull();
    expect(q('act-present-gate-unwatched-keeper')).not.toBeNull();
  });

  it('a new clue is announced below the picture as new in the journal; marks clear after every connection attempt', () => {
    const { q, click, state } = setup();
    click('hs-keeper');
    click('act-talk-keeper');
    click('opt-shifts');
    expect(q('outcome')?.textContent).toContain('New in the journal: en:clue.shifts');
    click('opt-thanks');
    click('hs-stair');
    click('act-use-stair');
    click('hs-ledger');
    click('act-examine-ledger');
    expect(state().clues).toEqual(['shifts', 'ledger-dates']);
    // A wrong pair: the marks clear, so the next two taps mark a fresh pair instead of unmarking one.
    click('clue-shifts');
    click('clue-shifts');
    expect(q('clue-shifts')?.getAttribute('aria-pressed')).toBe('false');
    click('clue-shifts');
    click('clue-ledger-dates');
    click('connect');
    expect(state().clues).toContain('gate-unwatched');
    expect(q('clue-shifts')?.getAttribute('aria-pressed')).toBe('false');
    expect(q('clue-ledger-dates')?.getAttribute('aria-pressed')).toBe('false');
    expect(q('connect')).toBeNull();
    expect(q('outcome')?.textContent).toContain('New in the journal: en:clue.gate-unwatched');
  });

  it('a tap on the picture brings the popover into view (phones, review L4)', () => {
    const { q } = setup();
    const calls: unknown[] = [];
    const original = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = function (arg?: boolean | ScrollIntoViewOptions) {
      calls.push([this.className, arg]);
    };
    try {
      q('spot-stair')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(calls).toEqual([['wp-adv__menu wp-adv__menu--pop', { block: 'nearest', inline: 'nearest' }]]);
      expect(q('popover')?.getAttribute('aria-label')).toBe('en:hs.yard.stair.name');
    } finally {
      HTMLElement.prototype.scrollIntoView = original;
    }
  });

  it('refusals are explained with the shared texts and change nothing', () => {
    const { ctx, q, click, state } = setup();
    const before = JSON.stringify(state());
    click('hs-window');
    click('act-use-window');
    expect(q('outcome')?.textContent).toBe('en:hs.yard.window.use.1');
    const s = JSON.parse(before) as AdventureState;
    expect(state().scene).toBe(s.scene);
    expect(ctx.saveRequests()).toBe(1);
  });

  it('plays the whole fixture through the text view to the ending, and reports it once', () => {
    const { ctx, q, click, state } = setup();
    const at = (hs: string, verb: string) => (click(`hs-${hs}`), click(`act-${verb}-${hs}`));
    at('rope', 'take');
    at('keeper', 'talk');
    expect(q('opt-shifts')).not.toBeNull();
    expect(q('hs-rope')).toBeNull();
    click('opt-shifts');
    click('opt-thanks');
    at('stair', 'use');
    expect(q('scene-name')?.textContent).toBe('en:scene.cellar.name');
    at('hook', 'take');
    at('ledger', 'examine');
    click('item-rope');
    expect(q('item-rope')?.getAttribute('aria-pressed')).toBe('true');
    click('item-hook');
    expect(state().items).toEqual(['grapnel']);
    expect(q('chapter-continue')).not.toBeNull();
    click('chapter-continue');
    click('clue-shifts');
    click('clue-ledger-dates');
    click('connect');
    expect(state().clues).toContain('gate-unwatched');
    click('travel-yard');
    click('hs-keeper');
    click('act-present-gate-unwatched-keeper');
    expect(state().items).toContain('chest-key');
    click('item-grapnel');
    click('hs-window');
    click('act-useItem-window');
    at('window', 'use');
    click('item-chest-key');
    click('hs-chest');
    click('act-useItem-chest');
    expect(state().ended).toBe('map-found');
    expect(ctx.results).toEqual([{ outcome: 'completed', stats: { actions: state().actions, hints: 0 } }]);
    expect(state().actions).toBe(17); // the 14 walkthrough actions + 3 item selections
  });

  it('hints: three tiers per open goal, in the hints panel', () => {
    const { q, click, state } = setup();
    click('hint-explore');
    click('hint-explore');
    expect(q('hints')?.textContent).toContain('en:goal.explore.hint.2');
    click('hint-explore');
    expect(state().hints).toEqual({ explore: 3 });
    expect(q('hint-explore')).toBeNull();
  });

  it('marking clues toggles them; only two are kept', () => {
    const { q, click } = setup();
    click('hs-keeper');
    click('act-talk-keeper');
    click('opt-shifts');
    click('opt-thanks');
    click('clue-shifts');
    expect(q('clue-shifts')?.getAttribute('aria-pressed')).toBe('true');
    expect(q('connect')).toBeNull();
    click('clue-shifts');
    expect(q('clue-shifts')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('Escape closes an open menu and returns focus to the place', () => {
    const { root, q, click } = setup();
    click('hs-stair');
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(q('act-use-stair')).toBeNull();
    expect(document.activeElement).toBe(q('hs-stair'));
  });

  it('reveal toggles the outlines of all places', () => {
    const { root, q } = setup();
    const box = q('reveal') as HTMLInputElement;
    box.checked = true;
    box.dispatchEvent(new Event('change'));
    expect(root.querySelector('svg')?.classList.contains('wp-adv__picture--reveal')).toBe(true);
  });

  it('read aloud speaks outcomes in the UI locale only when switched on, and stops on pause', () => {
    const spoken: string[] = [];
    let cancelled = 0;
    const speech: Speech = { speak: (text, lang) => spoken.push(`${lang}|${text}`), cancel: () => void cancelled++ };
    const { q, click, inst } = setup(speech);
    click('hs-rope');
    click('act-take-rope');
    expect(spoken).toEqual([]);
    const box = q('read-aloud') as HTMLInputElement;
    box.checked = true;
    box.dispatchEvent(new Event('change'));
    click('hs-keeper');
    click('act-examine-keeper');
    expect(spoken).toEqual(['en|en:hs.yard.keeper.desc']);
    inst.pause();
    expect(cancelled).toBeGreaterThan(0);
  });

  it('without speech synthesis there is no read-aloud option', () => {
    expect(setup().q('read-aloud')).toBeNull();
  });

  it('restores an open dialogue and a selected item exactly', () => {
    const a = setup();
    a.click('hs-rope');
    a.click('act-take-rope');
    a.click('item-rope');
    a.click('hs-keeper');
    a.click('act-talk-keeper');
    const saved = a.state();
    const b = setup();
    b.inst.restore(saved);
    expect(b.state()).toEqual(saved);
    expect(b.q('opt-shifts')).not.toBeNull();
    b.click('opt-bye');
    expect(b.q('item-rope')?.getAttribute('aria-pressed')).toBe('true');
  });

  it('shared interface texts exist in all 16 locales with the same keys', () => {
    const keys = Object.keys(ADVENTURE_UI_MESSAGES.en ?? {}).sort();
    for (const l of SUPPORTED_LOCALES) expect(Object.keys(ADVENTURE_UI_MESSAGES[l] ?? {}).sort(), l).toEqual(keys);
    expect(keys.filter((k) => k.startsWith('adv.refuse.')).length).toBe(16);
  });
});

describe('popover placement', () => {
  it('measures rectangles and polygons', () => {
    expect(shapeBox({ x: 10, y: 20, w: 30, h: 40 })).toEqual({ x: 10, y: 20, w: 30, h: 40 });
    expect(shapeBox({ points: [[100, 50], [300, 10], [200, 400]] })).toEqual({ x: 100, y: 10, w: 200, h: 390 });
  });

  it('opens below a place with room below, centred on it', () => {
    expect(popoverPlacement({ x: 700, y: 100, w: 200, h: 200 })).toEqual({ top: '33.33%', left: '50%', transform: 'translateX(-50%)' });
  });

  it('opens above a place near the bottom, aligned to the picture edge near the edges', () => {
    expect(popoverPlacement({ x: 100, y: 600, w: 200, h: 200 })).toEqual({ bottom: '33.33%', left: '6.25%' });
    expect(popoverPlacement({ x: 1400, y: 600, w: 200, h: 200 })).toEqual({ bottom: '33.33%', right: '0%' });
  });

  it('prefers the side with more room, and goes on top of a place that leaves room on neither side', () => {
    const centred = { left: '46.88%', transform: 'translateX(-50%)' };
    expect(popoverPlacement({ x: 700, y: 500, w: 100, h: 80 })).toEqual({ bottom: '44.44%', ...centred });
    expect(popoverPlacement({ x: 700, y: 320, w: 100, h: 100 })).toEqual({ top: '46.67%', ...centred });
    expect(popoverPlacement({ x: 700, y: 270, w: 100, h: 300 })).toEqual({ top: '63.33%', ...centred });
    expect(popoverPlacement({ x: 700, y: 310, w: 100, h: 300 })).toEqual({ bottom: '65.56%', ...centred });
    expect(popoverPlacement({ x: 700, y: 200, w: 100, h: 600 })).toEqual({ top: '22.22%', left: '46.88%', transform: 'translateX(-50%)' });
  });

  it('boundaries: exactly a quarter from an edge is still centred', () => {
    expect(popoverPlacement({ x: 300, y: 0, w: 200, h: 100 }).left).toBe('25%');
    expect(popoverPlacement({ x: 1100, y: 0, w: 200, h: 100 }).left).toBe('75%');
  });
});

describe('a scene that has to be seen as a whole', () => {
  it('is drawn as narrow as its places allow; every other scene keeps the stylesheet width', async () => {
    const width = async (whole: boolean) => {
      const first = WATCHTOWER.scenes[0]!;
      const spot = { id: 'plan', shape: { x: 100, y: 100, w: 200, h: 400 }, on: { examine: [{}] } };
      const g = fixtureGame(undefined, { ...WATCHTOWER, scenes: [{ ...first, hotspots: [...first.hotspots.map((h) => ({ ...h, shape: { x: 400, y: 100, w: 400, h: 300 } })), spot], ...(whole ? { whole: true } : {}) }, ...WATCHTOWER.scenes.slice(1)] });
      await g.preload?.('en');
      const ctx = createTestContext(g as GameModule<unknown>);
      g.create(ctx.context).newGame({ seed: 1 });
      return (ctx.context.root.querySelector('.wp-adv__stage') as HTMLElement).style.getPropertyValue('inline-size');
    };
    // The smallest side is 200 of 1600 units: 44 px need a picture of 352 px.
    expect([await width(false), await width(true)]).toEqual(['', 'max(100%, 352px)']);
  });
});

describe('fight status', () => {
  it('shows the foe and the player strength in words while the fight lasts, and hides it once won', async () => {
    const g = fixtureGame(undefined, FIGHT);
    await g.preload?.('en');
    const ctx = createTestContext(g as GameModule<unknown>);
    const inst = g.create(ctx.context);
    inst.newGame({ seed: 1 });
    const root = ctx.context.root;
    const q = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    expect(q('fight')?.textContent).toContain('en:duel.hound.name: strength 3 of 3');
    expect(q('fight')?.textContent).toContain('Your strength: 3 of 3');
    // Strength is shown as text; the dots are hidden from screen readers.
    expect(q('fight')?.querySelector('[aria-hidden="true"]')?.textContent).toBe('●●● ');
    // One labelled button per move, right in the fight panel.
    expect(q('move-strike')?.textContent).toBe('en:duel.hound.move.strike');
    q('move-strike')?.click();
    expect(q('fight')?.textContent).toContain('strength 2 of 3');
    expect(q('outcome')?.textContent).toContain('en:duel.hound.intent.crouch');
    // Brace through the crouch and the spring, strike at the circle — twice.
    for (const move of ['brace', 'brace', 'strike', 'brace', 'brace', 'strike']) q(`move-${move}`)?.click();
    expect(q('fight')).toBeNull();
    expect(q('move-strike')).toBeNull();
  });

  it('the foe’s announced intent is always on screen: when the fight begins, after a look around, and after a reload', async () => {
    const g = fixtureGame(undefined, FIGHT);
    await g.preload?.('en');
    const ctx = createTestContext(g as GameModule<unknown>);
    const inst = g.create(ctx.context);
    inst.newGame({ seed: 1 });
    const q = (id: string) => ctx.context.root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    // The first turn has no turn before it that could have announced it.
    expect(q('fight-intent')?.textContent).toBe('en:duel.hound.intent.circle');
    q('move-strike')?.click();
    // Just announced by the outcome of the turn: said once, not twice.
    expect(q('outcome')?.textContent).toContain('en:duel.hound.intent.crouch');
    expect(q('fight-intent')).toBeNull();
    // Looking at something replaces the outcome; the announcement stays.
    q('hs-hound')?.click();
    q('act-examine-hound')?.click();
    expect(q('outcome')?.textContent).not.toContain('intent');
    expect(q('fight-intent')?.textContent).toBe('en:duel.hound.intent.crouch');
    const later = createTestContext(g as GameModule<unknown>);
    g.create(later.context).restore(JSON.parse(JSON.stringify(inst.serialize())));
    expect(later.context.root.querySelector('[data-testid="fight-intent"]')?.textContent).toBe('en:duel.hound.intent.crouch');
  });
});

describe('a finished adventure, opened again', () => {
  it('shows how it ended instead of an empty scene without a word', async () => {
    const g = fixtureGame(undefined, FIGHT);
    await g.preload?.('en');
    const ctx = createTestContext(g as GameModule<unknown>);
    const inst = g.create(ctx.context);
    inst.newGame({ seed: 1 });
    const q = (id: string) => ctx.context.root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    for (const move of ['strike', 'brace', 'brace', 'strike', 'brace', 'brace', 'strike']) q(`move-${move}`)?.click();
    const end = inst.serialize() as { ended: string | null };
    expect(end.ended).not.toBeNull();
    const later = createTestContext(g as GameModule<unknown>);
    g.create(later.context).restore(JSON.parse(JSON.stringify(end)));
    expect(later.context.root.querySelector('[data-testid="outcome"]')?.textContent).toBe(`en:ending.${end.ended}`);
    // The end was reported when it happened, not again.
    expect(later.results).toHaveLength(0);
  });
});
