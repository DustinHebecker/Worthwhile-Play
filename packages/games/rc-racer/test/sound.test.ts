import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AMBIENCE, SOUNDS, type Layer } from '../src/audio';
import { BOOSTERS, NO_BOOST, type CarBoost } from '../src/boosters';
import { carSpec } from '../src/cars';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, environmentOf, newRace, RACE_TRACK_IDS, startCountdown, step, trackById, type CarState, type RaceState } from '../src/rules';
import { frameOf, GROUND_SOUND, heard, KNOCK, soundsBetween, type SoundId } from '../src/sound';
import { SURFACES, surfaceAt } from '../src/track';
import { at } from './drive';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const running = (opponents = 1): RaceState => ({ ...newRace({ seed: 1, laps: 3, opponents, pickups: 'off' }), track: 'kids-room-3', phase: 'running' });
const put = (s: RaceState, i: number, patch: Partial<CarState>): RaceState => ({ ...s, cars: s.cars.map((c, k) => (k === i ? { ...c, ...patch } : c)) });
const boost = (o: Partial<CarBoost>): CarBoost => ({ ...NO_BOOST, ...o });
/** The player at sample 60 heading 0-ish, the other car far away. */
let base: RaceState;
let me: CarState;
// Tracks are made inside the tests, never while the file loads: else mutation testing runs every test for every change in track.ts.
beforeEach(() => {
  base = put(put(running(), 0, { ...at('kids-room-3', 60, 0, 3) }), 1, at('kids-room-3', 420, 0, 0));
  me = base.cars[0]!;
});
const ids = (a: Partial<CarState>, b: Partial<CarState>, i = 0, s = base) => soundsBetween(put(s, i, a), put(s, i, b)).map((x) => x.id);

describe('what happened in a tick', () => {
  it('counts three, two, one, and go, once each', () => {
    let s = startCountdown(newRace({ seed: 1, mode: 'time' }));
    const list: [number, SoundId][] = [];
    for (let i = 0; i < COUNTDOWN_TICKS + 5; i++) {
      const next = step(s, NO_INPUT);
      for (const x of soundsBetween(s, next)) list.push([i, x.id]);
      s = next;
    }
    expect(list).toEqual([[0, 'count'], [59, 'count'], [119, 'count'], [179, 'go']]);
  });

  it('tells pick-ups, every booster used, and what a car runs into', () => {
    expect(ids({}, { boost: boost({ held: 'oil' }) })).toEqual(['pickup']);
    for (const held of BOOSTERS) expect(ids({ boost: boost({ held }) }, {})).toEqual([`use-${held}`]);
    // Used and at once picked up another one.
    expect(ids({ boost: boost({ held: 'oil' }) }, { boost: boost({ held: 'fan' }) })).toEqual(['pickup', 'use-oil']);
    expect(ids({ boost: boost({ held: 'oil' }) }, { boost: boost({ held: 'oil' }) })).toEqual([]);
    expect(ids({}, { boost: boost({ spin: 45 }), vx: 0, vy: 0 })).toEqual(['hit']);
    expect(ids({ boost: boost({ spin: 45 }) }, { boost: boost({ spin: 44 }) })).toEqual([]);
    expect(ids({}, { boost: boost({ slick: 60 }) })).toEqual(['slip']);
    expect(ids({ boost: boost({ slick: 60 }) }, { boost: boost({ slick: 59 }) })).toEqual([]);
    expect(ids({}, { boost: boost({ stuck: 48 }), vx: 0, vy: 0 })).toEqual(['stick']);
    expect(ids({ boost: boost({ bumper: 300 }) }, {})).toEqual(['absorb']);
    // Its time was over.
    expect(ids({ boost: boost({ bumper: 1 }) }, {})).toEqual([]);
  });

  it('tells falling, being set back, rolling over and landing', () => {
    expect(ids({}, { out: 54 })).toEqual(['fall']);
    expect(ids({ out: 54 }, { out: 53 })).toEqual([]);
    expect(ids({ out: 2 }, { out: -75, x: 9, vx: 0 })).toEqual(['back']);
    expect(ids({ out: -1 }, {})).toEqual([]);
    expect(ids({}, { tip: 66 })).toEqual(['tip']);
    expect(ids({ tip: 66 }, { tip: 65 })).toEqual([]);
    const land = (vz: number) => soundsBetween(put(base, 0, { boost: boost({ z: 0.1, vz }) }), base);
    expect(land(-2)).toEqual([{ id: 'land', level: 0.5, pan: 0 }]);
    expect(land(-9)[0]!.level).toBe(1);
    expect(land(-0.5)).toEqual([]);
  });

  it('a sudden change of speed is a knock: against a wall, or against a car if one is that near; driving is not', () => {
    const slower = (d: number) => ({ vx: me.vx - d * Math.cos(me.h), vy: me.vy - d * Math.sin(me.h) });
    expect(ids({}, slower(KNOCK + 0.05))).toEqual(['bump']);
    expect(ids({}, slower(KNOCK - 0.05))).toEqual([]);
    expect(soundsBetween(base, put(base, 0, slower(2)))[0]!.level).toBeCloseTo(0.5, 6);
    const beside = put(base, 1, { x: me.x + 0.33, y: me.y });
    expect(ids({}, slower(1), 0, beside)).toEqual(['clack']);
    // A gust, tape or a rocket has a sound of its own.
    expect(ids({}, { ...slower(2), boost: boost({ gust: 18 }) })).toEqual([]);
  });

  it('laps and the finish, not the first crossing of the line and nobody else’s', () => {
    expect(ids({ lap: 0 }, { lap: 1 })).toEqual([]);
    expect(ids({ lap: 1 }, { lap: 2 })).toEqual(['lap']);
    expect(ids({ lap: 3 }, { lap: 4 })).toEqual(['finish']);
    expect(ids({ lap: 4 }, { lap: 5 })).toEqual(['lap']);
    expect(ids({ lap: 1 }, { lap: 2 }, 1)).toEqual([]);
  });

  it('others are quieter with the distance, on their side, and silent far away', () => {
    const front = { x: Math.cos(me.h), y: Math.sin(me.h) };
    const place = (ahead: number, left: number) => heard(me, me.x + front.x * ahead - front.y * left, me.y + front.y * ahead + front.x * left);
    expect(place(0, 0)).toEqual({ level: 1, pan: 0 });
    expect(place(1.6, 0).level).toBeCloseTo(0.25, 6);
    expect(place(3, 0).level).toBeLessThan(place(2, 0).level);
    expect(place(2, 0).pan).toBeCloseTo(0, 6);
    expect(place(0, 1).pan).toBeLessThan(-0.3);
    expect(place(0, -1).pan).toBeCloseTo(-place(0, 1).pan, 6);
    expect(Math.abs(place(0, 50).pan)).toBeLessThanOrEqual(0.8);
    const near = put(base, 1, { x: me.x + front.x, y: me.y + front.y });
    const hit = { boost: boost({ spin: 45 }) };
    expect(soundsBetween(near, put(near, 1, hit))).toEqual([{ id: 'hit', level: expect.closeTo(1 / (1 + 3 / 1.6 ** 2), 6), pan: expect.closeTo(0, 6) }]);
    expect(soundsBetween(base, put(base, 1, hit))).toEqual([]);
  });

  it('a drive without touching anything makes no knocks, on any track (first second after the start)', () => {
    for (const track of RACE_TRACK_IDS) {
      let s: RaceState = { ...newRace({ seed: 1, track, mode: 'time' }), phase: 'running' };
      for (let i = 0; i < 40; i++) {
        const next = step(s, { ...NO_INPUT, throttle: 1 });
        expect(soundsBetween(s, next), `${track} ${i}`).toEqual([]);
        s = next;
      }
    }
  });
});

