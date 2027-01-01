// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { createTestContext } from '@wp/testing';
import type { GameInstance } from '@wp/game-core';
import { BOOSTERS, padPositions } from '../src/boosters';
import { ENVIRONMENTS } from '../src/environments';
import game from '../src/index';
import { messages } from '../src/messages';
import { newRace, trackById, type RaceState } from '../src/rules';
import type { RaceRenderer } from '../src/render3d';
import { autoStartsLight, BANNER_SECONDS, createRcRacer, formatTicks, groundText, ROLL_SECONDS, SAVE_EVERY } from '../src/view';

/** A renderer stand-in that records calls (WebGL does not exist in jsdom). */
function fakeRenderer() {
  const calls = { renders: 0, cameras: [] as string[], qualities: 0, levels: [] as number[], disposed: 0 };
  const factory = () => {
    const r: RaceRenderer = {
      canvas: document.createElement('canvas'),
      render: () => void calls.renders++,
      resize: () => undefined,
      setQuality: (q) => {
        calls.qualities++;
        calls.levels.push(q.resolution);
      },
      setCamera: (m) => void calls.cameras.push(m),
      dispose: () => void calls.disposed++
    };
    return r;
  };
  return { calls, factory };
}

/** A manual frame scheduler: `frames(n)` runs n frames of 1/60 s. */
function manualFrames() {
  let queue: ((now: number) => void)[] = [];
  let now = 1000;
  return {
    schedule: (fn: (now: number) => void) => {
      queue.push(fn);
      return queue.length;
    },
    cancel: () => {
      queue = [];
    },
    frames(n: number) {
      for (let i = 0; i < n; i++) {
        const q = queue;
        queue = [];
        now += 1000 / 60;
        for (const fn of q) fn(now);
      }
    },
    pending: () => queue.length
  };
}

const mounted: GameInstance<RaceState>[] = [];
afterEach(() => {
  for (const m of mounted.splice(0)) m.dispose();
});

function mount() {
  const ctx = createTestContext(game as never);
  const r = fakeRenderer();
  const f = manualFrames();
  const instance = createRcRacer(ctx.context, { createRenderer: r.factory, schedule: f.schedule, cancel: f.cancel });
  mounted.push(instance);
  const root = ctx.context.root;
  const q = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>(`[data-testid="${id}"]`);
  const key = (type: 'keydown' | 'keyup', k: string) => q('stage')!.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));
  return { ctx, r, f, instance, root, q, key };
}

describe('formatTicks', () => {
  it('formats ticks as m:ss.cc', () => {
    expect(formatTicks(0)).toBe('0:00.00');
    expect(formatTicks(60)).toBe('0:01.00');
    expect(formatTicks(90)).toBe('0:01.50');
    expect(formatTicks(60 * 75 + 3)).toBe('1:15.05');
    expect(formatTicks(-5)).toBe('0:00.00');
  });
});

describe('letter keys', () => {
  it('leave browser shortcuts alone', () => {
    const { instance, q } = mount();
    instance.newGame({ seed: 1, begin: true, settings: {} });
    const before = q('camera')!.textContent;
    const press = (init: KeyboardEventInit) => {
      const e = new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', bubbles: true, cancelable: true, ...init });
      q('stage')!.dispatchEvent(e);
      return e.defaultPrevented;
    };
    for (const mod of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) expect(press(mod)).toBe(false);
    expect(q('camera')!.textContent).toBe(before);
    expect(press({})).toBe(true);
    expect(q('camera')!.textContent).not.toBe(before);
  });
});

describe('graphics preset', () => {
  it('automatic starts light on touch devices and high with a fine pointer', () => {
    expect(autoStartsLight(true)).toBe(true);
    expect(autoStartsLight(false)).toBe(false);
  });
});

