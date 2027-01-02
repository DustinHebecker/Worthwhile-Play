import { existsSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CAR_IDS, carSpec } from '../src/cars';
import { footing, groundFor, onWide, PARTS, SLOTS, STANDARD_MODS, tunedSpec, type Mods, type TunedSpec } from '../src/garage';
import { collideCars, moveAll, NO_INPUT, type CarBody } from '../src/physics';
import { COUNTDOWN_TICKS, isValidState, newRace, readMods, specOf, startCountdown, step, trackById, type RaceState } from '../src/rules';
import { SURFACES, type SurfaceId, type SurfaceSpec } from '../src/track';

const FULL = { ...NO_INPUT, throttle: 1 };
const with_ = (mods: Partial<Mods>): Mods => ({ ...STANDARD_MODS, ...mods });
const modsArb = fc.record({ tyres: fc.constantFrom(...PARTS.tyres), gearing: fc.constantFrom(...PARTS.gearing), weight: fc.constantFrom(...PARTS.weight) });

describe('parts', () => {
  it('every car has its long balance suite', () => {
    for (const id of CAR_IDS) expect(existsSync(new URL(`./garage-${id}.slow.test.ts`, import.meta.url)), id).toBe(true);
  });

  it('standard parts leave every car exactly as built', () => {
    for (const id of CAR_IDS) {
      expect(tunedSpec(id)).toMatchObject(carSpec(id));
      expect(tunedSpec(id).mass).toBe(1);
      for (const s of Object.keys(SURFACES) as SurfaceId[]) expect(groundFor(tunedSpec(id), s)).toEqual(SURFACES[s]);
    }
  });

  it('a plain car feels the ground as it is', () => {
    expect(groundFor(carSpec('buggy'), 'sand')).toBe(SURFACES.sand);
  });

  it('every option gives something up for what it gains', () => {
    for (const id of CAR_IDS) {
      const base = tunedSpec(id);
      const spec = (m: Partial<Mods>) => tunedSpec(id, with_(m));
      const grip = (m: Partial<Mods>, s: SurfaceId) => groundFor(spec(m), s).grip;
      expect(grip({ tyres: 'road' }, 'floor')).toBeGreaterThan(SURFACES.floor.grip);
      expect(grip({ tyres: 'road' }, 'grass')).toBeLessThan(SURFACES.grass.grip);
      expect(grip({ tyres: 'offroad' }, 'floor')).toBeLessThan(SURFACES.floor.grip);
      expect(grip({ tyres: 'offroad' }, 'grass')).toBeGreaterThan(SURFACES.grass.grip);
      // A puddle is as slippery for all.
      for (const tyres of PARTS.tyres) expect(grip({ tyres }, 'water')).toBe(SURFACES.water.grip);
      expect(spec({ gearing: 'short' }).accel).toBeGreaterThan(base.accel);
      expect(spec({ gearing: 'short' }).topSpeed).toBeLessThan(base.topSpeed);
      expect(spec({ gearing: 'long' }).accel).toBeLessThan(base.accel);
      expect(spec({ gearing: 'long' }).topSpeed).toBeGreaterThan(base.topSpeed);
      expect(spec({ weight: 'light' }).steerResponse).toBeGreaterThan(base.steerResponse);
      expect(spec({ weight: 'light' }).grip).toBeLessThan(base.grip);
      expect(spec({ weight: 'heavy' }).grip).toBeGreaterThan(base.grip);
      expect(spec({ weight: 'heavy' }).accel).toBeLessThan(base.accel);
      expect(spec({ weight: 'light' }).mass).toBeLessThan(1);
      expect(spec({ weight: 'heavy' }).mass).toBeGreaterThan(1);
    }
  });

  it('off-road tyres are quicker on loose ground, never beyond the speed on a floor', () => {
    const off = tunedSpec('buggy', with_({ tyres: 'offroad' }));
    for (const s of Object.keys(SURFACES) as SurfaceId[]) {
      expect(groundFor(off, s).speed).toBeGreaterThanOrEqual(SURFACES[s].speed);
      expect(groundFor(off, s).speed).toBeLessThanOrEqual(1);
    }
    expect(groundFor(off, 'mud').speed).toBeGreaterThan(SURFACES.mud.speed);
  });
});

