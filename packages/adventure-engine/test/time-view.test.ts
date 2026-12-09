// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext } from '@wp/testing';
import type { GameModule } from '@wp/game-core';
import { ADVENTURE_UI_MESSAGES, initialState, step, TEMPO_MS, type Action, type AdventureState, type Scheduler } from '../src';
import { fixtureGame } from './game';
import { SC, STATION, STATION_WALKTHROUGH } from './station';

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

/** In the garden: the first 12 walkthrough actions (duct and lab solved, hasten and rewind granted). */
const GARDEN_ENTRY = STATION_WALKTHROUGH.slice(0, 12);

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
  return { ctx, inst, root, q, click, at, state, run };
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
    expect(v.q('time-capacity')?.textContent).toBe('Effects in use: 0 of 1');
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

  it('a capacity is shown only once a lasting power is granted', () => {
    const v = setup({ from: { ...played([{ a: 'use', hs: 'duct-door' }]), flags: { capacity: 1 } } });
    expect(v.q('time-beat')).not.toBeNull();
    expect(v.q('time-capacity')).toBeNull();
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
    expect(v.q('time-frames-fan')).toBeNull();
    // The device part comes first, before the verbs.
    const ids = [...(v.q('hs-fan')?.parentElement?.querySelectorAll('[data-testid]') ?? [])].map((e) => e.getAttribute('data-testid'));
    expect(ids.indexOf('time-hold-fan')).toBeLessThan(ids.indexOf('act-examine-fan'));
    v.click('hs-fan');
    v.click('hs-crawl');
    expect(v.q('menu-state-passage')?.textContent).toBe('en:obj.passage.out');
    expect(v.root.querySelector('[data-testid^="time-hold-"], [data-testid^="time-slow-"]')).toBeNull();
  });

  it('a power dispatches its action; the effect shows in the menu, as a badge on the picture and in words; capacity counts it', () => {
    const v = setup();
    v.at('duct-door', 'use');
    inMenu(v, 'fan', 'time-hold-fan');
    expect(v.run()?.effects).toEqual({ fan: 'hold' });
    // From the list, the menu stays open: the release replaces the power.
    expect(v.q('menu-state-fan')?.textContent).toBe('en:obj.fan.p0 · ‖ held');
    expect(v.q('time-hold-fan')).toBeNull();
    expect(v.q('time-release-fan')?.textContent).toBe('✕ Let go (held)');
    expect(v.q('time-effect-fan')?.textContent).toBe('‖ held');
    expect(v.q('time-capacity')?.textContent).toBe('Effects in use: 1 of 1');
    // On the picture: the badge replaces the mark.
    expect(v.q('mark-fan')).toBeNull();
    const chip = v.q('chip-fan');
    expect(chip?.textContent).toBe('‖ held ✕');
    expect(chip?.getAttribute('aria-label')).toBe('Let go of en:hs.duct.fan.name (held)');
    const beat = v.run()?.beat;
    v.click('time-release-fan');
    expect(v.run()?.effects).toEqual({});
    expect(v.run()?.beat).toBe(beat);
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

  it('on the picture: a tap on the object opens its popover with the powers; a power closes it', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.q('spot-fan')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const pop = v.q('popover');
    expect(pop?.querySelector('[data-testid="time-hold-fan"]')).not.toBeNull();
    expect(pop?.querySelector('.wp-adv__pop-state')?.textContent).toBe('en:obj.fan.p0');
    v.click('time-hold-fan');
    expect(v.run()?.effects).toEqual({ fan: 'hold' });
    expect(v.q('popover')).toBeNull();
    expect(v.q('chip-fan')).not.toBeNull();
  });

  it('capacity full: the powers say whom to let go of, and that release is right there', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    inMenu(v, 'cell', 'time-hasten-cell');
    expect(v.q('time-capacity')?.textContent).toBe('Effects in use: 1 of 1');
    v.click('hs-cell');
    v.click('hs-vine');
    for (const p of ['hold', 'slow', 'hasten']) {
      expect(v.q(`time-${p}-vine`)?.getAttribute('aria-disabled'), p).toBe('true');
      expect(v.q(`time-${p}-vine`)?.querySelector('.wp-adv__why')?.textContent, p).toBe('let go of en:hs.garden.cell.name first');
    }
    expect(v.q('time-letgo-cell')?.textContent).toBe('✕ Let go of en:hs.garden.cell.name (hastened)');
    v.click('time-slow-vine');
    expect(v.q('outcome')?.textContent).toBe(ADVENTURE_UI_MESSAGES.en?.['adv.refuse.capacity']);
    expect(v.run()?.effects).toEqual({ cell: 'hasten' });
    v.click('time-letgo-cell');
    expect(v.run()?.effects).toEqual({});
    expect(v.q('time-letgo-cell')).toBeNull();
    expect(v.q('time-slow-vine')?.getAttribute('aria-disabled')).toBeNull();
  });
});

