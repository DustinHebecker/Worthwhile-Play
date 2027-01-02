// @vitest-environment jsdom
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PREFERENCE_MAX_LENGTH, type GameInstance } from '@wp/game-core';
import { createTestContext } from '@wp/testing';
import game from '../src/index';
import { BOOSTERS } from '../src/boosters';
import { drawPreview, tone } from '../src/preview';
import { isValidState, newRace, RACE_TRACK_IDS, TRACK_IDS, trackById, type RaceState } from '../src/rules';
import { CHOICES, DEFAULT_SETUP, raceOf, readSetup, setupOf, type Setup } from '../src/setup';
import { addRecord, LATEST, NO_STATS, readStats, recordOf, type RaceRecord } from '../src/stats';
import { BANNER_SECONDS, createRcRacer } from '../src/view';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const record = (o: Partial<RaceRecord> = {}): RaceRecord => ({ track: 'garden-6', mode: 'race', car: 'buggy', laps: 3, ticks: 3000, best: 900, place: 2, cars: 4, at: 1_700_000_000_000, ...o });

describe('choices', () => {
  const anySetup = fc.record({ ...Object.fromEntries(Object.entries(CHOICES).map(([k, v]) => [k, fc.constantFrom(...(v as readonly unknown[]))])), autoThrottle: fc.boolean() }) as unknown as fc.Arbitrary<Setup>;

  it('make a valid race that tells them again (property)', () => {
    fc.assert(
      fc.property(anySetup, fc.nat(), (setup, seed) => {
        const race = raceOf(seed, setup);
        expect(isValidState(race)).toBe(true);
        expect(setupOf(race, setup)).toEqual(setup);
        expect(readSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
      })
    );
  });

  it('read back from junk are the last ones, or the defaults (property)', () => {
    const base = { ...DEFAULT_SETUP, car: 'truck' as const, laps: 8 };
    fc.assert(fc.property(fc.anything(), (junk) => void expect(isValidState(raceOf(1, readSetup(junk, base)))).toBe(true)));
    expect(readSetup({ car: 'tank', laps: '3', mode: 'cup', autoThrottle: 1 }, base)).toEqual(base);
    expect(readSetup(null)).toBe(DEFAULT_SETUP);
  });

  it('of a race on an older layout name the place it stands for; a time trial keeps the last opponents and boosters', () => {
    expect(setupOf({ ...newRace({ seed: 1 }), track: 'attic-2' }).track).toBe('attic-5');
    expect(setupOf({ ...newRace({ seed: 1, track: 'garden-6' }), track: 'kids-room-1-r1' }).track).toBe('kids-room-5');
    const base = { ...DEFAULT_SETUP, opponents: 1, boosters: 'off' as const };
    expect(setupOf(newRace({ seed: 1, mode: 'time' }), base)).toMatchObject({ mode: 'time', opponents: 1, boosters: 'off' });
  });
});

describe('own races', () => {
  it('only a race driven to the end is recorded, with its best lap and place', () => {
    const s = newRace({ seed: 1, laps: 3, opponents: 1 });
    expect(recordOf(s, 5)).toBeNull();
    const done: RaceState = { ...s, phase: 'finished', tick: 3000, cars: s.cars.map((c, i) => ({ ...c, lap: i ? 3 : 4, lapEnds: i ? [900, 1900] : [1100, 2000, 3000] })) };
    expect(recordOf(done, 5)).toEqual({ track: s.track, mode: 'race', car: 'buggy', laps: 3, ticks: 3000, best: 900, place: 1, cars: 2, at: 5 });
    expect(recordOf({ ...done, phase: 'running' }, 5)).toBeNull();
    // Given up after an hour: the time limit ends the race, not the finish.
    expect(recordOf({ ...done, cars: done.cars.map((c) => ({ ...c, lap: 3 })) }, 5)).toBeNull();
    const alone = newRace({ seed: 1, laps: 3, mode: 'time' });
    expect(recordOf({ ...alone, phase: 'finished', tick: 3000, cars: [{ ...alone.cars[0]!, lap: 4, lapEnds: [1100, 2000, 3000] }] }, 5)).not.toHaveProperty('place');
  });

  it('add up per track: races, first places, the best lap and its car', () => {
    const { place: _p, cars: _c, ...timed } = record({ mode: 'time', best: 950 });
    const s = [record(), record({ place: 1, best: 800, car: 'racer' }), record({ best: 850 }), timed, record({ track: 'attic-5' })].reduce(addRecord, NO_STATS);
    expect(s.tracks['garden-6']).toEqual({ runs: 4, races: 3, wins: 1, best: 800, bestCar: 'racer' });
    expect(s.tracks['attic-5']!.runs).toBe(1);
    expect(s.latest.map((r) => r.best)).toEqual([900, 950, 850, 800, 900]);
    const many = Array.from({ length: LATEST + 5 }, (_, i) => record({ at: i })).reduce(addRecord, NO_STATS);
    expect(many.latest).toHaveLength(LATEST);
    expect(many.latest[0]!.at).toBe(LATEST + 4);
    expect(many.tracks['garden-6']!.runs).toBe(LATEST + 5);
    expect(readStats(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it('fit into what the app keeps for a game, however many layouts have been driven', () => {
    const full = { mode: 'race', laps: 9, ticks: 99_999, best: 99_999, place: 4, cars: 4, at: 4_102_444_800_000 } as const;
    const all = [...TRACK_IDS, ...TRACK_IDS.slice(0, LATEST)].reduce((s, track) => addRecord(s, { ...full, track, car: 'buggy' }), NO_STATS);
    expect(Object.keys(all.tracks)).toHaveLength(TRACK_IDS.length);
    expect(all.latest).toHaveLength(LATEST);
    // Half of it, so that there is room for more places.
    expect(JSON.stringify(all).length).toBeLessThan(PREFERENCE_MAX_LENGTH / 2);
  });

  it('read back from the device: broken entries are dropped, the others stay (property: never throws)', () => {
    const good = addRecord(NO_STATS, record());
    const bad = [{ track: 3 }, { mode: 'cup' }, { car: 'tank' }, { laps: 0 }, { ticks: 1.5 }, { best: -1 }, { at: null }, { place: 0 }, { place: 5 }, { cars: undefined }].map((o) => ({ ...record(), ...o }));
    expect(readStats({ tracks: good.tracks, latest: [...bad, ...good.latest, null, 7] })).toEqual(good);
    const t = good.tracks['garden-6']!;
    for (const o of [{ runs: 0 }, { races: 2 }, { wins: 2 }, { best: 0 }, { bestCar: 'tank' }, { runs: NaN }]) expect(readStats({ tracks: { a: { ...t, ...o }, b: t } }).tracks, JSON.stringify(o)).toEqual({ b: t });
    fc.assert(fc.property(fc.anything(), fc.anything(), (a, b) => void readStats({ tracks: a, latest: b })));
    for (const junk of [undefined, null, 5, 'x', []]) expect(readStats(junk)).toEqual(NO_STATS);
  });
});

describe('pictures of the places', () => {
  it('are drawn for every track, each another one, without anything unreadable in them', () => {
    const seen = new Set<string>();
    for (const id of RACE_TRACK_IDS) {
      const el = drawPreview(id);
      expect(el.outerHTML).not.toMatch(/NaN|undefined|Infinity/);
      expect(el.getAttribute('aria-hidden')).toBe('true');
      // The whole course fits into the picture.
      const [x, , w] = el.getAttribute('viewBox')!.split(' ').map(Number) as [number, number, number];
      const { bounds } = trackById(id);
      expect(x).toBeLessThan(bounds.minX);
      expect(x + w).toBeGreaterThan(bounds.maxX);
      seen.add(el.innerHTML);
    }
    expect(seen.size).toBe(RACE_TRACK_IDS.length);
  });

  it('tones stay colours', () => {
    expect(tone(0x804020, 1)).toBe('#804020');
    expect(tone(0x804020, 0.5)).toBe('#402010');
    expect(tone(0xffffff, 2)).toBe('#ffffff');
  });
});

const mounted: GameInstance<RaceState>[] = [];
afterEach(() => {
  for (const m of mounted.splice(0)) m.dispose();
});

function open(preferences: Record<string, unknown> = {}) {
  const ctx = createTestContext(game as never);
  for (const [k, v] of Object.entries(preferences)) ctx.preferences.set(k, v);
  let queue: ((now: number) => void)[] = [];
  let now = 1000;
  const canvas = { canvas: document.createElement('canvas'), render: () => undefined, resize: () => undefined, setQuality: () => undefined, setCamera: () => undefined, dispose: () => undefined };
  let built = 0;
  const instance = createRcRacer(ctx.context, { createRenderer: () => (built++, canvas), schedule: (fn) => queue.push(fn), cancel: () => void (queue = []) });
  mounted.push(instance);
  document.body.append(ctx.context.root);
  const q = <T extends HTMLElement = HTMLElement>(id: string) => ctx.context.root.querySelector<T>(`[data-testid="${id}"]`);
  const pick = (name: string, value: string) => ctx.context.root.querySelector<HTMLInputElement>(`input[name="rcr-${name}"][value="${value}"]`)!.click();
  const frames = (n: number) => {
    for (let i = 0; i < n; i++) {
      const due = queue;
      queue = [];
      now += 1000 / 60;
      for (const fn of due) fn(now);
    }
  };
  return { ctx, instance, q, pick, frames, built: () => built };
}

describe('start menu', () => {
  it('shows only mode and track first; the rest is on pages of its own, and Back returns to where one was', () => {
    const { instance, q, ctx } = open();
    instance.newGame({ seed: 1 });
    const fields = () => [...q('menu')!.querySelectorAll('fieldset')].map((f) => f.dataset.testid);
    expect(fields()).toEqual(['choose-mode', 'choose-track']);
    expect(q('choose-track')!.querySelectorAll('input')).toHaveLength(RACE_TRACK_IDS.length);
    q('menu-garage')!.click();
    expect(fields()).toEqual(['choose-car', 'choose-tyres', 'choose-gearing', 'choose-weight']);
    expect(document.activeElement).toBe(q('menu')!.querySelector('h2'));
    q('menu-back')!.click();
    expect(document.activeElement).toBe(q('menu-garage'));
    q('menu-options')!.click();
    expect(fields()).toEqual(['choose-opponents', 'choose-difficulty', 'choose-boosters', 'choose-laps', 'choose-sound', 'choose-music', 'choose-camera', 'choose-quality', 'choose-fullscreen']);
    // Every booster, and the slipstream.
    expect(q('about-boosters')!.querySelectorAll('li svg')).toHaveLength(BOOSTERS.length + 1);
    q('menu')!.querySelector('h2')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(q('menu-options'));
    q('menu-stats')!.click();
    expect(q('stats-empty')).not.toBeNull();
    expect(ctx.context.root.querySelectorAll('h2')).toHaveLength(1);
  });

  it('every choice makes the race that starts, tells the host the difficulty and is remembered', () => {
    const { instance, q, pick, ctx, built } = open();
    const told: string[] = [];
    (ctx.context as { setDifficulty?: (d: string) => void }).setDifficulty = (d) => void told.push(d);
    instance.newGame({ seed: 1 });
    pick('track', 'factory-5');
    q('menu-garage')!.click();
    pick('car', 'truck');
    pick('tyres', 'road');
    q('menu-back')!.click();
    q('menu-options')!.click();
    pick('opponents', '1');
    pick('difficulty', 'hard');
    pick('boosters', 'off');
    pick('laps', '3');
    q<HTMLInputElement>('auto-throttle')!.click();
    pick('camera', 'overhead');
    pick('quality', 'low');
    q('menu-back')!.click();
    expect(q('menu-summary')!.textContent).toBe('Truck · 3 laps · 1 car (Quick)');
    // Nothing heavy is built before the race starts.
    expect(built()).toBe(0);
    q('start')!.click();
    expect(built()).toBe(1);
    const s = instance.serialize();
    expect([s.phase, s.track, s.cars.length, s.difficulty, s.pickups, s.laps, s.autoThrottle, s.cars[0]!.car, s.mods.tyres]).toEqual(['countdown', 'factory-5', 2, 'hard', 'off', 3, true, 'truck', 'road']);
    expect(told.at(-1)).toBe('hard');
    expect([ctx.preferences.get('camera'), ctx.preferences.get('quality')]).toEqual(['overhead', 'low']);
    const next = open(Object.fromEntries(ctx.preferences));
    next.instance.newGame({ seed: 2 });
    expect(next.q('menu')!.querySelector<HTMLInputElement>('input[name="rcr-track"]:checked')!.value).toBe('factory-5');
    expect(setupOf(next.instance.serialize())).toEqual(setupOf(s));
  });

  it('a time trial has no computer cars to choose', () => {
    const { instance, q, pick } = open();
    instance.newGame({ seed: 1 });
    pick('mode', 'time');
    expect(q('menu-summary')!.textContent).toBe('Buggy · 5 laps');
    q('menu-options')!.click();
    expect(q('choose-opponents')).toBeNull();
    expect(instance.serialize().cars).toHaveLength(1);
  });

  it('a saved choice opens the menu again with it', () => {
    const { instance, q } = open();
    instance.restore(newRace({ seed: 3, track: 'street-5', car: 'racer', laps: 8 }));
    expect(q<HTMLElement>('menu')!.hidden).toBe(false);
    expect(q('menu')!.querySelector<HTMLInputElement>('input[name="rcr-track"]:checked')!.value).toBe('street-5');
    expect(q('menu-summary')!.textContent).toContain('Racer · 8 laps');
  });

  it('the pictures appear one after the other', async () => {
    const { instance, q } = open();
    instance.newGame({ seed: 1 });
    expect(q('menu')!.querySelectorAll('svg[data-preview]')).toHaveLength(0);
    await expect.poll(() => q('menu')!.querySelectorAll('svg[data-preview]').length, { timeout: 5000 }).toBe(RACE_TRACK_IDS.length);
  });

  it('a finished race is listed, compared with the best lap before, and can be driven again or left for the menu', () => {
    const { instance, q, frames, ctx } = open({ stats: addRecord(NO_STATS, record({ track: 'kids-room-5', best: 5000 })) });
    const track = trackById('kids-room-5');
    const base = newRace({ seed: 4, laps: 3, mode: 'time', car: 'racer' });
    const near: RaceState = { ...base, phase: 'running', tick: 1500, cars: [{ ...base.cars[0]!, lap: 3, nextGate: 0, lapEnds: [600, 1200], x: track.start.x, y: track.start.y, vx: track.start.dx * 5, vy: track.start.dy * 5 }] };
    const finish = () => {
      instance.restore(near);
      q('continue-race')!.click();
      frames(30 + Math.ceil(BANNER_SECONDS * 60) + 1);
    };
    finish();
    expect(q('best-before')!.textContent).toBe('Your fastest lap here so far (before: 1:23.33)');
    expect(readStats(ctx.preferences.get('stats')).tracks['kids-room-5']).toMatchObject({ runs: 2, races: 1, bestCar: 'racer' });
    // Opened again, the finished race is not counted twice.
    instance.restore(instance.serialize());
    expect(readStats(ctx.preferences.get('stats')).latest).toHaveLength(2);
    q('race-again')!.click();
    const again = instance.serialize();
    expect([again.phase, again.track, again.mode, again.cars[0]!.car, again.laps]).toEqual(['countdown', 'kids-room-5', 'time', 'racer', 3]);
    finish();
    expect(q('best-before')!.textContent).toContain('Your best lap here');
    q('to-menu')!.click();
    expect(q<HTMLElement>('menu')!.hidden).toBe(false);
    q('menu-stats')!.click();
    expect(q('stats-tracks')!.querySelector('tbody')!.textContent).toMatch(/Kids' room.*\(Racer\)30\/1/);
    expect(q('stats-latest')!.querySelectorAll('tbody tr')).toHaveLength(3);
    // Deleting asks first.
    q('stats-clear')!.click();
    expect(document.activeElement).toBe(q('stats-keep'));
    q('stats-keep')!.click();
    expect(q('stats-latest')).not.toBeNull();
    q('stats-clear')!.click();
    q('stats-delete')!.click();
    expect(q('stats-empty')).not.toBeNull();
    expect(ctx.preferences.get('stats')).toEqual(NO_STATS);
  });
});