describe('automatic graphics', () => {
  const run = (frame: number, coarse: boolean) => {
    const media = globalThis.matchMedia;
    globalThis.matchMedia = ((q: string) => ({ matches: coarse && q.includes('coarse') })) as never;
    try {
      const ctx = createTestContext(game as never);
      const r = fakeRenderer();
      let queue: ((now: number) => void)[] = [];
      const instance = createRcRacer(ctx.context, { createRenderer: r.factory, schedule: (fn) => queue.push(fn), cancel: () => void (queue = []) });
      mounted.push(instance);
      instance.newGame({ seed: 1, begin: true, settings: {} });
      // Touch devices wait for a tap in the picture.
      ctx.context.root.querySelector<HTMLElement>('[data-testid="start"]')?.click();
      for (let i = 0, now = 1000; i < 12 / frame; i++) {
        const q = queue;
        queue = [];
        now += frame * 1000;
        for (const fn of q) fn(now);
      }
      return r.calls.levels;
    } finally {
      globalThis.matchMedia = media;
    }
  };
  it('steps down while frames stay slow and leaves a fast device alone', () => {
    expect(run(1 / 60, false)).toEqual([]);
    expect(run(1 / 25, false)).toEqual([0.75, 0.5]);
    // Touch devices start light: one step is left.
    expect(run(1 / 25, true)).toEqual([0.5]);
    expect(run(1 / 60, true)).toEqual([]);
  });
});