describe('waiting and resetting', () => {
  it('Next beat (also the key N) lets one beat pass; several beats wait in the closed "More"', () => {
    const v = setup();
    v.at('duct-door', 'use');
    const next = v.q('time-wait-1');
    expect(next?.textContent).toBe('Next beat ▸ N');
    expect(next?.getAttribute('aria-keyshortcuts')).toBe('N');
    expect(next?.classList.contains('wp-adv__btn--primary')).toBe(true);
    v.click('time-wait-1');
    expect(v.q('time-beat')?.textContent).toBe('Beat: 1');
    expect(v.q('time-state-fan')?.textContent).toBe('en:obj.fan.p1');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }));
    expect(v.run()?.beat).toBe(2);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'N', bubbles: true }));
    expect(v.run()?.beat).toBe(3);
    const more = v.q('time-more');
    expect(more?.tagName).toBe('DETAILS');
    expect(more?.hasAttribute('open')).toBe(false);
    expect(more?.querySelector('summary')?.textContent).toBe('More: wait several beats');
    const select = v.q('time-wait-count') as HTMLSelectElement;
    expect(more?.contains(select)).toBe(true);
    expect([...select.options].map((o) => o.value)).toEqual(Array.from({ length: 23 }, (_, i) => String(i + 2)));
    expect(select.closest('label')?.textContent).toContain('Beats:');
    select.value = '24';
    select.dispatchEvent(new Event('change'));
    v.click('time-wait');
    expect(v.run()?.beat).toBe(27);
    expect((v.q('time-wait-count') as HTMLSelectElement).value).toBe('24');
  });

  it('the key N does nothing with a modifier, while choosing in a field, outside a time room, or while paused', () => {
    const v = setup();
    const press = (init: KeyboardEventInit, target: EventTarget = document) => target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
    press({ key: 'n' });
    expect(v.state().actions).toBe(0);
    v.at('duct-door', 'use');
    press({ key: 'n', ctrlKey: true });
    press({ key: 'n', metaKey: true });
    press({ key: 'n', altKey: true });
    press({ key: 'm' });
    press({ key: 'n' }, v.q('time-wait-count') as HTMLElement);
    expect(v.run()?.beat).toBe(0);
    const handled = new KeyboardEvent('keydown', { key: 'n', bubbles: true, cancelable: true });
    handled.preventDefault();
    document.dispatchEvent(handled);
    expect(v.run()?.beat).toBe(0);
    v.inst.pause();
    press({ key: 'n' });
    expect(v.run()?.beat).toBe(0);
    v.inst.resume();
    v.q('time-reset')?.focus();
    press({ key: 'n' });
    expect(v.run()?.beat).toBe(1);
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
    expect(v.run()).toEqual({ id: 'duct', beat: 0, objects: { fan: 0, passage: 0 }, effects: {}, history: {} });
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
    v.click('time-wait');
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
    expect(v.run()?.beat).toBe(1);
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
    expect(v.run()?.beat).toBe(1);
    expect(v.q('outcome')?.textContent).toContain('en:hs.duct.crawl.use.2');
  });

  it('a way the room undoes (pushed back to where you were) still says so in words, every time', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait-1');
    v.click('time-wait-1');
    const lines = (): string[] => [...(v.q('outcome')?.querySelectorAll('p') ?? [])].map((p) => p.textContent ?? '');
    for (let i = 0; i < 2; i++) {
      expect(v.run()?.objects['fan']).toBe(2 * 2);
      const before = v.run()?.objects['passage'];
      v.click('way-crawl');
      // Crawled in, and the turning fan put the passage back as it was: no change, yet its state is reported.
      expect(v.run()?.objects['passage']).toBe(before);
      expect(lines()[0]).toBe('en:hs.duct.crawl.use.1');
      expect(lines().some((l) => l.includes('en:obj.passage.out'))).toBe(true);
      // Round the fan's cycle to its gap again.
      for (let k = 0; k < 3; k++) v.click('time-wait-1');
    }
  });

  it('a way the last action made possible pulses once (no badge) and a neutral line says so; the next action clears it', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait');
    expect(v.q('way-crawl')?.classList.contains('wp-adv__way--closed')).toBe(true);
    inMenu(v, 'fan', 'time-hold-fan');
    const crawl = v.q('way-crawl');
    expect(crawl?.classList.contains('wp-adv__way--open')).toBe(true);
    expect(crawl?.classList.contains('wp-adv__way--fresh')).toBe(true);
    expect(crawl?.textContent).toBe('en:hs.duct.crawl.way.use ▸');
    expect([...(v.q('outcome')?.querySelectorAll('p') ?? [])].map((p) => p.textContent)).toEqual(['Beat 3: en:hs.duct.fan.name held.', 'You could try now: en:hs.duct.crawl.way.use']);
    v.click('way-crawl');
    expect(v.q('way-crawl')?.classList.contains('wp-adv__way--fresh')).toBe(false);
    expect(v.q('time-state-passage')?.textContent).toBe('en:obj.passage.inside');
    v.click('way-crawl');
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
      v.q('spot-fan')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const sheet = v.q('popover') as HTMLElement;
      expect(sheet.classList.contains('wp-adv__menu--sheet')).toBe(true);
      expect(sheet.classList.contains('wp-adv__menu--pop')).toBe(false);
      // Outside the picture, right after it, in the same figure: the picture (and the fan's state) stays uncovered.
      expect(sheet.previousElementSibling?.classList.contains('wp-adv__stage')).toBe(true);
      expect(sheet.parentElement?.tagName).toBe('FIGURE');
      expect(v.q('spot-fan')?.classList.contains('wp-adv__spot--linked')).toBe(true);
      expect(sheet.style.getPropertyValue('--wp-adv-notch')).not.toBe('');
      // The same group, state and powers; Escape closes it like the popover.
      expect(sheet.getAttribute('role')).toBe('group');
      expect(sheet.querySelector('.wp-adv__pop-state')?.textContent).toBe('en:obj.fan.p0');
      expect(sheet.querySelector('[data-testid="time-hold-fan"]')).not.toBeNull();
      v.root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(v.q('popover')).toBeNull();
      expect(v.q('spot-fan')?.classList.contains('wp-adv__spot--linked')).toBe(false);
      // A power chosen there closes it, as on the picture.
      v.q('spot-fan')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      v.click('time-hold-fan');
      expect(v.run()?.effects).toEqual({ fan: 'hold' });
      expect(v.q('popover')).toBeNull();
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
  it('walk through device, beat and way once, each done by doing it; then they are gone', () => {
    const v = setup();
    v.at('duct-door', 'use');
    const tip = () => v.q('coach')?.querySelector('p')?.textContent;
    expect(tip()).toBe(`Tip 1 of 3: ${ADVENTURE_UI_MESSAGES.en?.['adv.coach.power']}`);
    expect(v.q('coach')?.getAttribute('aria-label')).toBe('Tips for time rooms');
    expect(v.root.querySelector('.wp-adv__picture')?.classList.contains('wp-adv__picture--coach')).toBe(true);
    v.click('time-wait-1');
    v.click('time-wait-1');
    // Waiting first did the second tip; the first is still open.
    expect(tip()).toContain('Tip 1 of 3');
    inMenu(v, 'fan', 'time-hold-fan');
    expect(tip()).toBe(`Tip 3 of 3: ${ADVENTURE_UI_MESSAGES.en?.['adv.coach.way']}`);
    expect(v.q('way-crawl')?.classList.contains('wp-adv__coach-target')).toBe(true);
    expect(v.root.querySelector('.wp-adv__picture')?.classList.contains('wp-adv__picture--coach')).toBe(false);
    v.click('way-crawl');
    expect(v.q('coach')).toBeNull();
  });

  it('Got it moves on (Next beat is pointed at); No more tips ends them', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('coach-next');
    expect(v.q('coach')?.textContent).toContain('Tip 2 of 3');
    expect(v.q('time-wait-1')?.classList.contains('wp-adv__coach-target')).toBe(true);
    v.click('coach-off');
    expect(v.q('coach')).toBeNull();
    expect(document.activeElement).toBe(v.q('time-wait-1'));
    expect(v.q('time-wait-1')?.classList.contains('wp-adv__coach-target')).toBe(false);
  });

  it('a reloaded room skips what it shows was done; no tips once a time room was solved', () => {
    const held = setup({ from: played([{ a: 'use', hs: 'duct-door' }, { a: 'wait', beats: 1 }, { a: 'power', power: 'hold', obj: 'fan' }]) });
    expect(held.q('coach')?.textContent).toContain('Tip 3 of 3');
    held.inst.dispose();
    const later = setup({ from: played([...STATION_WALKTHROUGH.slice(0, 5), { a: 'use', hs: 'lab-door' }]) });
    expect(later.q('time-bar')).not.toBeNull();
    expect(later.q('coach')).toBeNull();
  });

  it('the tips exist in all 16 locales with their placeholders', () => {
    for (const [locale, m] of Object.entries(ADVENTURE_UI_MESSAGES)) {
      for (const k of ['power', 'beat', 'way', 'next', 'off', 'title']) expect(m?.[`adv.coach.${k}`], `${locale} ${k}`).toBeTruthy();
      expect(m?.['adv.coach.count'], locale).toMatch(/\{n\}.*\{of\}|\{of\}.*\{n\}/);
      expect(m?.['adv.time.letGo'], locale).toContain('{obj}');
      expect(m?.['adv.time.why.capacityOf'], locale).toContain('{names}');
      expect(m?.['adv.time.wayOpen'], locale).toContain('{way}');
      expect(m?.['adv.time.change'], locale).toMatch(/\{obj\}.*\{state\}/);
    }
  });
});

