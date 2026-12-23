// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext } from '@wp/testing';
import type { GameModule } from '@wp/game-core';
import { ADVENTURE_UI_MESSAGES, BEAT_MS, compile, initialState, step, TEMPO, TICKS, type Action, type Adventure, type AdventureState, type Scheduler } from '../src';
import { fixtureGame } from './game';
import { CRANE, CRANE_WALKTHROUGH } from './crane';
import { SC, STATION, STATION_WALKTHROUGH } from './station';
import { twin as twinFans, twinRoom } from './twin';

/** The twin fans with a third one: two effects at once, three things to hold. */
const TWIN = ((): Adventure => {
  const adv = twinFans();
  const room = twinRoom();
  return { ...adv, time: { ...adv.time!, rooms: [{ ...room, objects: [...room.objects, { id: 'fan-c', hs: 'back', states: ['a', 'b'], next: { a: 'b', b: 'a' }, holdable: true }] }] } };
})();

/** A clock that never runs by itself: the test fires its ticks. */
function manualClock() {
  const timers: { ms: number; tick: () => void }[] = [];
  const clock: Scheduler = {
    every(ms, tick) {
      const timer = { ms, tick };
      timers.push(timer);
      return () => void timers.splice(timers.indexOf(timer), 1);
    }
  };
  return { clock, timers, fire: (n = 1) => Array.from({ length: n }, () => timers[0]?.tick()) };
}

/** A state reached by playing actions with the engine (no view). */
const played = (actions: readonly Action[]): AdventureState =>
  actions.reduce((s, a) => {
    const r = step(SC, s, a);
    if (!r.out.ok) throw new Error(`refused ${JSON.stringify(a)}: ${r.out.reason}`);
    return r.state;
  }, initialState(SC, 1));

/** In the garden: the first 13 walkthrough actions (duct and lab solved, hasten and rewind granted). */
const GARDEN_ENTRY = STATION_WALKTHROUGH.slice(0, 13);

let mc = manualClock();
// One module (its texts preloaded once); its clock hands every timer to the current test's manual clock.
const module = fixtureGame(undefined, STATION, { every: (ms, tick) => mc.clock.every(ms, tick) });
const game = () => module;
beforeAll(() => module.preload?.('en'));
afterEach(() => {
  document.body.replaceChildren();
  mc = manualClock();
});

const setup = (opts: { reducedMotion?: boolean; from?: AdventureState } = {}) => {
  const g = game();
  const ctx = createTestContext(g as GameModule<unknown>);
  const context = { ...ctx.context, reducedMotion: opts.reducedMotion ?? true };
  const inst = g.create(context);
  if (opts.from) inst.restore(opts.from);
  else inst.newGame({ seed: 1 });
  const root = context.root;
  const q = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const click = (id: string) => {
    const el = q(id);
    if (!el) throw new Error(`no element ${id}; outcome: ${q('outcome')?.textContent}`);
    el.click();
  };
  const at = (hs: string, verb: string) => (click(`hs-${hs}`), click(`act-${verb}-${hs}`));
  const state = () => inst.serialize();
  const run = () => state().time?.room;
  const beat = () => (run()?.ticks ?? NaN) / TICKS;
  const tap = (hs: string) => q(`spot-${hs}`)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return { ctx, inst, root, q, click, at, state, run, beat, tap };
};

/** Opens a place's menu in the list of things (if not open yet) and presses one of its buttons. */
const inMenu = (v: ReturnType<typeof setup>, hs: string, id: string) => {
  if (!v.q(id)) v.click(`hs-${hs}`);
  v.click(id);
};

describe('time bar and the device in words', () => {
  it('appear only in a time room in progress; the words are a closed panel', () => {
    const v = setup();
    expect(v.q('time-bar')).toBeNull();
    expect(v.q('time-panel')).toBeNull();
    v.at('duct-door', 'use');
    expect(v.q('time-bar')?.getAttribute('aria-label')).toBe('Time device');
    const panel = v.q('time-panel');
    expect(panel?.tagName).toBe('DETAILS');
    expect(panel?.hasAttribute('open')).toBe(false);
    expect(panel?.querySelector('summary')?.textContent).toBe('Time device: every state in words');
    // The bar sits right under the picture, before the outcome.
    const order = [...v.root.querySelectorAll('.wp-adv__figure, [data-testid="time-bar"], [data-testid="outcome"]')].map((e) => e.getAttribute('data-testid') ?? 'figure');
    expect(order).toEqual(['figure', 'time-bar', 'outcome']);
    v.at('back', 'use');
    expect(v.q('time-bar')).toBeNull();
    expect(v.q('time-panel')).toBeNull();
  });

  it('the bar shows the beat and the capacity; the words show every object with its state, marks as glyph plus word', () => {
    const v = setup();
    v.at('duct-door', 'use');
    expect(v.q('time-beat')?.textContent).toBe('Beat: 0');
    // A device that manages one thing at a time does not count.
    expect(v.q('time-capacity')).toBeNull();
    expect(v.q('time-state-fan')?.textContent).toBe('en:obj.fan.p0');
    expect(v.q('time-obj-fan')?.getAttribute('aria-label')).toBe('en:hs.duct.fan.name');
    const mark = v.q('time-marked-fan');
    expect(mark?.textContent).toBe('◆ marked');
    expect(mark?.querySelector('[aria-hidden="true"]')?.textContent).toBe('◆');
    expect(v.q('time-state-passage')?.textContent).toBe('en:obj.passage.out');
    expect(v.q('time-marked-passage')).toBeNull();
    expect(v.q('time-obj-passage')?.textContent).toContain('not marked');
    expect(v.q('time-panel')?.querySelector('button')).toBeNull();
    // The picture marks the place too (decoration only).
    expect(v.q('mark-fan')?.textContent).toBe('◆');
    expect(v.q('mark-fan')?.getAttribute('aria-hidden')).toBe('true');
    expect(v.q('mark-passage')).toBeNull();
  });

  it('the effects in use are counted as soon as the device manages more than one', () => {
    const s = played([{ a: 'use', hs: 'duct-door' }]);
    const v = setup({ from: { ...s, flags: { ...s.flags, capacity: 2 } } });
    expect(v.q('time-capacity')?.textContent).toBe('Effects in use: 0 of 2');
    v.click('desk-hold-fan');
    expect(v.q('time-capacity')?.textContent).toBe('Effects in use: 1 of 2');
  });

  it('the switches: one row per marked thing with its state and its powers, pressed while on; the same button lets go', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    const rows = [...(v.q('desk')?.querySelectorAll('li') ?? [])];
    expect(rows.map((x) => [x.getAttribute('role'), x.getAttribute('aria-label')])).toEqual([['group', 'en:hs.garden.vine.name'], ['group', 'en:hs.garden.cell.name']]);
    expect(v.q('desk-state-vine')?.textContent).toBe('en:obj.vine.sprout');
    expect([...v.root.querySelectorAll('[data-testid^="desk-"][data-testid$="-cell"]')].map((e) => e.getAttribute('data-testid'))).toEqual(['desk-state-cell', 'desk-slow-cell', 'desk-hasten-cell']);
    const hasten = v.q('desk-hasten-cell');
    expect([hasten?.textContent, hasten?.getAttribute('aria-pressed')]).toEqual(['≫ Hasten', 'false']);
    v.click('desk-hasten-cell');
    expect(v.run()?.effects).toEqual({ cell: 'hasten' });
    expect(v.q('desk-hasten-cell')?.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(v.q('desk-hasten-cell'));
    // Another power takes its place; pressing the one that is on lets go.
    v.click('desk-slow-cell');
    expect(v.run()?.effects).toEqual({ cell: 'slow' });
    v.click('desk-slow-cell');
    expect(v.run()?.effects).toEqual({});
    // No switch for what the player has no power over yet, none for things that carry no mark.
    const duct = setup();
    duct.at('duct-door', 'use');
    expect([...duct.root.querySelectorAll('[data-testid^="desk-"]')].map((e) => e.getAttribute('data-testid'))).toEqual(['desk-state-fan', 'desk-hold-fan']);
  });
});