describe('view', () => {
  it('opens with the menu, counts down from Start and drives with the arrow keys', () => {
    const { instance, q, f, key, ctx } = mount();
    instance.newGame({ seed: 1 });
    expect([q<HTMLElement>('menu')!.hidden, q<HTMLElement>('stage')!.hidden]).toEqual([false, true]);
    q('start')!.click();
    expect([q<HTMLElement>('menu')!.hidden, q<HTMLElement>('stage')!.hidden]).toEqual([true, false]);
    expect(q('hud-lap')!.textContent).toBe('Lap 1/5');
    expect(instance.serialize().phase).toBe('countdown');
    expect(q('countdown')!.textContent).toBe('3');
    const savesBefore = ctx.saveRequests();
    expect(savesBefore).toBeGreaterThan(0);
    f.frames(3 * 60 + 2);
    expect(instance.serialize().phase).toBe('running');
    expect(q<HTMLElement>('overlay')!.hidden).toBe(true);
    key('keydown', 'ArrowUp');
    f.frames(60);
    key('keyup', 'ArrowUp');
    const s = instance.serialize();
    expect(Math.hypot(s.cars[0]!.vx, s.cars[0]!.vy)).toBeGreaterThan(2);
    expect(s.tick).toBeGreaterThan(55);
    expect(q('hud-time')!.textContent).toMatch(/^Time 0:0\d\.\d\d$/);
  });

  it('saves at gates and at least every two seconds of driving', () => {
    const { instance, f, key, ctx } = mount();
    instance.newGame({ seed: 1, begin: true, settings: {} });
    f.frames(3 * 60 + 2);
    const before = ctx.saveRequests();
    key('keydown', 'ArrowUp');
    f.frames(SAVE_EVERY + 2);
    expect(ctx.saveRequests()).toBeGreaterThan(before);
  });

  it('pauses with P (state unchanged, loop stopped), continues with the button', () => {
    const { instance, f, key, q } = mount();
    instance.newGame({ seed: 2, begin: true, settings: {} });
    f.frames(3 * 60 + 10);
    key('keydown', 'p');
    const paused = instance.serialize();
    expect(q('continue-race')).not.toBeNull();
    f.frames(30);
    expect(instance.serialize()).toEqual(paused);
    expect(f.pending()).toBe(0);
    q('continue-race')!.click();
    f.frames(10);
    expect(instance.serialize().tick).toBeGreaterThan(paused.tick);
  });

  it('host pause stops the race and resume does not restart it by itself', () => {
    const { instance, f, q } = mount();
    instance.newGame({ seed: 2, begin: true, settings: {} });
    f.frames(200);
    instance.pause();
    const s = instance.serialize();
    instance.resume();
    f.frames(30);
    expect(instance.serialize()).toEqual(s);
    expect(q('continue-race')).not.toBeNull();
  });

  it('restores a running race paused, with an explanation, and does not change the state', () => {
    const { instance, f, q, root } = mount();
    instance.newGame({ seed: 3, begin: true, settings: {} });
    f.frames(300);
    const saved = instance.serialize();
    const second = mount();
    second.instance.restore(saved);
    second.f.frames(30);
    expect(second.instance.serialize()).toEqual(saved);
    expect(second.q('continue-race')).not.toBeNull();
    expect(second.root.textContent).toContain('Your race was saved here');
    expect(root).not.toBe(second.root);
    expect(q('stage')).not.toBeNull();
  });

  it('finishes once: results, lap list, finished() with the total time, and no report again on restore', () => {
    const { instance, f, q, ctx } = mount();
    const track = trackById(newRace({ seed: 1 }).track);
    const base = newRace({ seed: 4, laps: 3, mode: 'time' });
    const nearFinish: RaceState = {
      ...base,
      phase: 'running',
      tick: 1500,
      cars: [{ ...base.cars[0]!, lap: 3, nextGate: 0, lapEnds: [600, 1200], x: track.start.x, y: track.start.y, vx: track.start.dx * 5, vy: track.start.dy * 5 }]
    };
    instance.restore(nearFinish);
    q('continue-race')!.click();
    f.frames(30);
    const s = instance.serialize();
    expect(s.phase).toBe('finished');
    expect(s.cars[0]!.lapEnds).toHaveLength(3);
    expect(ctx.results).toEqual([{ outcome: 'completed', stats: { timeMs: Math.round((s.tick * 1000) / 60), bestLapMs: Math.round(((s.tick - 1200) * 1000) / 60) } }]);
    expect(s.tick - 1200).toBeLessThan(600);
    // First the news alone, then the results beside the car that rolls on; the saved race stays as it was.
    expect(q('finish-banner')!.textContent).toBe('Finish!');
    expect(q('results')).toBeNull();
    f.frames(Math.ceil(BANNER_SECONDS * 60) + 1);
    expect(q('results')!.textContent).toContain('Finish!');
    expect(f.pending()).toBeGreaterThan(0);
    f.frames(Math.ceil(ROLL_SECONDS * 60));
    expect(f.pending()).toBe(0);
    expect(instance.serialize()).toEqual(s);
    expect(q('lap-list')!.children).toHaveLength(3);
    f.frames(30);
    instance.restore(s);
    expect(ctx.results).toHaveLength(1);
  });

  it('shows the position in a race and the standings at the finish', () => {
    const { instance, f, q, ctx } = mount();
    instance.newGame({ seed: 5, begin: true, settings: { mode: 'race', opponents: 3, laps: 3 } });
    expect(q('hud-place')!.textContent).toMatch(/^Position [1-4]\/4$/);
    const s = instance.serialize();
    const track = trackById(s.track);
    // Put the player just behind the line on its last lap, the computer cars still on lap 1.
    const near: RaceState = {
      ...s,
      phase: 'running',
      countdown: 0,
      tick: 1500,
      cars: [{ ...s.cars[0]!, lap: 3, nextGate: 0, lapEnds: [600, 1200], x: track.start.x, y: track.start.y, vx: track.start.dx * 5, vy: track.start.dy * 5 }, ...s.cars.slice(1).map((c) => ({ ...c, lap: 1, nextGate: 1 }))]
    };
    instance.restore(near);
    q('continue-race')!.click();
    f.frames(30);
    expect(instance.serialize().phase).toBe('finished');
    f.frames(Math.ceil(BANNER_SECONDS * 60) + 1);
    expect(q('result-place')!.textContent).toBe('Place 1 of 4');
    expect(q('standings')!.children).toHaveLength(4);
    expect(q('standings')!.children[0]!.textContent).toMatch(/^You \(Buggy\)/);
    expect(q('standings')!.textContent).toContain('still on lap 1');
    expect(ctx.results[0]!.stats).toMatchObject({ place: 1, cars: 4 });
  });

  it('shows the held booster and uses it with Space or the ✦ button (announced, never in time trials)', async () => {
    const { instance, f, q, key, root } = mount();
    instance.newGame({ seed: 6, begin: true, settings: { mode: 'race', opponents: 1, boosters: 'fixed' } });
    f.frames(3 * 60 + 2);
    expect(q<HTMLElement>('pad-boost')!.hidden).toBe(false);
    expect(q<HTMLElement>('hud-booster')!.hidden).toBe(true);
    const s = instance.serialize();
    const give = (held: 'turbo' | 'rocket'): RaceState => ({ ...s, cars: s.cars.map((c, i) => (i === 0 ? { ...c, boost: { ...c.boost, held } } : c)) });
    instance.restore(give('turbo'));
    q('continue-race')!.click();
    expect(q('hud-booster')!.querySelector('strong')!.textContent).toBe('Turbo');
    expect(q('hud-booster-what')!.textContent).toBe('faster');
    expect(q('pad-boost')!.getAttribute('aria-label')).toBe('Use booster: Turbo');
    key('keydown', ' ');
    f.frames(4);
    expect(instance.serialize().cars[0]!.boost.held).toBeNull();
    expect(instance.serialize().cars[0]!.boost.turbo).toBeGreaterThan(80);
    instance.restore(give('rocket'));
    q('continue-race')!.click();
    q('pad-boost')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    f.frames(4);
    expect(instance.serialize().cars[0]!.boost.held).toBeNull();
    expect(instance.serialize().rockets.length).toBe(1);
    // A newly taken booster is announced.
    await new Promise((r) => setTimeout(r, 40));
    instance.newGame({ seed: 6, begin: true, settings: { mode: 'time' } });
    expect(q<HTMLElement>('pad-boost')!.hidden).toBe(true);
    expect(root.querySelector('[data-testid="live"]')).not.toBeNull();
  });

  it('cycles the camera with C and the button, remembering it per device', () => {
    const { instance, key, q, r, ctx } = mount();
    instance.newGame({ seed: 1, begin: true, settings: {} });
    expect(q('camera')!.textContent).toBe('View: high');
    key('keydown', 'c');
    expect(q('camera')!.textContent).toBe('View: from above');
    q('camera')!.click();
    expect(r.calls.cameras).toEqual(['overhead', 'chase']);
    expect(ctx.preferences.get('camera')).toBe('chase');
  });

  /** A picture of 800 × 400 px and pointer events on it. */
  const picture = (q: (id: string) => HTMLElement | null) => {
    const el = q('zones')!;
    el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 800, bottom: 400, width: 800, height: 400, x: 0, y: 0, toJSON: () => '' });
    return (type: string, id: number, x: number, y: number, pointerType = 'touch') => {
      const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
      Object.assign(e, { pointerId: id, pointerType });
      el.dispatchEvent(e);
    };
  };

  it('a booster pressed while the car spins from a hit is used as soon as it can be, once', () => {
    const { instance, q, f, key } = mount();
    const ready = newRace({ seed: 1, mode: 'race', opponents: 1 });
    const hit = (held: 'turbo'): RaceState => ({ ...ready, phase: 'running', tick: 10, cars: ready.cars.map((c, i) => (i ? c : { ...c, boost: { ...c.boost, held, spin: 12 } })) });
    const boost = () => instance.serialize().cars[0]!.boost;
    instance.restore(hit('turbo'));
    q('continue-race')!.click();
    f.frames(3);
    key('keydown', ' ');
    f.frames(4);
    expect([boost().held, boost().spin > 0, boost().turbo]).toEqual(['turbo', true, 0]);
    f.frames(10);
    expect(boost().held).toBeNull();
    expect(boost().turbo).toBeGreaterThan(0);
    // Without a booster the press is over at once: one picked up a moment later is not set off by it.
    const track = trackById(ready.track);
    const [x, y] = padPositions(track, track.pads)[0]!;
    instance.restore({ ...ready, phase: 'running', tick: 10, pads: ready.pads.map(() => 6), cars: ready.cars.map((c, i) => (i ? c : { ...c, x, y, lap: 1, nextGate: track.gateSample.findIndex((k) => k > track.pads[0]!.sample) })) });
    q('continue-race')!.click();
    f.frames(2);
    key('keydown', ' ');
    expect(boost().held).toBeNull();
    f.frames(12);
    expect(boost().held).toBe(track.pads[0]!.kind);
  });

  it('by touch the race waits for a tap after the start page, and counts down again when it goes on after a pause', () => {
    const media = globalThis.matchMedia;
    globalThis.matchMedia = ((query: string) => ({ matches: query.includes('coarse') })) as never;
    try {
      const { instance, q, f } = mount();
      instance.newGame({ seed: 1, begin: true, settings: { mode: 'time' } });
      f.frames(600);
      expect(instance.serialize().phase).toBe('ready');
      expect(q('stage')!.classList.contains('is-full')).toBe(true);
      expect(q('zones')!.classList.contains('is-shown')).toBe(true);
      expect(q('help')!.textContent).toContain('Left half');
      q('start')!.click();
      f.frames(3 * 60 + 60);
      expect(instance.serialize().phase).toBe('running');
      q('pause-icon')!.click();
      const { tick } = instance.serialize();
      q('continue-race')!.click();
      f.frames(60);
      expect(q('countdown')!.textContent).toBe('3');
      f.frames(100);
      expect(q('countdown')!.textContent).toBe('1');
      expect(instance.serialize().tick).toBe(tick);
      // Pausing again meanwhile is possible and starts the wait afresh.
      q('pause-icon')!.click();
      q('continue-race')!.click();
      f.frames(150);
      expect(instance.serialize().tick).toBe(tick);
      f.frames(60);
      expect(instance.serialize().tick).toBeGreaterThan(tick);
      expect(q<HTMLElement>('overlay')!.hidden).toBe(true);
    } finally {
      globalThis.matchMedia = media;
    }
  });

  it('by touch the car drives off by itself, the halves steer, the bottom edge brakes', () => {
    const { instance, q, f } = mount();
    const at = picture(q);
    instance.newGame({ seed: 1, begin: true, settings: { mode: 'time' } });
    f.frames(3 * 60 + 2);
    const car = () => instance.serialize().cars[0]!;
    const speed = () => Math.hypot(car().vx, car().vy);
    f.frames(20);
    expect(speed()).toBeCloseTo(0, 9);
    // First touch: from now on the car accelerates by itself, also after the finger is lifted.
    at('pointerdown', 1, 700, 100);
    f.frames(12);
    expect(car().w).toBeLessThan(0);
    at('pointerup', 1, 700, 100);
    at('pointerdown', 2, 100, 100);
    f.frames(16);
    expect(car().w).toBeGreaterThan(0);
    at('pointerup', 2, 100, 100);
    f.frames(20);
    const fast = speed();
    expect(fast).toBeGreaterThan(2);
    at('pointerdown', 3, 400, 390);
    f.frames(10);
    expect(speed()).toBeLessThan(fast * 0.6);
    expect(q('zone-brake')!.classList.contains('is-down')).toBe(true);
    at('pointerup', 3, 400, 390);
    expect(q('zone-brake')!.classList.contains('is-down')).toBe(false);
  });

  it('a mouse drives only while its button is down; a driving key ends touch driving', () => {
    const { instance, q, f, key } = mount();
    const at = picture(q);
    instance.newGame({ seed: 1, begin: true, settings: { mode: 'time' } });
    f.frames(3 * 60 + 2);
    const speed = () => Math.hypot(instance.serialize().cars[0]!.vx, instance.serialize().cars[0]!.vy);
    at('pointerdown', 1, 700, 100, 'mouse');
    f.frames(15);
    const moving = speed();
    expect(moving).toBeGreaterThan(1);
    at('pointerup', 1, 700, 100, 'mouse');
    f.frames(60);
    expect(speed()).toBeLessThan(moving);
    instance.newGame({ seed: 1, begin: true, settings: { mode: 'time' } });
    f.frames(3 * 60 + 2);
    at('pointerdown', 2, 100, 100);
    at('pointerup', 2, 100, 100);
    f.frames(30);
    const auto = speed();
    expect(auto).toBeGreaterThan(2);
    key('keydown', 'ArrowLeft');
    key('keyup', 'ArrowLeft');
    f.frames(60);
    expect(speed()).toBeLessThan(auto);
  });

  it('full screen: the button and F fill the screen and leave it, for this race', () => {
    const { instance, q, key, ctx } = mount();
    instance.newGame({ seed: 1, begin: true, settings: {} });
    const isFull = () => q('stage')!.classList.contains('is-full');
    // With a mouse a race never starts in full screen by itself.
    expect(isFull()).toBe(false);
    q('fullscreen')!.click();
    expect(isFull()).toBe(true);
    expect(q('fullscreen')!.getAttribute('aria-label')).toBe('Leave full screen');
    key('keydown', 'f');
    expect(isFull()).toBe(false);
    expect(ctx.context.preferences?.get('fill-screen')).toBeUndefined();
  });

  // Owner, 2026-12-28: "Racer und fly nur auf Touch geräten im Vollbildmodus".
  it('full screen on a touch device: left once, it stays out for this race and is back with the next, until turned off in the menu', () => {
    const media = globalThis.matchMedia;
    globalThis.matchMedia = ((query: string) => ({ matches: query.includes('coarse') })) as never;
    try {
      const { instance, q, f, ctx } = mount();
      // What the button kept in earlier versions does not count any more.
      ctx.context.preferences?.set('fullscreen', 'off');
      const isFull = () => q('stage')!.classList.contains('is-full');
      const race = () => instance.newGame({ seed: 1, begin: true, settings: { mode: 'time' } });
      race();
      expect(isFull()).toBe(true);
      q('start')!.click();
      f.frames(3 * 60 + 60);
      for (const out of ['fullscreen', 'exit-fullscreen']) {
        q('pause-icon')!.click();
        q(out)!.click();
        expect(isFull(), out).toBe(false);
        q('continue-race')!.click();
        expect(isFull(), out).toBe(false);
        race();
        expect(isFull(), out).toBe(true);
        q('start')!.click();
        f.frames(3 * 60 + 60);
      }
      q('fullscreen')!.click();
      ctx.context.preferences?.set('fill-screen', 'off');
      race();
      expect(isFull()).toBe(false);
    } finally {
      globalThis.matchMedia = media;
    }
  });

  it('in full screen the pause panel holds view, graphics and the way out, and they return below the picture', () => {
    const { instance, q, f, root } = mount();
    instance.newGame({ seed: 1, begin: true, settings: {} });
    f.frames(20);
    q('fullscreen')!.click();
    q('pause-icon')!.click();
    expect(q('overlay')!.contains(q('camera'))).toBe(true);
    q('camera')!.click();
    q('exit-fullscreen')!.click();
    expect(q('stage')!.classList.contains('is-full')).toBe(false);
    expect(q('stage')!.contains(q('camera'))).toBe(false);
    expect(root.querySelectorAll('[data-testid="camera"]')).toHaveLength(1);
    expect(q('continue-race')).not.toBeNull();
  });

  it('fits the parts chosen and keeps them on reset', () => {
    const { instance } = mount();
    const parts = { tyres: 'offroad', gearing: 'short', weight: 'heavy' };
    instance.newGame({ seed: 9, begin: true, settings: { mode: 'time', ...parts } });
    expect(instance.serialize().mods).toEqual(parts);
    instance.reset();
    expect(instance.serialize().mods).toEqual(parts);
    instance.newGame({ seed: 9, begin: true, settings: { mode: 'time', tyres: 'spikes', gearing: 3 } });
    expect(instance.serialize().mods).toEqual({ tyres: 'standard', gearing: 'standard', weight: 'standard' });
  });

  it('applies choices passed along with a start and repeats them on reset', () => {
    const { instance } = mount();
    instance.newGame({ seed: 9, begin: true, difficulty: 'hard', settings: { car: 'truck', laps: 8, autoThrottle: true, mode: 'race', opponents: 2, boosters: 'random' } });
    const s = instance.serialize();
    expect([s.cars[0]!.car, s.laps, s.autoThrottle, s.mode, s.difficulty, s.cars.length, s.pickups]).toEqual(['truck', 8, true, 'race', 'hard', 3, 'random']);
    instance.reset();
    expect(instance.serialize()).toEqual({ ...s, phase: 'ready', countdown: 0 });
    expect(game.settingsOf!(s)).toEqual({ difficulty: 'hard' });
    instance.newGame({ seed: 9, begin: true, difficulty: 'mad', settings: { car: 'tank', laps: 2, mode: 'cup', opponents: 7 } });
    const d = instance.serialize();
    expect([d.cars[0]!.car, d.laps, d.mode, d.difficulty, d.cars.length]).toEqual(['buggy', 5, 'race', 'medium', 4]);
    instance.newGame({ seed: 9, begin: true, settings: { mode: 'time', opponents: 3 } });
    expect(instance.serialize().cars).toHaveLength(1);
  });

  it('starts on the chosen track and names the surface under the car', () => {
    const { instance, q } = mount();
    instance.newGame({ seed: 2, begin: true, settings: { track: 'bathroom-5', mode: 'time' } });
    expect(instance.serialize().track).toBe('bathroom-5');
    expect(q('hud-surface')!.textContent).toBe('Tiles: slippery');
    instance.newGame({ seed: 2, begin: true, settings: { track: 'garden-6', mode: 'time' } });
    // The garden starts on the terrace: paving, nothing to name.
    expect(q('hud-surface')!.textContent).toBe('');
    // Once that is known, only other ground and the long grass beside the path are named.
    const rolling = { ...instance.serialize(), phase: 'running' as const, countdown: 0, tick: 400 };
    instance.restore(rolling);
    expect(q<HTMLElement>('hud-surface')!.hidden).toBe(true);
    const [c, g] = [trackById('garden-6').centre[400]!, trackById('garden-6').half[400]! + 0.5];
    instance.restore({ ...rolling, cars: [{ ...rolling.cars[0]!, x: c[0], y: c[1] + g, lap: 1, nextGate: trackById('garden-6').gateSample.findIndex((s) => s > 400) }] });
    expect(q<HTMLElement>('hud-surface')!.hidden).toBe(false);
    instance.newGame({ seed: 2, begin: true, settings: { track: 'kids-room-1-r1', mode: 'time' } });
    expect(instance.serialize().track).toBe('kids-room-5');
    // The road on the play carpet is the smooth reference floor: nothing to name.
    expect(q<HTMLElement>('hud-surface')!.hidden).toBe(true);
  });

  it('says only how the ground drives where it is something else than it drives like, in every language', () => {
    expect([groundText('Sand: much slower'), groundText('Sand: much slower', true), groundText('砂：かなり遅くなる', true), groundText('Sable : beaucoup plus lent', true), groundText('Sand', true)]).toEqual(['Sand: much slower', 'much slower', 'かなり遅くなる', 'beaucoup plus lent', 'Sand']);
    const unnamed = ENVIRONMENTS.flatMap((e) => e.unnamed ?? []);
    expect(unnamed.length).toBeGreaterThan(0);
    for (const texts of Object.values(messages))
      for (const s of unnamed) {
        const how = groundText(texts[`surface.${s}`] as string, true);
        expect(how).not.toMatch(/[:：]/);
        expect(how.length).toBeGreaterThan(0);
        expect(how).not.toBe(texts[`surface.${s}`]);
      }
    // The long-haired rug in the doll's house of the kids' room.
    const { instance, q } = mount();
    instance.newGame({ seed: 2, begin: true, settings: { track: 'kids-room-5', mode: 'time' } });
    const track = trackById('kids-room-5');
    const rug = track.floors.find((f) => f.surface === 'grass')!;
    const k = rug.from + 20;
    const s = { ...instance.serialize(), phase: 'running' as const, countdown: 0, tick: 400 };
    instance.restore({ ...s, cars: [{ ...s.cars[0]!, x: track.centre[k]![0], y: track.centre[k]![1], lap: 1, nextGate: track.gateSample.findIndex((g) => g > k) }] });
    expect(q('hud-surface')!.textContent).toBe(groundText(messages.en!['surface.grass'] as string, true));
  });

  it('says when a rocket comes from behind, and when the car drives in a slipstream', () => {
    const { instance, q } = mount();
    instance.newGame({ seed: 2, begin: true, settings: { track: 'field-6', mode: 'race', opponents: 1 } });
    const t = trackById('field-6');
    const spot = (sample: number, v: number) => {
      const [c, g] = [t.centre[sample]!, t.tangent[sample]!];
      return { x: c[0], y: c[1], h: Math.atan2(g[1], g[0]), vx: g[0] * v, vy: g[1] * v, lap: 1, nextGate: t.gateSample.findIndex((s) => s > sample) };
    };
    const race = { ...instance.serialize(), phase: 'running' as const, countdown: 0, tick: 400 };
    const show = (other: number, rocket?: number, tick = 400) => {
      const r = rocket === undefined ? undefined : spot(rocket, 12);
      instance.restore({
        ...race,
        tick,
        cars: [{ ...race.cars[0]!, ...spot(200, 5) }, { ...race.cars[1]!, ...spot(other, 5) }],
        rockets: r ? [{ x: r.x, y: r.y, vx: r.vx, vy: r.vy, t: 200, owner: 1, bounced: false, seeks: true, g: r.nextGate }] : []
      });
      return [q('hud-warning')!.hidden, q('hud-draft')!.hidden];
    };
    expect(show(300)).toEqual([true, true]);
    expect(show(300, 100)).toEqual([false, true]);
    expect(q('hud-warning')!.textContent).toBe('Rocket behind you');
    expect(show(212)).toEqual([true, false]);
    expect(q('hud-draft')!.textContent).toBe('Slipstream');
    // Shown a moment longer, then it goes.
    expect(show(300, undefined, 425)).toEqual([true, false]);
    expect(show(300, undefined, 435)).toEqual([true, true]);
  });

  it('shows an honest message when WebGL is unavailable', () => {
    const ctx = createTestContext(game as never);
    const instance = createRcRacer(ctx.context, {
      createRenderer: () => {
        throw new Error('no webgl');
      }
    });
    mounted.push(instance);
    instance.newGame({ seed: 1, begin: true, settings: {} });
    expect(ctx.context.root.querySelector('[data-testid="no-webgl"]')!.textContent).toContain('WebGL');
  });

  it('disposes the renderer and the DOM', () => {
    const { instance, r, root } = mount();
    instance.newGame({ seed: 1, begin: true, settings: {} });
    instance.dispose();
    mounted.pop();
    expect(r.calls.disposed).toBe(1);
    expect(root.childElementCount).toBe(0);
  });
});

