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

describe('time panel', () => {
  it('appears only in a time room in progress', () => {
    const v = setup();
    expect(v.q('time-panel')).toBeNull();
    v.at('duct-door', 'use');
    expect(v.q('time-panel')).not.toBeNull();
    expect(v.q('time-panel')?.querySelector('h3')?.textContent).toBe('Time device');
    v.at('back', 'use');
    expect(v.q('time-panel')).toBeNull();
  });

  it('shows the beat, the capacity and every object with its state in words; marks are a glyph plus a word', () => {
    const v = setup();
    v.at('duct-door', 'use');
    expect(v.q('time-beat')?.textContent).toBe('Beat: 0');
    expect(v.q('time-capacity')?.textContent).toBe('Effects in use: 0 of 1');
    expect(v.q('time-state-fan')?.textContent).toBe('en:obj.fan.p0');
    expect(v.q('time-obj-fan')?.getAttribute('aria-label')).toBe('en:hs.duct.fan.name');
    const mark = v.q('time-marked-fan');
    expect(mark?.textContent).toBe('◆ marked');
    expect(mark?.querySelector('[aria-hidden="true"]')?.textContent).toBe('◆');
    // An unmarked object: its state, and that the device does not reach it — no buttons.
    expect(v.q('time-state-passage')?.textContent).toBe('en:obj.passage.out');
    expect(v.q('time-marked-passage')).toBeNull();
    expect(v.q('time-obj-passage')?.textContent).toContain('not marked');
    expect(v.q('time-obj-passage')?.querySelector('button')).toBeNull();
    // The picture marks the place too (decoration only).
    expect(v.q('mark-fan')?.textContent).toBe('◆');
    expect(v.q('mark-fan')?.getAttribute('aria-hidden')).toBe('true');
    expect(v.q('mark-passage')).toBeNull();
  });

  it('only granted powers get buttons; one the object does not react to stays focusable, says why and explains when pressed', () => {
    const v = setup();
    v.at('duct-door', 'use');
    expect(v.q('time-hold-fan')?.getAttribute('aria-disabled')).toBeNull();
    expect(v.q('time-hold-fan')?.textContent).toBe('‖ Hold');
    const slow = v.q('time-slow-fan');
    expect(slow?.getAttribute('aria-disabled')).toBe('true');
    expect(slow?.hasAttribute('disabled')).toBe(false);
    expect(slow?.textContent).toBe('◁ Slowdoes not react');
    expect(slow?.querySelector('.wp-adv__why')?.textContent).toBe('does not react');
    expect(v.q('time-hasten-fan')).toBeNull();
    expect(v.q('time-frames-fan')).toBeNull();
    const before = v.state();
    v.click('time-slow-fan');
    expect(v.q('outcome')?.textContent).toBe(ADVENTURE_UI_MESSAGES.en?.['adv.refuse.not-marked']);
    expect(v.state()).toEqual(before);
    expect(v.ctx.saveRequests()).toBe(1);
  });

  it('a power dispatches its action; the effect shows as glyph and word, with a free release; capacity counts it', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-hold-fan');
    expect(v.run()?.effects).toEqual({ fan: 'hold' });
    expect(v.q('time-effect-fan')?.textContent).toBe('‖ held');
    expect(v.q('time-capacity')?.textContent).toBe('Effects in use: 1 of 1');
    expect(v.q('mark-fan')?.textContent).toBe('◆ ‖');
    expect(v.q('time-hold-fan')).toBeNull();
    expect(v.q('time-release-fan')?.textContent).toBe('Release (held)');
    const beat = v.run()?.beat;
    v.click('time-release-fan');
    expect(v.run()?.effects).toEqual({});
    expect(v.run()?.beat).toBe(beat);
    expect(v.q('time-effect-fan')).toBeNull();
    expect(v.ctx.saveRequests()).toBe(3);
  });

  it('capacity: a second lasting effect is refused, explained on the button and in full when pressed', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    v.click('time-hasten-cell');
    expect(v.q('time-capacity')?.textContent).toBe('Effects in use: 1 of 1');
    for (const p of ['hold', 'slow', 'hasten']) {
      expect(v.q(`time-${p}-vine`)?.getAttribute('aria-disabled'), p).toBe('true');
      expect(v.q(`time-${p}-vine`)?.textContent, p).toContain('all effects in use');
    }
    v.click('time-slow-vine');
    expect(v.q('outcome')?.textContent).toBe(ADVENTURE_UI_MESSAGES.en?.['adv.refuse.capacity']);
    expect(v.run()?.effects).toEqual({ cell: 'hasten' });
  });

  it('wait 1 beat and the chooser up to 24 beats', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait-1');
    expect(v.q('time-beat')?.textContent).toBe('Beat: 1');
    expect(v.q('time-state-fan')?.textContent).toBe('en:obj.fan.p1');
    const select = v.q('time-wait-count') as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toEqual(Array.from({ length: 23 }, (_, i) => String(i + 2)));
    expect(select.closest('label')?.textContent).toContain('Beats:');
    select.value = '24';
    select.dispatchEvent(new Event('change'));
    v.click('time-wait');
    expect(v.run()?.beat).toBe(25);
    expect((v.q('time-wait-count') as HTMLSelectElement).value).toBe('24');
  });

  it('Reset room restores the entry state of the stage (free)', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait-1');
    v.click('time-hold-fan');
    v.click('time-reset');
    expect(v.run()).toEqual({ id: 'duct', beat: 0, objects: { fan: 0, passage: 0 }, effects: {}, history: {} });
    expect(v.q('time-beat')?.textContent).toBe('Beat: 0');
  });

  it('a failed room says so in the outcome and puts Reset room first, prominently; reset clears it', () => {
    const v = setup();
    v.at('lab-door', 'use');
    expect(v.q('time-failed')).toBeNull();
    v.at('plate', 'use');
    v.click('time-wait-1');
    expect(v.q('outcome')?.textContent).toBe('en:room.lab.failed.0');
    const failed = v.q('time-failed');
    expect(failed?.textContent).toContain('Nothing is lost.');
    expect(failed?.querySelector('[data-testid="time-reset"]')?.classList.contains('wp-adv__btn--primary')).toBe(true);
    expect(v.root.querySelectorAll('[data-testid="time-reset"]').length).toBe(1);
    v.click('time-reset');
    expect(v.q('time-failed')).toBeNull();
    expect(v.q('time-reset')?.classList.contains('wp-adv__btn--primary')).toBe(false);
  });

  it('a solved room shows its text in the outcome; the panel goes with the room', () => {
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait');
    v.click('time-hold-fan');
    v.at('crawl', 'use');
    v.at('crawl', 'use');
    expect(v.q('outcome')?.textContent).toBe('en:hs.duct.crawl.use.0en:room.duct.solved.0');
    expect(v.state().scene).toBe('hall');
    expect(v.q('time-panel')).toBeNull();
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

describe('rewind frames', () => {
  it('lists remembered changes newest first, each a button that rewinds to it', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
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

  it('an object that is not rewindable says so; one under an effect asks for the release first', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    expect(v.q('time-rewind-cell')?.getAttribute('aria-disabled')).toBe('true');
    expect(v.q('time-rewind-cell')?.textContent).toBe('↺ Rewinddoes not react');
    v.click('time-hasten-vine');
    expect(v.q('time-rewind-vine')?.getAttribute('aria-disabled')).toBe('true');
    expect(v.q('time-rewind-vine')?.textContent).toContain('release its effect first');
  });

  it('keyboard: frames are buttons in reading order; when the pressed frame is gone, focus moves to waiting', () => {
    const v = setup({ from: played(GARDEN_ENTRY) });
    v.click('time-wait-1');
    v.click('time-wait-1');
    expect(document.activeElement).toBe(v.q('time-wait-1'));
    const frame = v.q('time-rewind-vine-2') as HTMLButtonElement;
    expect(frame.tagName).toBe('BUTTON');
    expect(frame.type).toBe('button');
    frame.focus();
    frame.click();
    expect(v.run()?.history['vine']).toEqual([2]);
    expect(v.q('time-rewind-vine-2')).toBeNull();
    expect(document.activeElement).toBe(v.q('time-wait-1'));
    // A power pressed by keyboard hands the focus to the release button that replaces it, and back to the row's first power.
    v.q('time-hasten-cell')?.focus();
    v.click('time-hasten-cell');
    expect(document.activeElement).toBe(v.q('time-release-cell'));
    v.click('time-release-cell');
    expect(document.activeElement).toBe(v.q('time-hold-cell'));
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
    const v = setup();
    v.at('duct-door', 'use');
    v.click('time-wait-1');
    expect(v.q('outcome')?.textContent).toBe('Beat 1: you wait.');
    v.click('time-hold-fan');
    expect(v.q('outcome')?.textContent).toBe('Beat 2: you hold en:hs.duct.fan.name.');
    v.click('time-release-fan');
    expect(v.q('outcome')?.textContent).toBe('Beat 2: you release en:hs.duct.fan.name.');
    v.inst.dispose();
    const lab = setup();
    lab.at('lab-door', 'use');
    lab.click('time-slow-shutter');
    expect(lab.q('outcome')?.textContent).toBe('Beat 1: you slow en:hs.lab.shutter.name.');
    lab.click('clock-step');
    expect(lab.q('outcome')?.textContent).toBe('Beat 2: you wait.');
    lab.inst.dispose();
    const garden = setup({ from: played(GARDEN_ENTRY) });
    garden.click('time-hasten-cell');
    expect(garden.q('outcome')?.textContent).toBe(`Beat ${garden.run()?.beat}: you hasten en:hs.garden.cell.name.`);
  });

  it('a clock tick never writes the line: the last outcome stays', () => {
    const v = setup();
    v.at('lab-door', 'use');
    v.click('time-slow-shutter');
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
    v.click('time-hasten-cell');
    v.click('time-wait-1');
    v.inst.dispose();
    const w = setup();
    w.at('lab-door', 'use');
    w.at('plate', 'use');
    w.click('time-wait-1');
    expect([...v.ctx.missingKeys, ...w.ctx.missingKeys]).toEqual([]);
  });

  it('interface texts never speak of left or right', () => {
    const en = ADVENTURE_UI_MESSAGES.en ?? {};
    const time = Object.entries(en).filter(([k]) => k.startsWith('adv.time.'));
    expect(time.length).toBeGreaterThan(30);
    for (const [k, v] of time) expect(v, k).not.toMatch(/\b(left|right)\b/i);
  });
});