describe('the device in the menu of a place', () => {
  it('shows the state, then only the powers the object is marked for; an unmarked thing gets no powers', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('hs-fan');
    expect(v.q('menu-state-fan')?.textContent).toBe('en:obj.fan.p0');
    expect(v.q('time-hold-fan')?.textContent).toBe('‖ Hold');
    expect(v.q('time-hold-fan')?.getAttribute('aria-disabled')).toBeNull();
    // Slow is granted but the fan is not marked for it: not offered at all (no disabled clutter).
    expect(v.q('time-slow-fan')).toBeNull();
    expect(v.q('time-hasten-fan')).toBeNull();
    // The device part comes first, before the verbs.
    const ids = [...(v.q('hs-fan')?.parentElement?.querySelectorAll('[data-testid]') ?? [])].map((e) => e.getAttribute('data-testid'));
    expect(ids.indexOf('time-hold-fan')).toBeLessThan(ids.indexOf('act-examine-fan'));
    v.click('hs-fan');
    v.click('hs-crawl');
    expect(v.q('menu-state-passage')?.textContent).toBe('en:obj.passage.out');
    expect(v.root.querySelector('[data-testid^="time-hold-"], [data-testid^="time-slow-"]')).toBeNull();
  });

  it('a power dispatches its action; the effect shows in the menu, as a badge on the picture and in words', () => {
    const v = setup();
    v.at('duct-door', 'use');
    inMenu(v, 'fan', 'time-hold-fan');
    expect(v.run()?.effects).toEqual({ fan: 'hold' });
    // From the list, the menu stays open: the power is a switch, pressed now.
    expect(v.q('menu-state-fan')?.textContent).toBe('en:obj.fan.p0 · ‖ held');
    expect(v.q('time-hold-fan')?.getAttribute('aria-pressed')).toBe('true');
    expect(v.q('time-effect-fan')?.textContent).toBe('‖ held');
    // On the picture: the badge replaces the mark.
    expect(v.q('mark-fan')).toBeNull();
    const chip = v.q('chip-fan');
    expect(chip?.textContent).toBe('‖ held ✕');
    expect(chip?.getAttribute('aria-label')).toBe('Let go of en:hs.duct.fan.name (held)');
    v.click('time-hold-fan');
    expect(v.run()?.effects).toEqual({});
    expect(v.beat()).toBe(0);
    expect(v.q('time-effect-fan')).toBeNull();
    expect(v.q('chip-fan')).toBeNull();
    expect(v.ctx.saveRequests()).toBe(3);
  });

  it('the badge on the picture lets go with one tap', () => {
    const v = setup();
    v.at('duct-door', 'use');
    inMenu(v, 'fan', 'time-hold-fan');
    v.click('chip-fan');
    expect(v.run()?.effects).toEqual({});
    expect(v.q('outcome')?.textContent).toContain('en:hs.duct.fan.name released.');
  });

  it('on the picture: an item still in hand is not in the way of the device; one made for the place comes first', async () => {
    const s = { ...played([{ a: 'use', hs: 'duct-door' }]), items: ['cap'], selected: 'cap' };
    const v = setup({ from: s });
    v.tap('fan');
    expect(v.run()?.effects).toEqual({ fan: 'hold' });
    const fits: Adventure = { ...STATION, items: [{ id: 'cap' }], scenes: STATION.scenes.map((sc) => ({ ...sc, hotspots: sc.hotspots.map((hs) => (hs.id === 'fan' ? { ...hs, items: { cap: [{}] } } : hs)) })) };
    const ctx = createTestContext(module as GameModule<unknown>);
    const made = fixtureGame(undefined, fits);
    await made.preload?.('en');
    const inst = made.create({ ...ctx.context, reducedMotion: true });
    inst.restore(s);
    ctx.context.root.querySelector('[data-testid="spot-fan"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(ctx.context.root.querySelector('[data-testid="popover"]')).not.toBeNull();
    expect((inst.serialize() as AdventureState).time?.room?.effects).toEqual({});
  });

  it('on the picture: a tap on a thing with one power puts it on at once, the next tap lets go', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.tap('fan');
    expect(v.run()?.effects).toEqual({ fan: 'hold' });
    expect(v.q('popover')).toBeNull();
    expect(v.q('chip-fan')).not.toBeNull();
    expect(v.q('outcome')?.textContent).toContain('en:hs.duct.fan.name held.');
    v.tap('fan');
    expect(v.run()?.effects).toEqual({});
    expect(v.q('popover')).toBeNull();
  });

  it('on the picture: a thing with several powers opens them; choosing one closes them; under an effect a tap lets go', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    v.tap('cell');
    const pop = v.q('popover');
    expect([...(pop?.querySelectorAll('[data-testid^="time-"]') ?? [])].map((e) => e.getAttribute('data-testid'))).toEqual(['time-slow-cell', 'time-hasten-cell']);
    expect(pop?.querySelector('.wp-adv__pop-state')?.textContent).toBe('en:obj.cell.empty');
    v.click('time-hasten-cell');
    expect(v.run()?.effects).toEqual({ cell: 'hasten' });
    expect(v.q('popover')).toBeNull();
    v.tap('cell');
    expect(v.run()?.effects).toEqual({});
    expect(v.q('popover')).toBeNull();
  });

  it('on the picture: a marked thing the player has no power over yet opens its place like any other', () => {
    const s = played([{ a: 'use', hs: 'duct-door' }]);
    const v = setup({ from: { ...s, flags: { capacity: 1 } } });
    v.tap('fan');
    expect(v.q('popover')?.querySelector('[data-testid="act-examine-fan"]')).not.toBeNull();
    expect(v.run()?.effects).toEqual({});
  });

  it('a device that manages one thing at a time lets go of it by itself when the power goes on another', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    v.click('desk-hasten-cell');
    expect(v.q('desk-slow-vine')?.getAttribute('aria-disabled')).toBeNull();
    v.click('desk-slow-vine');
    expect(v.run()?.effects).toEqual({ vine: 'slow' });
  });

  it('with every effect in use, a power says whom to let go of, and pressing it explains', async () => {
    const twin = fixtureGame(undefined, TWIN);
    await twin.preload?.('en');
    const c = compile(TWIN);
    const start = step(c, initialState(c, 1), { a: 'use', hs: 'door' }).state;
    const ctx = createTestContext(twin as GameModule<unknown>);
    const inst = twin.create(ctx.context);
    inst.restore(start);
    const q = (id: string) => ctx.context.root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    q('desk-hold-fan-a')?.click();
    q('desk-hold-fan-b')?.click();
    expect(inst.serialize().time?.room?.effects).toEqual({ 'fan-a': 'hold', 'fan-b': 'hold' });
    expect(q('desk-hold-fan-c')?.getAttribute('aria-disabled')).toBe('true');
    expect(q('desk-hold-fan-c')?.querySelector('.wp-adv__why')?.textContent).toMatch(/^let go of .*, .* first$/);
    q('desk-hold-fan-c')?.click();
    expect(q('outcome')?.textContent).toBe(ADVENTURE_UI_MESSAGES.en?.['adv.refuse.capacity']);
    expect(inst.serialize().time?.room?.effects).toEqual({ 'fan-a': 'hold', 'fan-b': 'hold' });
  });
});