describe('motors, tyres and ground', () => {
  const move = (v: number, o: Partial<CarState> = {}, side = 0): Partial<CarState> => ({ vx: v * Math.cos(me.h) - side * Math.sin(me.h), vy: v * Math.sin(me.h) + side * Math.cos(me.h), ...o });
  const now = (a: Partial<CarState>, b: Partial<CarState> = a, s = base) => frameOf(put(s, 0, a), put(s, 0, b));

  it('a motor turns with the speed, works when the car gets faster and rests when it lies there', () => {
    const top = carSpec('buggy').topSpeed;
    expect(now(move(0)).motors[0]).toEqual({ rev: 0, load: 0, level: 1, pan: 0 });
    // Driving off it pulls, holding a speed takes a little less than half.
    expect(now(move(0), move(0.12)).motors[0]!.load).toBeGreaterThan(0.9);
    expect(now(move(3)).motors[0]!.load).toBeCloseTo(0.45, 6);
    // On the grid, waiting for the start, no electric motor is heard.
    const grid = startCountdown(newRace({ seed: 1 }));
    expect(frameOf(grid, grid).motors.every((m) => m.level === 0)).toBe(true);
    expect(now(move(top)).motors[0]!.rev).toBeCloseTo(1, 6);
    expect(now(move(-top / 2)).motors[0]!.rev).toBeCloseTo(0.5, 6);
    expect(now(move(3), move(3.1)).motors[0]!.load).toBe(1);
    expect(now(move(3), move(2.9)).motors[0]!.load).toBe(0);
    expect(now(move(3, { boost: boost({ turbo: 9 }) })).motors[0]!.rev).toBeGreaterThan(now(move(3)).motors[0]!.rev);
    expect(now(move(3, { boost: boost({ z: 0.2 }) })).motors[0]!.rev).toBeGreaterThan(now(move(3)).motors[0]!.rev);
    for (const o of [{ out: 20 }, { tip: 20 }]) expect(now(move(3, o)).motors[0]).toMatchObject({ load: 0, level: 0 });
    expect(now(move(3)).motors).toHaveLength(2);
    expect(now(move(3)).motors[1]!.level).toBeLessThan(0.1);
  });

  it('the ground is heard under rolling wheels only, tyres squeal when sliding on hard ground', () => {
    expect(now(move(0)).roll.level).toBe(0);
    expect(now(move(6)).roll.level).toBeCloseTo(GROUND_SOUND.floor[0], 6);
    expect(now(move(3)).roll.level).toBeLessThan(now(move(5)).roll.level);
    expect(now(move(3)).roll.hz).toBeLessThan(now(move(5)).roll.hz);
    expect(now(move(5, { boost: boost({ z: 0.2 }) }, 3))).toMatchObject({ roll: { level: 0 }, skid: 0 });
    expect(now(move(5)).skid).toBe(0);
    expect(now(move(5, {}, 0.6)).skid).toBe(0);
    expect(now(move(5, {}, 2)).skid).toBeCloseTo(1.3 / 2.5, 6);
    expect(now(move(5, {}, -2)).skid).toBeCloseTo(1.3 / 2.5, 6);
    // Sand does not squeal, it gets louder.
    const id = 'building-site-3';
    const beach = trackById(id);
    const i = beach.centre.findIndex(([x, y], k) => k > 20 && beach.height[k] === 0 && surfaceAt(beach, x, y) === 'sand');
    const sand = put({ ...running(), track: id }, 0, at(id, i, 0, 4));
    const h = sand.cars[0]!.h;
    const slide = put(sand, 0, { vx: 4 * Math.cos(h) - 2 * Math.sin(h), vy: 4 * Math.sin(h) + 2 * Math.cos(h) });
    expect(frameOf(slide, slide).skid).toBe(0);
    expect(frameOf(slide, slide).roll.level).toBeGreaterThan(frameOf(sand, sand).roll.level * 1.2);
  });

  it('every number stays in its range, whatever the race does (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom(...RACE_TRACK_IDS), fc.nat(1000), fc.array(fc.constantFrom(-1, 0, 1), { minLength: 5, maxLength: 5 }), (track, seed, turns) => {
        let s: RaceState = { ...newRace({ seed, track, opponents: 3, pickups: 'random' }), phase: 'running' };
        for (const steer of turns)
          for (let i = 0; i < 20; i++) {
            const next = step(s, { steer, throttle: 1, brake: 0, boost: true });
            const f = frameOf(s, next);
            for (const v of [...f.motors.flatMap((m) => [m.load, m.level, Math.abs(m.pan)]), f.skid]) expect(v >= 0 && v <= 1).toBe(true);
            for (const m of f.motors) expect(m.rev >= 0 && m.rev < 2).toBe(true);
            expect(f.roll.level >= 0 && f.roll.level <= 1.5 && f.roll.hz > 100).toBe(true);
            for (const x of soundsBetween(s, next)) expect(x.level > 0 && x.level <= 1 && Math.abs(x.pan) <= 0.8, x.id).toBe(true);
            s = next;
          }
      }),
      { numRuns: 25 }
    );
  });
});