describe('uneven ground out on the land', () => {
  const speed = (spec: Parameters<typeof footing>[0], s: SurfaceSpec) => footing(spec, s).speed;
  const rough: SurfaceSpec = { ...SURFACES.grass, speed: 0.8, rough: 0.3 };

  it('suits the truck and not the low racer, the others feel it as it is; a floor is the same for all', () => {
    expect(speed(carSpec('truck'), rough)).toBeCloseTo(0.8 * 1.065, 9);
    expect(speed(carSpec('racer'), rough)).toBeCloseTo(0.8 * 0.95, 9);
    for (const id of CAR_IDS) {
      if (id !== 'truck' && id !== 'racer') expect(speed(carSpec(id), rough)).toBe(0.8);
      const floor = { ...rough, rough: 0 };
      expect(footing(carSpec(id), floor)).toBe(floor);
      // Only the speed changes, and never to more than on a floor.
      expect(footing(carSpec(id), rough)).toEqual({ ...rough, speed: speed(carSpec(id), rough) });
      expect(speed(carSpec(id), { ...rough, speed: 1 })).toBeLessThanOrEqual(1);
    }
    expect(speed(carSpec('truck'), { ...rough, speed: 1 })).toBe(1);
  });

  it('gives the truck only half of it on tyres that are slow on loose ground; the racer stays as slow on any', () => {
    const on = (id: 'truck' | 'racer', looseSpeed: number) => speed({ ...carSpec(id), looseSpeed }, rough);
    expect(on('truck', 0.9)).toBeCloseTo(0.8 * 1.0325, 9);
    expect(on('truck', 1)).toBeCloseTo(0.8 * 1.065, 9);
    expect(on('truck', 1.1)).toBeCloseTo(0.8 * 1.065, 9);
    expect(on('racer', 0.9)).toBeCloseTo(0.8 * 0.95, 9);
  });

  it('counts for a surface only out on the land', () => {
    expect(SURFACES.grass.rough).toBeGreaterThan(0);
    expect(groundFor(carSpec('racer'), 'grass')).toBe(SURFACES.grass);
    expect(groundFor(carSpec('racer'), 'grass', true)).toEqual(footing(carSpec('racer'), SURFACES.grass));
    expect(groundFor(carSpec('racer'), 'grass', true).speed).toBeLessThan(SURFACES.grass.speed);
  });
});

describe('contact between cars of different weight', () => {
  const body = (o: Partial<CarBody>): CarBody => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, ...o });
  const mass = fc.double({ min: 0.5, max: 2, noNaN: true });
  const speed = fc.double({ min: -8, max: 8, noNaN: true });

  it('conserves momentum, never gains energy and leaves the cars just touching', () => {
    fc.assert(
      fc.property(mass, mass, speed, speed, speed, speed, fc.double({ min: 0, max: 6.28, noNaN: true }), (ma, mb, avx, avy, bvx, bvy, dir) => {
        const a = body({ vx: avx, vy: avy });
        const b = body({ x: 0.2 * Math.cos(dir), y: 0.2 * Math.sin(dir), vx: bvx, vy: bvy });
        const energy = () => ma * (a.vx ** 2 + a.vy ** 2) + mb * (b.vx ** 2 + b.vy ** 2);
        const before = energy();
        const centre = ma * a.x + mb * b.x;
        expect(collideCars(a, 0.15, b, 0.15, ma, mb)).toBe(true);
        expect(ma * a.vx + mb * b.vx).toBeCloseTo(ma * avx + mb * bvx, 9);
        expect(ma * a.vy + mb * b.vy).toBeCloseTo(ma * avy + mb * bvy, 9);
        expect(energy()).toBeLessThanOrEqual(before + 1e-9);
        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(0.3, 9);
        expect(ma * a.x + mb * b.x).toBeCloseTo(centre, 9);
      })
    );
  });

  it('exchanges only the part of the speed along the line between the centres, whatever its direction', () => {
    // The line between the centres points 3:4; the closing speed is (1, 0) · (0.6, 0.8) − (0, −1) · (0.6, 0.8) = 1.4.
    const a = body({ vx: 1 });
    const b = body({ x: 0.12, y: 0.16, vy: -1 });
    collideCars(a, 0.15, b, 0.15, 1, 3);
    const j = 1.3 * 1.4;
    expect([a.vx, a.vy]).toEqual([expect.closeTo(1 - j * 0.75 * 0.6, 12), expect.closeTo(-j * 0.75 * 0.8, 12)]);
    expect([b.vx, b.vy]).toEqual([expect.closeTo(j * 0.25 * 0.6, 12), expect.closeTo(-1 + j * 0.25 * 0.8, 12)]);
  });

  it('a car in the air passes over another, whichever of the two it is', () => {
    for (const ghost of [[true, false], [false, true]]) {
      const cars = [body({}), body({ x: 0.1 })];
      moveAll(cars, [0.15, 0.15], [], 1 / 60, ghost);
      expect(cars.map((c) => c.x)).toEqual([0, 0.1]);
    }
    const touching = [body({}), body({ x: 0.1 })];
    moveAll(touching, [0.15, 0.15], [], 1 / 60, [false, false]);
    expect(touching[1]!.x - touching[0]!.x).toBeCloseTo(0.3, 12);
  });

  it('the lighter car gives way more', () => {
    const light = body({ vx: 2 });
    const heavy = body({ x: 0.2, vx: -2 });
    collideCars(light, 0.15, heavy, 0.15, 0.65, 1.6);
    expect(Math.abs(light.vx - 2)).toBeGreaterThan(Math.abs(heavy.vx + 2));
    expect(-light.x).toBeGreaterThan(heavy.x - 0.2);
  });

  it('in a race, the fitted weight counts: a car driven into from behind is pushed less when heavy', () => {
    const shoved = (weight: Mods['weight']) => {
      let r = startCountdown(newRace({ seed: 1, opponents: 1, pickups: 'off', mods: { weight } }));
      for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
      const [me, other] = r.cars as [RaceState['cars'][number], RaceState['cars'][number]];
      const cars = [me, { ...other, x: me.x - 0.25 * Math.cos(me.h), y: me.y - 0.25 * Math.sin(me.h), h: me.h, vx: 4 * Math.cos(me.h), vy: 4 * Math.sin(me.h) }];
      const n = step({ ...r, cars }, NO_INPUT).cars[0]!;
      return Math.hypot(n.vx, n.vy);
    };
    expect(shoved('heavy')).toBeLessThan(shoved('standard'));
    expect(shoved('standard')).toBeLessThan(shoved('light'));
  });
});