describe('waiting and resetting', () => {
  it('time by hand: "One beat on" (also the key N) lives in the closed "More" and lets exactly one beat pass', () => {
    const v = setup();
    v.at('duct-door', 'use');
    const more = v.q('time-more');
    expect(more?.tagName).toBe('DETAILS');
    expect(more?.hasAttribute('open')).toBe(false);
    expect(more?.querySelector('summary')?.textContent).toBe('More: step by step, tempo');
    const next = v.q('time-wait-1');
    expect(more?.contains(next)).toBe(true);
    expect(next?.textContent).toBe('One beat on N');
    expect(next?.getAttribute('aria-keyshortcuts')).toBe('N');
    v.click('time-wait-1');
    expect(v.q('time-beat')?.textContent).toBe('Beat: 1');
    expect(v.q('time-state-fan')?.textContent).toBe('en:obj.fan.p1');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }));
    expect(v.beat()).toBe(2);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'N', bubbles: true }));
    expect(v.beat()).toBe(3);
    expect(mc.timers).toEqual([]);
  });

  it('N and P are found on any keyboard layout: by the Latin letter typed, else by the physical key', () => {
    const v = setup();
    v.at('duct-door', 'use');
    const press = (key: string, code: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true }));
    // Cyrillic: the key beside B types т, but it is N.
    press('т', 'KeyN');
    expect(v.beat()).toBe(1);
    // A Latin layout that has another letter there: what is typed counts.
    press('b', 'KeyN');
    expect(v.beat()).toBe(1);
    press('n', 'KeyB');
    expect(v.beat()).toBe(2);
    // Arabic P: time runs, and stops again.
    press('ح', 'KeyP');
    expect(mc.timers.length).toBeGreaterThan(0);
    press('ح', 'KeyP');
    expect(mc.timers).toEqual([]);
  });

  it('the keys N and P do nothing with a modifier, while typing, outside a time room, or while paused', () => {
    const v = setup();
    const press = (init: KeyboardEventInit, target: EventTarget = document) => target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
    press({ key: 'n' });
    press({ key: 'p' });
    expect(v.state().actions).toBe(0);
    v.at('duct-door', 'use');
    for (const key of ['n', 'p']) {
      press({ key, ctrlKey: true });
      press({ key, metaKey: true });
      press({ key, altKey: true });
      press({ key }, v.q('reveal') as HTMLElement);
      const handled = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      handled.preventDefault();
      document.dispatchEvent(handled);
    }
    press({ key: 'm' });
    expect(v.beat()).toBe(0);
    expect(mc.timers).toEqual([]);
    v.inst.pause();
    press({ key: 'n' });
    press({ key: 'p' });
    expect(v.beat()).toBe(0);
    v.inst.resume();
    v.q('time-reset')?.focus();
    press({ key: 'n' });
    expect(v.beat()).toBe(1);
    // The focus stays where the player had it.
    expect(document.activeElement).toBe(v.q('time-reset'));
    v.inst.dispose();
    press({ key: 'n' });
  });

  it('Reset room restores the entry state of the stage (free)', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait-1');
    inMenu(v, 'fan', 'time-hold-fan');
    v.click('time-reset');
    expect(v.run()).toEqual({ id: 'duct', ticks: 0, busy: 0, objects: { fan: 0, passage: 0 }, effects: {}, history: {} });
    expect(v.q('time-beat')?.textContent).toBe('Beat: 0');
    // A reset is not a change the room made: no "what changed" line.
    expect(v.q('outcome')?.textContent).toBe('');
  });

  it('a failed room says so and puts Reset room first, prominently; reset clears it', () => {
    const v = setup();
    v.at('lab-door', 'use');
    expect(v.q('time-failed')).toBeNull();
    v.at('plate', 'use');
    v.click('time-wait-1');
    v.click('time-wait-1');
    expect(v.q('outcome')?.firstElementChild?.textContent).toBe('en:room.lab.failed.0');
    const failed = v.q('time-failed');
    expect(failed?.textContent).toContain('Nothing is lost.');
    expect(v.q('time-bar')?.contains(failed ?? null)).toBe(true);
    expect(failed?.querySelector('[data-testid="time-reset"]')?.classList.contains('wp-adv__btn--primary')).toBe(true);
    expect(v.root.querySelectorAll('[data-testid="time-reset"]').length).toBe(1);
    v.click('time-reset');
    expect(v.q('time-failed')).toBeNull();
    expect(v.q('time-reset')?.classList.contains('wp-adv__btn--primary')).toBe(false);
  });

  it('a solved room shows its text in the outcome; the bar goes with the room', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait-1');
    v.click('time-wait-1');
    inMenu(v, 'fan', 'time-hold-fan');
    v.at('crawl', 'use');
    v.at('crawl', 'use');
    expect(v.q('outcome')?.textContent).toBe('en:hs.duct.crawl.use.0en:room.duct.solved.0');
    expect(v.state().scene).toBe('hall');
    expect(v.q('time-bar')).toBeNull();
  });

  it('a save from before time rooms shows the room it will start', () => {
    const s = played([{ a: 'use', hs: 'duct-door' }]);
    const old = { ...s, time: { stages: {}, room: null } };
    const v = setup({ from: old });
    expect(v.q('time-state-fan')?.textContent).toBe('en:obj.fan.p0');
    v.click('time-wait-1');
    expect(v.beat()).toBe(1);
  });
});