describe('pictures in the HUD', () => {
  it('the held booster is shown as its own picture, in the HUD beside its name and on the button', () => {
    const drawings = new Set<string>();
    for (const kind of BOOSTERS) {
      const { instance, q } = mount();
      const s = newRace({ seed: 1, opponents: 1 });
      instance.restore({ ...s, phase: 'running', cars: s.cars.map((c) => ({ ...c, boost: { ...c.boost, held: kind } })) });
      for (const id of ['hud-booster', 'pad-boost']) expect(q(id)!.querySelector('svg')!.dataset.booster, id).toBe(kind);
      // Name and effect, in words.
      expect(q('hud-booster')!.querySelector('strong')!.textContent).toMatch(/^\w+$/);
      expect(q('hud-booster-what')!.textContent!.length).toBeGreaterThan(4);
      drawings.add(q('pad-boost')!.innerHTML.replace(/data-booster="\w+"/, ''));
      instance.restore({ ...s, phase: 'running' });
      expect(q('pad-boost')!.querySelector('svg')).toBeNull();
      expect(q<HTMLElement>('hud-booster')!.hidden).toBe(true);
    }
    expect(drawings.size).toBe(BOOSTERS.length);
  });

  it('what acts on the car right now is named, whoever caused it', () => {
    const { instance, q } = mount();
    const s = newRace({ seed: 1, opponents: 1 });
    const show = (o: object) => instance.restore({ ...s, phase: 'running', cars: s.cars.map((c, i) => (i ? c : { ...c, boost: { ...c.boost, ...o } })) });
    show({ turbo: 5, bumper: 9 });
    expect(q('hud-effects')!.textContent).toBe('TurboBumper');
    expect(q('hud-effects')!.querySelectorAll('svg')).toHaveLength(2);
    show({ slick: 5, stuck: 2, spikes: 3 });
    expect(q('hud-effects')!.textContent).toBe('SpikesOilTape');
    show({});
    expect(q<HTMLElement>('hud-effects')!.hidden).toBe(true);
  });

  it('the map shows the course and every car where it is, the player as an arrow in its direction', () => {
    const { instance, q } = mount();
    const s = newRace({ seed: 1, opponents: 3 });
    instance.restore({ ...s, phase: 'running', cars: s.cars.map((c, i) => ({ ...c, x: 5 + i, y: 1.4, h: Math.PI / 2 })) });
    const map = q('minimap')! as unknown as SVGSVGElement;
    const groups = [...map.querySelectorAll('g')];
    expect(groups).toHaveLength(4);
    // North up: y points up in the world and down in the picture.
    expect(groups.map((g) => g.getAttribute('transform'))).toEqual(['translate(6 -1.4)', 'translate(7 -1.4)', 'translate(8 -1.4)', 'translate(5 -1.4) rotate(-90)']);
    expect(groups.map((g) => g.textContent)).toEqual(['1', '2', '3', '']);
    const [x, y, w, d] = map.getAttribute('viewBox')!.split(' ').map(Number) as [number, number, number, number];
    // All of the road is on it.
    const { centre, half } = trackById(s.track);
    centre.forEach((c, i) => {
      expect(c[0] - half[i]!).toBeGreaterThan(x);
      expect(c[0] + half[i]!).toBeLessThan(x + w);
      expect(-c[1] - half[i]!).toBeGreaterThan(y);
      expect(-c[1] + half[i]!).toBeLessThan(y + d);
    });
    // Another track, another map.
    instance.newGame({ seed: 1, begin: true, settings: { track: 'garden-6', mode: 'time' } });
    expect(q('minimap')!.querySelectorAll('g')).toHaveLength(1);
  });
});