describe('rewind frames', () => {
  it('in the list: remembered changes newest first, each a button that rewinds to it', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    v.click('hs-vine');
    expect(v.q('time-frames-vine')?.textContent).toBe('↺ Rewind: nothing remembered yet – it has not changed in this room.');
    v.click('time-wait-1');
    v.click('time-wait-1');
    const frames = [...(v.q('time-frames-vine')?.querySelectorAll('button') ?? [])];
    expect(frames.map((b) => b.getAttribute('data-testid'))).toEqual(['time-rewind-vine-1', 'time-rewind-vine-2']);
    expect(frames.map((b) => b.textContent)).toEqual(['↺ Back 1: en:obj.vine.vine', '↺ Back 2: en:obj.vine.sprout']);
    expect(v.q('time-frames-vine')?.getAttribute('role')).toBe('group');
    expect(v.q('time-frames-vine')?.getAttribute('aria-label')).toBe('Rewind en:hs.garden.vine.name: what the device remembers, newest first');
    v.click('time-rewind-vine-1');
    expect(v.q('time-state-vine')?.textContent).toBe('en:obj.vine.vine');
    expect(v.run()?.history['vine']).toEqual([2, 4]);
  });

  it('on the picture: a second step, like the clues, with a way back', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    v.click('time-wait-1');
    v.click('time-wait-1');
    const tap = (id: string) => v.q(id)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    tap('spot-vine');
    expect(v.q('popover')?.querySelector('[data-testid="time-rewind-vine-1"]')).toBeNull();
    expect(v.q('time-rewind-open-vine')?.textContent).toBe('↺ Rewind …');
    v.click('time-rewind-open-vine');
    expect(v.q('popover')?.querySelector('[data-testid="time-rewind-vine-2"]')).not.toBeNull();
    expect(v.q('time-hold-vine')).toBeNull();
    v.click('back-vine');
    expect(v.q('time-hold-vine')).not.toBeNull();
    v.click('time-rewind-open-vine');
    v.click('time-rewind-vine-2');
    expect(v.run()?.history['vine']).toEqual([2]);
    expect(v.q('popover')).toBeNull();
    // Nothing remembered yet: the popover says so in place of the second step.
    const w = setup({ from: played(GARDEN_ENTRY) });
    w.q('spot-vine')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(w.q('time-rewind-open-vine')).toBeNull();
    expect(w.q('time-frames-vine')?.textContent).toContain('nothing remembered yet');
  });

  it('an object that is not rewindable has no rewind; one under an effect offers only its release', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    v.click('hs-cell');
    expect(v.q('time-frames-cell')).toBeNull();
    v.click('hs-cell');
    inMenu(v, 'vine', 'time-hasten-vine');
    expect(v.q('time-frames-vine')).toBeNull();
    expect(v.q('time-release-vine')).not.toBeNull();
  });

  it('keyboard: frames are buttons in reading order; when the pressed frame is gone, focus moves to Next beat', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    v.click('time-wait-1');
    v.click('time-wait-1');
    expect(document.activeElement).toBe(v.q('time-wait-1'));
    v.click('hs-vine');
    const frame = v.q('time-rewind-vine-2') as HTMLButtonElement;
    expect(frame.tagName).toBe('BUTTON');
    expect(frame.type).toBe('button');
    frame.focus();
    frame.click();
    expect(v.run()?.history['vine']).toEqual([2]);
    expect(v.q('time-rewind-vine-2')).toBeNull();
    expect(document.activeElement).toBe(v.q('time-wait-1'));
    // A power pressed by keyboard hands the focus to the release button that replaces it, and back to the first power.
    v.click('hs-cell');
    v.q('time-hasten-cell')?.focus();
    v.click('time-hasten-cell');
    expect(document.activeElement).toBe(v.q('time-release-cell'));
    v.click('time-release-cell');
    expect(document.activeElement).toBe(v.q('time-slow-cell'));
  });
});