describe('ways on, in the picture', () => {
  it('every place with use or take that is not a device target gets a button labelled with its verb; open ones are solid with ▸', () => {
    const v = setup();
    v.at('duct-door', 'use');
    expect(v.q('way-fan')).toBeNull();
    const crawl = v.q('way-crawl');
    expect(crawl?.classList.contains('wp-adv__way--closed')).toBe(true);
    expect(crawl?.classList.contains('wp-adv__way--exit')).toBe(false);
    expect(crawl?.textContent).toBe('en:hs.duct.crawl.way.use (not possible at the moment)');
    expect(crawl?.querySelector('[dir="auto"]')?.textContent).toBe('en:hs.duct.crawl.way.use');
    // A way out of the scene: a compact arrow at the picture's nearest edge; without a label, the place's name.
    const back = v.q('way-back');
    expect(back?.classList.contains('wp-adv__way--open')).toBe(true);
    expect(back?.classList.contains('wp-adv__way--exit')).toBe(true);
    expect(back?.classList.contains('wp-adv__way--left')).toBe(true);
    expect(back?.textContent).toBe('← en:hs.duct.back.name');
    expect(back?.querySelector('[aria-hidden="true"]')?.textContent).toBe('←');
    expect(back?.style.getPropertyValue('left')).toBe('0.375rem');
    // Its label is also its accessible name and tooltip (it may shrink to the arrow on a narrow picture).
    expect(back?.getAttribute('aria-label')).toBe('en:hs.duct.back.name');
    expect(back?.getAttribute('title')).toBe('en:hs.duct.back.name');
    expect(back?.classList.contains('wp-adv__way--compact')).toBe(false);
    expect(crawl?.hasAttribute('aria-label')).toBe(false);
    expect(v.root.querySelector('.wp-adv__picture')?.classList.contains('wp-adv__picture--time')).toBe(true);
    expect(v.q('spot-fan')?.getAttribute('class')).toContain('wp-adv__spot--device');
    expect(v.q('spot-crawl')?.getAttribute('class')).not.toContain('wp-adv__spot--device');
    // Pressing a closed way still tries it (and says why nothing happens).
    v.click('way-crawl');
    expect(v.run()?.busy).toBe(TICKS);
    expect(v.q('outcome')?.textContent).toContain('en:hs.duct.crawl.use.2');
  });

  it('a way is open while it works: the gap comes down, and the way through lights up; it closes with the gap', () => {
    const v = setup();
    v.at('duct-door', 'use');
    const open = () => v.q('way-crawl')?.classList.contains('wp-adv__way--open');
    expect(open()).toBe(false);
    v.click('time-play');
    mc.fire(2 * TICKS - 1);
    expect(open()).toBe(false);
    mc.fire();
    expect(open()).toBe(true);
    // It is time that opened it, not the player: no pulse.
    expect(v.q('way-crawl')?.classList.contains('wp-adv__way--fresh')).toBe(false);
    mc.fire(TICKS);
    expect(open()).toBe(false);
  });

  it('a way the room undoes (the turning fan pushes you back) says so in words', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait-1');
    v.click('time-wait-1');
    v.click('way-crawl');
    expect(v.q('time-state-passage')?.textContent).toBe('en:obj.passage.inside');
    v.click('time-wait-1');
    expect(v.q('time-state-passage')?.textContent).toBe('en:obj.passage.out');
    expect(v.q('outcome')?.textContent).toContain('en:hs.duct.crawl.name – en:obj.passage.out');
  });

  it('something you carry is used on a marked thing through its menu', async () => {
    const crane = fixtureGame(undefined, CRANE);
    await crane.preload?.('en');
    const ctx = createTestContext(crane as GameModule<unknown>);
    const inst = crane.create(ctx.context);
    const c = compile(CRANE);
    inst.restore(CRANE_WALKTHROUGH.slice(0, 4).reduce((s, a) => step(c, s, a).state, initialState(c, 1)));
    const q = (id: string) => ctx.context.root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    // The crate is a marked thing: it keeps its own tap (rewind); the cargo is put on it through the inventory.
    expect(q('way-crate')).toBeNull();
    q('item-cargo')?.click();
    q('spot-crate')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(q('popover')?.querySelector('[data-testid="act-useItem-crate"]')).not.toBeNull();
    q('act-useItem-crate')?.click();
    expect(inst.serialize().time?.room?.objects['load']).toBe(8);
  });

  it('a way the last action made possible pulses once (no badge) and a neutral line says so; the next action clears it', () => {
    const v = setup();
    v.at('lab-door', 'use');
    expect(v.q('way-sample')?.classList.contains('wp-adv__way--closed')).toBe(true);
    v.click('way-plate');
    const sample = v.q('way-sample');
    expect(sample?.classList.contains('wp-adv__way--open')).toBe(true);
    expect(sample?.classList.contains('wp-adv__way--fresh')).toBe(true);
    expect(v.q('outcome')?.textContent).toContain('You could try now: en:hs.lab.sample.way.take');
    v.click('time-reset');
    expect(v.root.querySelector('.wp-adv__way--fresh')).toBeNull();
    v.click('way-back');
    expect(v.state().scene).toBe('hall');
    expect(v.root.querySelector('.wp-adv__way')).toBeNull();
    expect(v.root.querySelector('.wp-adv__picture')?.classList.contains('wp-adv__picture--time')).toBe(false);
  });

  it('after each beat one line says what changed, by name and state in words', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait-1');
    expect([...(v.q('outcome')?.querySelectorAll('p') ?? [])].map((p) => p.textContent)).toEqual(['Beat 1: you wait.', 'en:hs.duct.fan.name – en:obj.fan.p1']);
  });

  it('take is offered when use is not (the sample), and the way follows what works now', () => {
    const v = setup();
    v.at('lab-door', 'use');
    const sample = v.q('way-sample');
    expect(sample?.classList.contains('wp-adv__way--closed')).toBe(true);
    v.click('way-plate');
    expect(v.q('way-sample')?.classList.contains('wp-adv__way--open')).toBe(true);
    mc.fire(TICKS);
    v.click('way-sample');
    expect(v.q('time-state-sample')?.textContent).toBe('en:obj.sample.carried');
  });

  it('no ways, badges or tips in a scene without a room; its picture keeps the stylesheet width', () => {
    const v = setup();
    expect(v.root.querySelector('.wp-adv__way, .wp-adv__chip, [data-testid="coach"]')).toBeNull();
    expect((v.root.querySelector('.wp-adv__stage') as HTMLElement).style.getPropertyValue('inline-size')).toBe('');
  });

  it('exits shrink to their arrow on a narrow picture or where their label would cover something', () => {
    const rect = (x: number, y: number, w: number, h: number) => new DOMRect(x, y, w, h);
    const boxes = new Map<string, DOMRect>();
    const real = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      return boxes.get(this.getAttribute('data-testid') ?? this.getAttribute('class') ?? '') ?? rect(0, 0, 0, 0);
    };
    try {
      const v = setup();
      boxes.set('wp-adv__stage', rect(0, 0, 400, 225));
      v.at('duct-door', 'use');
      expect(v.q('way-back')?.classList.contains('wp-adv__way--compact')).toBe(true);
      expect(v.q('way-crawl')?.classList.contains('wp-adv__way--compact')).toBe(false);
      // Wide picture: only an exit that covers a device target shrinks.
      boxes.set('wp-adv__stage', rect(0, 0, 900, 506));
      boxes.set('way-back', rect(10, 200, 120, 44));
      boxes.set('spot-fan', rect(300, 100, 150, 300));
      v.click('time-wait-1');
      expect(v.q('way-back')?.classList.contains('wp-adv__way--compact')).toBe(false);
      boxes.set('spot-fan', rect(100, 150, 150, 300));
      v.click('time-wait-1');
      // It covers the fan; shrunk to its arrow it still would (the faked box does not shrink), so it goes to the
      // row of ways below the picture, with its label again (phone review of T3).
      expect(v.q('way-back')?.closest('[data-testid="ways-row"]')).not.toBeNull();
      expect(v.q('way-back')?.classList.contains('wp-adv__way--compact')).toBe(false);
    } finally {
      Element.prototype.getBoundingClientRect = real;
    }
  });

  /** Fakes layout: boxes by test id or class attribute (as above); everything else has no size. */
  const fakeLayout = (boxes: Map<string, DOMRect>) => {
    const real = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      return boxes.get(this.getAttribute('data-testid') ?? this.getAttribute('class') ?? '') ?? new DOMRect(0, 0, 0, 0);
    };
    return () => void (Element.prototype.getBoundingClientRect = real);
  };

  it('a way is placed on its place clear of marked objects, or goes to the row below the picture (phone review)', () => {
    const boxes = new Map<string, DOMRect>([['wp-adv__stage', new DOMRect(0, 0, 400, 225)], ['way-crawl', new DOMRect(0, 0, 60, 44)]]);
    const restore = fakeLayout(boxes);
    try {
      const v = setup();
      // The fan away from the crawl place (every fixture place is 100–300 scene units: 25–75 px here): placed on it.
      boxes.set('spot-fan', new DOMRect(300, 100, 60, 100));
      v.at('duct-door', 'use');
      const crawl = v.q('way-crawl') as HTMLElement;
      expect(crawl.classList.contains('wp-adv__way--placed')).toBe(true);
      expect(crawl.parentElement?.classList.contains('wp-adv__stage')).toBe(true);
      expect(crawl.style.getPropertyValue('left')).toMatch(/^\d+px$/);
      expect(v.q('ways-row')).toBeNull();
      // The fan over the whole place: no spot fits; the way goes to the row with the same label, its place outlined.
      boxes.set('spot-fan', new DOMRect(0, 0, 120, 120));
      v.click('time-wait-1');
      const row = v.q('ways-row');
      expect(row?.previousElementSibling?.classList.contains('wp-adv__stage')).toBe(true);
      const moved = v.q('way-crawl') as HTMLElement;
      expect(moved.parentElement).toBe(row);
      expect(moved.classList.contains('wp-adv__way--row')).toBe(true);
      expect(moved.style.getPropertyValue('left')).toBe('');
      expect(moved.textContent).toContain('en:hs.duct.crawl.way.use');
      const spot = v.q('spot-crawl');
      expect(spot?.classList.contains('wp-adv__spot--way')).toBe(true);
      moved.dispatchEvent(new FocusEvent('focus'));
      expect(spot?.classList.contains('wp-adv__spot--lit')).toBe(true);
      moved.dispatchEvent(new FocusEvent('blur'));
      expect(spot?.classList.contains('wp-adv__spot--lit')).toBe(false);
      // Still the same action.
      const before = v.state().actions;
      v.click('way-crawl');
      expect(v.state().actions).toBe(before + 1);
    } finally {
      restore();
    }
  });

  it('on a narrow picture a place\'s actions open as a sheet below it, the place outlined; wide pictures keep the popover', () => {
    const boxes = new Map<string, DOMRect>([['wp-adv__stage', new DOMRect(0, 0, 378, 213)]]);
    const restore = fakeLayout(boxes);
    try {
      const v = setup();
      v.at('duct-door', 'use');
      v.tap('crawl');
      const sheet = v.q('popover') as HTMLElement;
      expect(sheet.classList.contains('wp-adv__menu--sheet')).toBe(true);
      expect(sheet.classList.contains('wp-adv__menu--pop')).toBe(false);
      // Outside the picture, right after it, in the same figure: the picture (and the fan's state) stays uncovered.
      expect(sheet.previousElementSibling?.classList.contains('wp-adv__stage')).toBe(true);
      expect(sheet.parentElement?.tagName).toBe('FIGURE');
      expect(v.q('spot-crawl')?.classList.contains('wp-adv__spot--linked')).toBe(true);
      expect(sheet.style.getPropertyValue('--wp-adv-notch')).not.toBe('');
      // The same group and state; Escape closes it like the popover.
      expect(sheet.getAttribute('role')).toBe('group');
      expect(sheet.querySelector('.wp-adv__pop-state')?.textContent).toBe('en:obj.passage.out');
      v.root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(v.q('popover')).toBeNull();
      expect(v.q('spot-crawl')?.classList.contains('wp-adv__spot--linked')).toBe(false);
      // A wide picture: the popover on the picture, next to the place, as before.
      boxes.set('wp-adv__stage', new DOMRect(0, 0, 958, 539));
      v.click('time-wait-1');
      v.q('spot-crawl')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const pop = v.q('popover') as HTMLElement;
      expect(pop.classList.contains('wp-adv__menu--pop')).toBe(true);
      expect(pop.parentElement?.classList.contains('wp-adv__stage')).toBe(true);
      expect(v.q('spot-crawl')?.classList.contains('wp-adv__spot--linked')).toBe(false);
    } finally {
      restore();
    }
  });

  it('in a time room the picture is as narrow as its places without a way allow', () => {
    const v = setup();
    v.at('duct-door', 'use');
    // Every fixture place is 200 × 200: 44 × 1600 / 200 = 352 px (the ways do not count, the fan does).
    expect((v.root.querySelector('.wp-adv__stage') as HTMLElement).style.getPropertyValue('inline-size')).toBe('max(100%, 352px)');
  });
});