describe('a race with parts', () => {
  it('fits them to the player only; computer cars run standard parts', () => {
    const mods = with_({ tyres: 'offroad', gearing: 'short', weight: 'heavy' });
    const r = newRace({ seed: 3, car: 'truck', opponents: 3, mods });
    expect(r.mods).toEqual(mods);
    // A makeshift track is driven a little slower, by everyone alike.
    const { pace } = trackById(r.track);
    const here = (s: TunedSpec) => ({ ...s, topSpeed: s.topSpeed * pace });
    expect(pace).toBeLessThan(1);
    expect(specOf(r, 0)).toEqual(here(tunedSpec('truck', mods)));
    for (const i of [1, 2, 3]) expect(specOf(r, i)).toEqual(here(tunedSpec(r.cars[i]!.car)));
    expect(specOf({ ...r, track: 'kids-room-1' }, 0)).toEqual(tunedSpec('truck', mods));
  });

  it('drives with them: short gearing is ahead after a second from standstill', () => {
    const gone = (gearing: Mods['gearing']) => {
      let r = startCountdown(newRace({ seed: 1, mode: 'time', mods: { gearing } }));
      for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
      const x = r.cars[0]!.x;
      const y = r.cars[0]!.y;
      for (let i = 0; i < 40; i++) r = step(r, FULL);
      return Math.hypot(r.cars[0]!.x - x, r.cars[0]!.y - y);
    };
    expect(gone('short')).toBeGreaterThan(gone('standard'));
    expect(gone('standard')).toBeGreaterThan(gone('long'));
  });

  it('unknown or missing parts become standard', () => {
    expect(readMods(undefined)).toEqual(STANDARD_MODS);
    expect(readMods({ tyres: 'spikes', gearing: 7, weight: 'light' })).toEqual(with_({ weight: 'light' }));
    expect(newRace({ seed: 1 }).mods).toEqual(STANDARD_MODS);
  });

  it('a state is valid with every combination and with nothing else', () => {
    fc.assert(
      fc.property(modsArb, fc.constantFrom(...SLOTS), fc.anything(), (mods, slot, junk) => {
        const r = newRace({ seed: 1, mods });
        expect(isValidState(r)).toBe(true);
        fc.pre(!(PARTS[slot] as readonly unknown[]).includes(junk));
        expect(isValidState({ ...r, mods: { ...mods, [slot]: junk } })).toBe(false);
      })
    );
    const { mods: _m, ...none } = newRace({ seed: 1 });
    for (const bad of [none, { ...none, mods: null }, { ...none, mods: [] }, { ...none, mods: 'standard' }]) expect(isValidState(bad)).toBe(false);
  });
});