describe('real-time clock', () => {
  const inLab = (opts: { reducedMotion?: boolean } = {}) => {
    const v = setup(opts);
    v.at('lab-door', 'use');
    return v;
  };

  it('only real-time rooms have a clock; it is paused on entry', () => {
    const v = setup();
    v.at('duct-door', 'use');
    expect(v.q('clock')).toBeNull();
    v.at('back', 'use');
    v.at('lab-door', 'use');
    expect(v.q('clock-status')?.textContent).toBe('The clock is paused: time passes only when you act.');
    expect(v.q('clock-start')).not.toBeNull();
    expect(mc.timers).toEqual([]);
  });

  it('Start runs it at 2 beats per second, each tick one wait(1) saved like any action; Pause stops it', () => {
    const v = inLab();
    const saves = v.ctx.saveRequests();
    v.click('clock-start');
    expect(mc.timers.map((x) => x.ms)).toEqual([TEMPO_MS.normal]);
    expect(TEMPO_MS.normal).toBe(500);
    expect(v.q('clock-status')?.textContent).toBe('The clock is running: time passes on its own.');
    expect(document.activeElement).toBe(v.q('clock-pause'));
    mc.fire(3);
    expect(v.run()?.beat).toBe(3);
    expect(v.ctx.saveRequests()).toBe(saves + 3);
    v.click('clock-pause');
    expect(mc.timers).toEqual([]);
    expect(document.activeElement).toBe(v.q('clock-start'));
    expect(v.run()?.beat).toBe(3);
  });

  it('the clock lives in the closed "More"; while it runs, the bar offers Pause (focus then goes to Next beat)', () => {
    const v = inLab();
    expect(v.q('time-more')?.querySelector('summary')?.textContent).toBe('More: wait several beats, real-time clock');
    expect(v.q('time-more')?.contains(v.q('clock'))).toBe(true);
    expect(v.q('clock-bar-pause')).toBeNull();
    v.click('clock-start');
    expect(v.q('time-bar')?.contains(v.q('clock-bar-pause'))).toBe(true);
    // An open "More" is not a menu: the clock keeps running.
    v.q('time-more')?.setAttribute('open', '');
    mc.fire();
    expect(v.run()?.beat).toBe(1);
    expect(v.q('time-more')?.hasAttribute('open')).toBe(true);
    v.click('clock-bar-pause');
    expect(mc.timers).toEqual([]);
    expect(v.q('clock-bar-pause')).toBeNull();
    expect(document.activeElement).toBe(v.q('time-wait-1'));
  });

  it('half tempo; switching while running keeps it running at the new tempo', () => {
    const v = inLab();
    expect(v.q('clock-tempo-normal')?.getAttribute('aria-pressed')).toBe('true');
    v.click('clock-start');
    v.click('clock-tempo-half');
    expect(v.q('clock-tempo-half')?.getAttribute('aria-pressed')).toBe('true');
    expect(v.q('clock-tempo-normal')?.getAttribute('aria-pressed')).toBe('false');
    expect(mc.timers.map((x) => x.ms)).toEqual([1000]);
    v.click('clock-pause');
    v.click('clock-start');
    expect(mc.timers.map((x) => x.ms)).toEqual([1000]);
  });

  it('Step lets exactly one beat pass and pauses a running clock', () => {
    const v = inLab();
    v.click('clock-step');
    expect(v.run()?.beat).toBe(1);
    v.click('clock-start');
    v.click('clock-step');
    expect(v.run()?.beat).toBe(2);
    expect(mc.timers).toEqual([]);
  });

  it('a clock beat with nothing to say keeps the last outcome; failure and reset stop the clock', () => {
    const v = inLab();
    const said = v.q('outcome')?.textContent;
    v.click('clock-start');
    mc.fire();
    expect(v.run()?.beat).toBe(1);
    expect(v.q('outcome')?.textContent).toBe(said);
    v.click('clock-pause');
    v.at('plate', 'use');
    v.click('clock-start');
    mc.fire();
    expect(v.q('outcome')?.textContent).toBe('en:room.lab.failed.0');
    expect(mc.timers).toEqual([]);
    v.click('time-reset');
    v.click('clock-start');
    v.click('time-reset');
    expect(mc.timers).toEqual([]);
    expect(v.run()?.beat).toBe(0);
  });

  it('a room entered again starts paused', () => {
    const v = inLab();
    v.click('clock-start');
    mc.fire();
    v.at('back', 'use');
    expect(v.q('clock')).toBeNull();
    v.at('lab-door', 'use');
    expect(v.q('clock-status')?.textContent).toContain('paused');
    expect(v.run()?.beat).toBe(0);
    expect(mc.timers).toEqual([]);
  });

  it('pauses when a menu or the journal opens, or a dialogue — and says so', () => {
    const v = inLab();
    v.click('clock-start');
    v.click('hs-plate');
    expect(mc.timers).toEqual([]);
    v.click('hs-plate');
    v.click('clock-start');
    v.q('spot-gate')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(mc.timers).toEqual([]);
    v.root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    v.click('clock-start');
    v.q('journal')?.setAttribute('open', '');
    mc.fire();
    expect(mc.timers).toEqual([]);
    expect(v.run()?.beat).toBe(0);
    expect(v.q('clock-status')?.textContent).toContain('paused');
  });

  it('pauses when the page is hidden and on pause(); a reload starts paused', () => {
    const v = inLab();
    v.click('clock-start');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      expect(mc.timers).toEqual([]);
      expect(v.q('clock-status')?.textContent).toContain('paused');
    } finally {
      delete (document as { hidden?: boolean }).hidden;
    }
    v.click('clock-start');
    v.inst.pause();
    expect(mc.timers).toEqual([]);
    v.inst.resume();
    v.click('clock-start');
    mc.fire();
    const saved = v.state();
    v.inst.dispose();
    expect(mc.timers).toEqual([]);
    const w = setup({ from: saved });
    expect(w.q('clock-status')?.textContent).toContain('paused');
    expect(mc.timers).toEqual([]);
    expect(w.run()?.beat).toBe(1);
  });

  it('a tick that finds the page hidden or the game paused does nothing but stop', () => {
    const v = inLab();
    v.click('clock-start');
    const tick = mc.timers[0]?.tick;
    v.inst.pause();
    tick?.();
    expect(v.run()?.beat).toBe(0);
  });

  it('a clock tick keeps the keyboard focus where the player moved it', () => {
    const v = inLab();
    v.click('clock-start');
    v.q('time-wait-1')?.focus();
    mc.fire();
    expect(document.activeElement).toBe(v.q('time-wait-1'));
    v.q('clock-tempo-half')?.focus();
    mc.fire();
    expect(document.activeElement).toBe(v.q('clock-tempo-half'));
  });

  it('under reduced motion Step comes first and is the main control; otherwise Start is', () => {
    const order = (v: ReturnType<typeof setup>) => [...(v.q('clock')?.querySelectorAll('button') ?? [])].slice(0, 2).map((b) => b.getAttribute('data-testid'));
    const reduced = inLab({ reducedMotion: true });
    expect(order(reduced)).toEqual(['clock-step', 'clock-start']);
    expect(reduced.q('clock-step')?.classList.contains('wp-adv__btn--primary')).toBe(true);
    expect(reduced.q('clock-start')?.classList.contains('wp-adv__btn--primary')).toBe(false);
    reduced.inst.dispose();
    const moving = inLab({ reducedMotion: false });
    expect(order(moving)).toEqual(['clock-start', 'clock-step']);
    expect(moving.q('clock-start')?.classList.contains('wp-adv__btn--primary')).toBe(true);
    expect(moving.q('clock-step')?.classList.contains('wp-adv__btn--primary')).toBe(false);
  });
});