describe('first-time tips', () => {
  it('walk through time, device and way once, each done by doing it; then they are gone', () => {
    const v = setup();
    v.at('duct-door', 'use');
    const tip = () => v.q('coach')?.querySelector('p')?.textContent;
    expect(tip()).toBe(`Tip 1 of 3: ${ADVENTURE_UI_MESSAGES.en?.['adv.coach.flow']}`);
    expect(v.q('coach')?.getAttribute('aria-label')).toBe('Tips for time rooms');
    expect(v.q('time-play')?.classList.contains('wp-adv__coach-target')).toBe(true);
    v.click('time-play');
    mc.fire(2 * TICKS);
    v.click('time-play');
    expect(tip()).toBe(`Tip 2 of 3: ${ADVENTURE_UI_MESSAGES.en?.['adv.coach.power']}`);
    expect(v.root.querySelector('.wp-adv__picture')?.classList.contains('wp-adv__picture--coach')).toBe(true);
    v.tap('fan');
    expect(tip()).toBe(`Tip 3 of 3: ${ADVENTURE_UI_MESSAGES.en?.['adv.coach.way']}`);
    expect(v.q('way-crawl')?.classList.contains('wp-adv__coach-target')).toBe(true);
    expect(v.root.querySelector('.wp-adv__picture')?.classList.contains('wp-adv__picture--coach')).toBe(false);
    v.click('way-crawl');
    expect(v.q('coach')).toBeNull();
  });

  it('Got it moves on; No more tips ends them', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('coach-next');
    expect(v.q('coach')?.textContent).toContain('Tip 2 of 3');
    expect(v.q('time-play')?.classList.contains('wp-adv__coach-target')).toBe(false);
    v.click('coach-off');
    expect(v.q('coach')).toBeNull();
    expect(document.activeElement).toBe(v.q('time-play'));
  });

  it('a reloaded room skips what it shows was done; no tips once a time room was solved', () => {
    const held = setup({ from: played([{ a: 'use', hs: 'duct-door' }, { a: 'wait', beats: 1 }, { a: 'power', power: 'hold', obj: 'fan' }]) });
    expect(held.q('coach')?.textContent).toContain('Tip 3 of 3');
    held.inst.dispose();
    const later = setup({ from: played([...STATION_WALKTHROUGH.slice(0, 6), { a: 'use', hs: 'lab-door' }]) });
    expect(later.q('time-bar')).not.toBeNull();
    expect(later.q('coach')).toBeNull();
  });

  it('the tips exist in all 16 locales with their placeholders', () => {
    for (const [locale, m] of Object.entries(ADVENTURE_UI_MESSAGES)) {
      for (const k of ['flow', 'power', 'way', 'next', 'off', 'title']) expect(m?.[`adv.coach.${k}`], `${locale} ${k}`).toBeTruthy();
      expect(m?.['adv.coach.count'], locale).toMatch(/\{n\}.*\{of\}|\{of\}.*\{n\}/);
      expect(m?.['adv.time.letGo'], locale).toContain('{obj}');
      expect(m?.['adv.time.why.capacityOf'], locale).toContain('{names}');
      expect(m?.['adv.time.wayOpen'], locale).toContain('{way}');
      expect(m?.['adv.time.change'], locale).toMatch(/\{obj\}.*\{state\}/);
    }
  });
});