describe('the sounds themselves', () => {
  const fine = (name: string, layers: readonly Layer[], longest: number) => {
    expect(layers.length, name).toBeGreaterThan(0);
    for (const l of layers) {
      // Glides need frequencies above 0 that a phone and an ear can do something with.
      for (const hz of [l.from, l.to]) expect(hz >= 45 && hz <= 6000, `${name} ${hz}`).toBe(true);
      expect(l.gain > 0 && l.gain <= 2, name).toBe(true);
      expect((l.at ?? 0) + l.time, name).toBeLessThanOrEqual(longest);
      expect((l.attack ?? 0) < l.time, name).toBe(true);
    }
  };
  it('are short and well-formed; every place has its own ambience', () => {
    for (const [id, layers] of Object.entries(SOUNDS)) fine(id, layers, 1.3);
    for (const id of RACE_TRACK_IDS) {
      const a = AMBIENCE[environmentOf(id).id]!;
      expect(a, id).toBeDefined();
      for (const l of a.now) fine(id, l, 3.5);
      expect(a.every[0] > 0 && a.every[1] >= a.every[0], id).toBe(true);
      expect(a.echo >= 0 && a.echo < 0.5 && a.bed.gain <= 0.05, id).toBe(true);
    }
    expect(new Set(Object.values(AMBIENCE).map((a) => JSON.stringify(a.now))).size).toBe(RACE_TRACK_IDS.length);
    expect(Object.keys(GROUND_SOUND).sort()).toEqual(Object.keys(SURFACES).sort());
  });
});