describe('wide places', () => {
  const loose: SurfaceSpec = { ...SURFACES.grass, speed: 0.8, rough: 0.3 };
  const even: SurfaceSpec = { ...SURFACES.floor, speed: 1, rough: 0 };
  const on = (mods: Partial<Mods>, s: SurfaceSpec, isLoose?: boolean) => onWide(tunedSpec('buggy', with_(mods)), s, isLoose).speed;

  it('take a little from what wins on each of them: long gears and tyres for loose ground', () => {
    expect([on({}, loose), on({}, even)]).toEqual([0.8, 1]);
    for (const s of [loose, even]) {
      expect(on({ gearing: 'short' }, s)).toBeCloseTo(s.speed * 1.014, 9);
      expect(on({ gearing: 'long' }, s)).toBeCloseTo(s.speed * 0.99, 9);
      expect(on({ weight: 'light' }, s)).toBeCloseTo(s.speed * 0.997, 9);
      expect(on({ weight: 'heavy', gearing: 'long' }, s)).toBeCloseTo(s.speed * 1.002 * 0.99, 9);
    }
    expect(on({ tyres: 'offroad' }, loose)).toBeCloseTo(0.8 * 0.962, 9);
    expect(on({ tyres: 'road' }, loose)).toBeCloseTo(0.8 * 1.025, 9);
    // On an even floor tyres are what they are, unless it is said to be loose (dust).
    expect([on({ tyres: 'offroad' }, even), on({ tyres: 'road' }, even)]).toEqual([1, 1]);
    expect(on({ tyres: 'offroad' }, even, true)).toBeCloseTo(0.962, 9);
    expect(on({ tyres: 'road' }, even, true)).toBe(1);
    // The truck's are fat from the start: half of it.
    const truck = (tyres: Mods['tyres']) => onWide(tunedSpec('truck', with_({ tyres })), loose).speed;
    expect([truck('standard'), truck('offroad'), truck('road')].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([0.8, 0.7848, 0.81]);
    // Nothing else of the ground changes, and a plain car feels it as it is.
    expect(onWide(tunedSpec('buggy', with_({ tyres: 'offroad' })), loose)).toEqual({ ...loose, speed: 0.8 * 0.962 });
    expect(onWide(carSpec('buggy'), loose)).toBe(loose);
  });

  it('only count where the track says so', () => {
    const spec = tunedSpec('buggy', with_({ tyres: 'offroad', gearing: 'short' }));
    for (const id of ['grass', 'dust', 'floor'] as const) {
      const own = groundFor(spec, id, true);
      expect(groundFor(spec, id, true, true).speed).toBeCloseTo(own.speed * (id === 'floor' ? 1 : 0.962) * 1.014, 9);
      expect(groundFor(spec, id, true, true).grip).toBe(own.grip);
    }
    for (const id of ['grass', 'dust', 'floor'] as const) expect(groundFor(tunedSpec('truck'), id, true, true)).toEqual(groundFor(tunedSpec('truck'), id, true));
  });

  it('a car beside the road feels it, too, on the newer layouts alone', () => {
    // The same lawn twice: as it is today, and as an older layout would take it.
    const after = (mods: Partial<Mods>, slides: boolean) => {
      const track = trackById('garden-6');
      const was = track.slides;
      (track as { slides?: boolean }).slides = slides;
      try {
        const k = 400;
        const [c, g, h] = [track.centre[k]!, track.tangent[k]!, track.half[k]! + 1.2];
        let r: RaceState = startCountdown(newRace({ seed: 1, track: 'garden-6', car: 'buggy', laps: 3, mode: 'time', mods: with_(mods) }));
        for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
        r = { ...r, cars: r.cars.map((o) => ({ ...o, x: c[0] - g[1] * h, y: c[1] + g[0] * h, h: Math.atan2(g[1], g[0]), vx: g[0] * 6, vy: g[1] * 6, lap: 1, nextGate: track.gateSample.findIndex((s) => s > k) })) };
        for (let i = 0; i < 20; i++) r = step(r, FULL);
        return Math.hypot(r.cars[0]!.vx, r.cars[0]!.vy);
      } finally {
        (track as { slides?: boolean | undefined }).slides = was;
      }
    };
    expect(after({ tyres: 'offroad' }, true)).toBeLessThan(after({ tyres: 'offroad' }, false));
    expect(after({ gearing: 'short' }, true)).toBeGreaterThan(after({ gearing: 'short' }, false));
    expect(after({}, true)).toBe(after({}, false));
  });
});