describe('rewinding', () => {
  it('is a switch: the thing runs back while it is on; before it has changed, the switch says why not', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    const rewind = () => v.q('desk-rewind-vine');
    expect(rewind()?.getAttribute('aria-disabled')).toBe('true');
    expect(rewind()?.textContent).toBe('↺ Rewind has not changed yet'.replace('Rewind has', 'Rewindhas'));
    v.click('desk-rewind-vine');
    expect(v.q('outcome')?.textContent).toBe(ADVENTURE_UI_MESSAGES.en?.['adv.refuse.beyond-memory']);
    v.click('time-wait-1');
    v.click('time-wait-1');
    expect(v.q('desk-state-vine')?.textContent).toBe('en:obj.vine.withered');
    expect(rewind()?.getAttribute('aria-disabled')).toBeNull();
    v.click('desk-rewind-vine');
    expect(rewind()?.getAttribute('aria-pressed')).toBe('true');
    expect(v.q('chip-vine')?.textContent).toBe('↺ running backwards ✕');
    expect(v.q('outcome')?.textContent).toContain('en:hs.garden.vine.name runs backwards.');
    v.click('time-play');
    mc.fire(TICKS);
    expect(v.q('desk-state-vine')?.textContent).toBe('en:obj.vine.vine');
    v.click('desk-rewind-vine');
    expect(v.run()?.effects).toEqual({});
    expect(v.run()?.history['vine']).toEqual([1, 2]);
  });

  it('takes no slot: with one effect in use, a rewind goes on as well and lets go of nothing', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    v.click('desk-hasten-cell');
    v.click('time-wait-1');
    v.click('desk-rewind-vine');
    expect(v.run()?.effects).toEqual({ cell: 'hasten', vine: 'rewind' });
  });
});