describe('time outcome lines', () => {
  it('wait, hold, slow, hasten and release each replace the old outcome with a line naming the beat (and object)', () => {
    const first = (v: ReturnType<typeof setup>) => v.q('outcome')?.firstElementChild?.textContent;
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait-1');
    expect(first(v)).toBe('Beat 1: you wait.');
    inMenu(v, 'fan', 'time-hold-fan');
    expect(v.q('outcome')?.textContent).toBe('Beat 2: en:hs.duct.fan.name held.');
    v.click('time-release-fan');
    expect(v.q('outcome')?.textContent).toBe('Beat 2: en:hs.duct.fan.name released.');
    v.inst.dispose();
    const lab = setup();
    lab.at('lab-door', 'use');
    inMenu(lab, 'shutter', 'time-slow-shutter');
    expect(lab.q('outcome')?.textContent).toBe('Beat 1: en:hs.lab.shutter.name slowed.');
    lab.click('clock-step');
    expect(first(lab)).toBe('Beat 2: you wait.');
    lab.inst.dispose();
    const garden = setup({ from: played(GARDEN_ENTRY) });
    inMenu(garden, 'cell', 'time-hasten-cell');
    expect(first(garden)).toBe(`Beat ${garden.run()?.beat}: en:hs.garden.cell.name hastened.`);
  });

  it('a clock tick never writes the line: the last outcome stays', () => {
    const v = setup();
    v.at('lab-door', 'use');
    inMenu(v, 'shutter', 'time-slow-shutter');
    v.click('hs-shutter');
    const said = v.q('outcome')?.textContent;
    v.click('clock-start');
    mc.fire(3);
    expect(v.run()?.beat).toBe(4);
    expect(v.q('outcome')?.textContent).toBe(said);
  });

  it('the lines exist in all 16 locales with their placeholders', () => {
    expect(Object.keys(ADVENTURE_UI_MESSAGES)).toHaveLength(16);
    for (const [locale, m] of Object.entries(ADVENTURE_UI_MESSAGES)) {
      expect(m?.['adv.time.did.wait'], locale).toContain('{beat}');
      for (const k of ['hold', 'slow', 'hasten', 'release']) {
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
    expect(time.length).toBeGreaterThan(30);
    for (const [k, v] of Object.entries(en).filter(([x]) => x.startsWith('adv.coach.') || x.startsWith('adv.way.'))) expect(v, k).not.toMatch(/\b(left|right)\b/i);
    for (const [k, v] of time) expect(v, k).not.toMatch(/\b(left|right)\b/i);
  });
});