describe('running time', () => {
  const inLab = (opts: { reducedMotion?: boolean } = {}) => {
    const v = setup(opts);
    v.at('lab-door', 'use');
    return v;
  };

  it('stands still on entry; the big button (key P) lets it run and pauses it, also under reduced motion', () => {
    for (const reducedMotion of [true, false]) {
      const v = inLab({ reducedMotion });
      expect(mc.timers).toEqual([]);
      const play = v.q('time-play');
      expect(play?.textContent).toBe('▶ Let time run P');
      expect(play?.classList.contains('wp-adv__btn--primary')).toBe(true);
      expect(play?.getAttribute('aria-keyshortcuts')).toBe('P');
      expect(v.q('time-flow')?.textContent).toBe('Time stands still.');
      v.click('time-play');
      expect(mc.timers).toHaveLength(1);
      expect(v.q('time-play')?.textContent).toBe('❚❚ Pause P');
      expect(v.q('time-flow')?.textContent).toBe('Time is running.');
      expect(document.activeElement).toBe(v.q('time-play'));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }));
      expect(mc.timers).toEqual([]);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', bubbles: true }));
      expect(mc.timers).toHaveLength(1);
      v.inst.dispose();
      expect(mc.timers).toEqual([]);
    }
  });

  it('runs in ticks, four to a beat, at the room\'s own pace or the usual one; it is saved once per beat', () => {
    const v = inLab();
    v.click('time-play');
    // The lab has a pace of its own (a beat of one second).
    expect(mc.timers.map((x) => x.ms)).toEqual([1000 / TICKS]);
    const saves = v.ctx.saveRequests();
    mc.fire(2 * TICKS);
    expect(v.beat()).toBe(2);
    expect(v.q('time-beat')?.textContent).toBe('Beat: 2');
    expect(v.ctx.saveRequests()).toBe(saves + 2);
    v.at('back', 'use');
    v.at('duct-door', 'use');
    v.click('time-play');
    expect(mc.timers.map((x) => x.ms)).toEqual([BEAT_MS / TICKS]);
  });

  it('calm tempo; switching while running keeps it running at the new tempo', () => {
    const v = inLab();
    expect(v.q('tempo-normal')?.getAttribute('aria-pressed')).toBe('true');
    v.click('time-play');
    v.click('tempo-calm');
    expect(v.q('tempo-calm')?.getAttribute('aria-pressed')).toBe('true');
    expect(v.q('tempo-normal')?.getAttribute('aria-pressed')).toBe('false');
    expect(mc.timers.map((x) => x.ms)).toEqual([(1000 * TEMPO.calm) / TICKS]);
    v.click('time-play');
    v.click('time-play');
    expect(mc.timers.map((x) => x.ms)).toEqual([(1000 * TEMPO.calm) / TICKS]);
  });

  it('starts by itself when the player does something with their hands; powers wait for the player', () => {
    const v = inLab();
    v.tap('shutter');
    expect(v.run()?.effects).toEqual({ shutter: 'slow' });
    expect(mc.timers).toEqual([]);
    v.click('way-plate');
    expect(mc.timers).toHaveLength(1);
    // An exit is no such thing: the room is left.
    v.click('way-back');
    expect(mc.timers).toEqual([]);
  });

  it('a tap while the hands are busy is kept: it comes next, and the way says so', () => {
    const v = inLab();
    v.click('desk-slow-shutter');
    v.click('way-plate');
    mc.fire();
    v.click('way-sample');
    expect(v.run()?.objects['sample']).toBe(0);
    expect(v.q('way-sample')?.textContent).toContain('Next: en:hs.lab.sample.way.take');
    expect(v.q('way-sample')?.classList.contains('wp-adv__way--next')).toBe(true);
    mc.fire(TICKS - 2);
    expect(v.run()?.objects['sample']).toBe(0);
    mc.fire();
    expect(v.q('time-state-sample')?.textContent).toBe('en:obj.sample.carried');
    expect(v.q('way-sample')?.classList.contains('wp-adv__way--next')).toBe(false);
    // Only the last tap is kept; pausing drops it.
    v.click('way-plate');
    v.click('way-gate');
    v.click('time-play');
    v.click('time-play');
    mc.fire(2 * TICKS);
    expect(v.state().time?.stages).toEqual({});
  });

  it('a step by hand does what the hands were about to do, and time stands still again', () => {
    const v = inLab();
    v.click('way-plate');
    v.click('way-sample');
    expect(v.run()?.objects['sample']).toBe(0);
    v.click('time-wait-1');
    expect(v.q('time-state-sample')?.textContent).toBe('en:obj.sample.carried');
    expect(mc.timers).toEqual([]);
  });

  it('a kept tap that has become impossible says so and changes nothing', () => {
    const v = inLab();
    v.click('way-plate');
    v.click('way-plate');
    expect(v.q('way-plate')?.classList.contains('wp-adv__way--next')).toBe(true);
    mc.fire(TICKS);
    expect(v.q('outcome')?.textContent).toBe(ADVENTURE_UI_MESSAGES.en?.['adv.refuse.nothing-happens']);
    expect(v.beat()).toBe(1);
  });

  it('time by hand: after a step, acting does not start the running time, and the next action lets its beat pass', () => {
    const v = inLab();
    v.click('time-play');
    v.click('time-wait-1');
    expect(mc.timers).toEqual([]);
    expect(v.beat()).toBe(1);
    v.click('desk-slow-shutter');
    v.click('way-plate');
    v.click('way-sample');
    expect(mc.timers).toEqual([]);
    expect(v.beat()).toBe(2);
    expect(v.q('time-state-sample')?.textContent).toBe('en:obj.sample.carried');
    // Letting time run ends it.
    v.click('time-play');
    v.click('time-reset');
    v.click('way-plate');
    expect(mc.timers).toHaveLength(1);
  });

  it('a quiet tick redraws no button (a tap under way is not lost) and keeps the last outcome', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-play');
    const [play, hold, said] = [v.q('time-play'), v.q('desk-hold-fan'), v.q('outcome')?.textContent];
    mc.fire(TICKS);
    expect(v.q('time-play')).toBe(play);
    expect(v.q('desk-hold-fan')).toBe(hold);
    expect(v.q('desk-state-fan')?.textContent).toBe('en:obj.fan.p1');
    expect(v.q('time-state-fan')?.textContent).toBe('en:obj.fan.p1');
    expect(v.q('outcome')?.textContent).toBe(said);
  });

  it('waits while a finger is down, while a menu, the journal or the hints are open — and goes on after', () => {
    const v = inLab();
    v.click('time-play');
    const stands = (n = 3) => {
      const before = v.run()?.ticks;
      mc.fire(n);
      return v.run()?.ticks === before;
    };
    expect(stands()).toBe(false);
    v.q('time-play')?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(stands()).toBe(true);
    window.dispatchEvent(new Event('pointerup'));
    expect(stands()).toBe(false);
    v.click('hs-plate');
    expect(stands()).toBe(true);
    v.click('hs-plate');
    expect(stands()).toBe(false);
    v.tap('gate');
    expect(stands()).toBe(true);
    v.root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(stands()).toBe(false);
    v.q('journal')?.setAttribute('open', '');
    expect(stands()).toBe(true);
    v.q('journal')?.removeAttribute('open');
    // The device's own "More" and its words are no menu.
    v.q('time-more')?.setAttribute('open', '');
    v.q('time-panel')?.setAttribute('open', '');
    expect(stands()).toBe(false);
    expect(mc.timers).toHaveLength(1);
  });

  it('a failure and a reset stop it; the room says what happened', () => {
    const v = inLab();
    v.click('way-plate');
    mc.fire(2 * TICKS);
    expect(v.q('outcome')?.textContent).toBe('en:room.lab.failed.0');
    expect(v.q('time-failed')).not.toBeNull();
    expect(v.q('time-play')?.classList.contains('wp-adv__btn--primary')).toBe(false);
    expect(mc.timers).toEqual([]);
    v.click('time-reset');
    expect(v.beat()).toBe(0);
    v.click('time-play');
    v.click('time-reset');
    expect(mc.timers).toEqual([]);
  });

  it('stops when the room is solved or left, when the page is hidden and on pause(); a reload stands still', () => {
    const v = inLab();
    v.click('time-play');
    v.at('back', 'use');
    expect(mc.timers).toEqual([]);
    v.at('lab-door', 'use');
    expect(v.q('time-flow')?.textContent).toBe('Time stands still.');
    v.click('time-play');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      expect(mc.timers).toEqual([]);
      expect(v.q('time-flow')?.textContent).toBe('Time stands still.');
    } finally {
      delete (document as { hidden?: boolean }).hidden;
    }
    v.click('time-play');
    const tick = mc.timers[0]?.tick;
    v.inst.pause();
    expect(mc.timers).toEqual([]);
    tick?.();
    expect(v.beat()).toBe(0);
    v.inst.resume();
    v.click('time-play');
    mc.fire(TICKS);
    const saved = v.state();
    v.inst.dispose();
    expect(mc.timers).toEqual([]);
    const w = setup({ from: saved });
    expect(w.q('time-flow')?.textContent).toBe('Time stands still.');
    expect(mc.timers).toEqual([]);
    expect(w.beat()).toBe(1);
  });

  it('a tick keeps the keyboard focus where the player moved it, also when it redraws the buttons', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-play');
    v.q('tempo-calm')?.focus();
    mc.fire(3 * TICKS);
    expect(document.activeElement).toBe(v.q('tempo-calm'));
  });

  it('a way on tapped in the picture does not move the focus to the list below', () => {
    const v = inLab();
    v.q('way-plate')?.focus();
    v.click('way-plate');
    expect(document.activeElement).toBe(v.q('way-plate'));
  });

  it('the texts exist in all 16 locales, and "pause" is not the word for the hold power', () => {
    for (const [locale, m] of Object.entries(ADVENTURE_UI_MESSAGES)) {
      for (const k of ['play', 'pause', 'running', 'paused', 'step', 'stepHelp', 'tempo', 'tempo.normal', 'tempo.calm', 'more', 'noFrames', 'effect.rewind']) expect(m?.[`adv.time.${k}`], `${locale} ${k}`).toBeTruthy();
      expect(m?.['adv.time.queued'], locale).toContain('{way}');
      expect(m?.['adv.time.pause'], locale).not.toBe(m?.['adv.time.power.hold']);
      if (locale !== 'en') expect(m?.['adv.time.play'], locale).not.toBe(ADVENTURE_UI_MESSAGES.en?.['adv.time.play']);
    }
  });
});

describe('time outcome lines', () => {
  it('a beat by hand, hold, slow, hasten and release each replace the old outcome with a line naming the beat (and object)', () => {
    const first = (v: ReturnType<typeof setup>) => v.q('outcome')?.firstElementChild?.textContent;
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait-1');
    expect(first(v)).toBe('Beat 1: you wait.');
    inMenu(v, 'fan', 'time-hold-fan');
    expect(v.q('outcome')?.textContent).toBe('Beat 1: en:hs.duct.fan.name held.');
    v.click('time-hold-fan');
    expect(v.q('outcome')?.textContent).toBe('Beat 1: en:hs.duct.fan.name released.');
    v.inst.dispose();
    const lab = setup();
    lab.at('lab-door', 'use');
    inMenu(lab, 'shutter', 'time-slow-shutter');
    expect(lab.q('outcome')?.textContent).toBe('Beat 0: en:hs.lab.shutter.name slowed.');
    lab.click('time-wait-1');
    expect(first(lab)).toBe('Beat 1: you wait.');
    lab.inst.dispose();
    const garden = setup({ from: played(GARDEN_ENTRY) });
    inMenu(garden, 'cell', 'time-hasten-cell');
    expect(first(garden)).toBe(`Beat ${garden.beat()}: en:hs.garden.cell.name hastened.`);
  });

  it('running time never writes the line: the last outcome stays', () => {
    const v = setup();
    v.at('lab-door', 'use');
    inMenu(v, 'shutter', 'time-slow-shutter');
    v.click('hs-shutter');
    const said = v.q('outcome')?.textContent;
    v.click('time-play');
    mc.fire(3 * TICKS);
    expect(v.beat()).toBe(3);
    expect(v.q('outcome')?.textContent).toBe(said);
  });

  it('the lines exist in all 16 locales with their placeholders', () => {
    expect(Object.keys(ADVENTURE_UI_MESSAGES)).toHaveLength(16);
    for (const [locale, m] of Object.entries(ADVENTURE_UI_MESSAGES)) {
      expect(m?.['adv.time.did.wait'], locale).toContain('{beat}');
      for (const k of ['hold', 'slow', 'hasten', 'rewind', 'release']) {
        const line = m?.[`adv.time.did.${k}`];
        expect(line, `${locale} ${k}`).toContain('{beat}');
        expect(line, `${locale} ${k}`).toContain('{obj}');
      }
    }
  });
});

describe('time texts', () => {
  it('the panel uses only translated interface texts', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    inMenu(v, 'cell', 'time-hasten-cell');
    v.click('hs-vine');
    v.click('time-wait-1');
    v.click('time-wait-1');
    v.q('spot-vine')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    v.inst.dispose();
    const w = setup();
    w.at('lab-door', 'use');
    w.at('plate', 'use');
    w.click('time-wait-1');
    const d = setup();
    d.at('duct-door', 'use');
    d.click('coach-next');
    d.click('coach-off');
    d.click('time-wait-1');
    expect([...v.ctx.missingKeys, ...w.ctx.missingKeys, ...d.ctx.missingKeys]).toEqual([]);
  });

  it('interface texts never speak of left or right', () => {
    const en = ADVENTURE_UI_MESSAGES.en ?? {};
    const time = Object.entries(en).filter(([k]) => k.startsWith('adv.time.'));
    expect(time.length).toBeGreaterThan(25);
    for (const [k, v] of Object.entries(en).filter(([x]) => x.startsWith('adv.coach.') || x.startsWith('adv.way.'))) expect(v, k).not.toMatch(/\b(left|right)\b/i);
    for (const [k, v] of time) expect(v, k).not.toMatch(/\b(left|right)\b/i);
  });
});
