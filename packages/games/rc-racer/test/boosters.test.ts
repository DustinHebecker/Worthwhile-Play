import { beforeEach, describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { curvatureAt, wantsBoost } from '../src/ai';
import {
  applyHit,
  blow,
  BOOSTERS,
  BUMPER_TICKS,
  type CarBoost,
  crossOil,
  driveMods,
  FAN_PUSH,
  FAN_RADIUS,
  FAN_TICKS,
  HIT_KEEP,
  moveRocket,
  NO_BOOST,
  OIL_RADIUS,
  OIL_TICKS,
  onOil,
  PAD_RADIUS,
  PAD_RESPAWN,
  padPositions,
  type Rocket,
  ROCKET_SPEED,
  ROCKET_TICKS,
  rocketHits,
  SLICK_GRIP,
  spiked,
  SPIKES_GRIP,
  SPIKES_TICKS,
  SPIN_RATE,
  SPIN_TICKS,
  SPRING_VZ,
  STUCK_KEEP,
  STUCK_TICKS,
  STUCK_TOP,
  tickBoost,
  TIMED,
  TURBO_TICKS,
  TURBO_TOP,
  useBooster
} from '../src/boosters';
import { carSpec } from '../src/cars';
import { DEFAULT_SURFACE, drive, DT, NO_INPUT, type CarBody } from '../src/physics';
import { COUNTDOWN_TICKS, isValidState, migrateState, newRace, startCountdown, step, trackById, type CarState, type RaceOptions, type RaceState } from '../src/rules';
import { surfaceAt, type CompiledTrack, type Segment } from '../src/track';

/** A plain track without levels or gaps, so that only the boosters matter. */
const HERE = 'kids-room-2';
const raceHere = (o: RaceOptions): RaceState => {
  const s = newRace(o);
  return { ...s, track: HERE, pads: s.pads.length ? trackById(HERE).pads.map(() => 0) : [] };
};
const body = (o: Partial<CarBody>): CarBody => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, ...o });
const boost = (o: Partial<CarBoost>): CarBoost => ({ ...NO_BOOST, ...o });
const buggy = carSpec('buggy');
const toGo = (s: RaceState): RaceState => {
  let r = startCountdown(s);
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  return r;
};
const withCar = (s: RaceState, i: number, patch: Partial<CarState>): RaceState => ({ ...s, cars: s.cars.map((c, k) => (k === i ? { ...c, ...patch } : c)) });

describe('booster effects', () => {
  it('turbo raises thrust and top speed for its duration; oil cuts grip', () => {
    expect(driveMods(NO_BOOST)).toEqual({});
    expect(driveMods(boost({ turbo: 5 }))).toEqual({ thrust: 7, top: TURBO_TOP });
    expect(driveMods(boost({ slick: 1 }))).toEqual({ grip: SLICK_GRIP });
    const normal = body({ vx: buggy.topSpeed });
    const boosted = body({ vx: buggy.topSpeed });
    for (let i = 0; i < 60; i++) {
      drive(normal, buggy, { steer: 0, throttle: 1, brake: 0 }, DEFAULT_SURFACE, DT);
      drive(boosted, buggy, { steer: 0, throttle: 1, brake: 0 }, DEFAULT_SURFACE, DT, driveMods(boost({ turbo: 60 })));
    }
    expect(normal.vx).toBeLessThanOrEqual(buggy.topSpeed + 1e-9);
    expect(boosted.vx).toBeGreaterThan(buggy.topSpeed * 1.15);
    expect(boosted.vx).toBeLessThanOrEqual(buggy.topSpeed * TURBO_TOP + 1e-9);
    const grippy = body({ vy: 2 });
    const slick = body({ vy: 2 });
    drive(grippy, buggy, NO_INPUT, DEFAULT_SURFACE, DT);
    drive(slick, buggy, NO_INPUT, DEFAULT_SURFACE, DT, driveMods(boost({ slick: 10 })));
    expect(slick.vy).toBeGreaterThan(grippy.vy);
  });

  it('spring: a jump of about 0.25 m and 0.45 s, landing back on the ground; timers count down to 0', () => {
    let b = useBooster(body({}), buggy, boost({ held: 'spring' }), 0).boost;
    expect(b.held).toBeNull();
    let top = 0;
    let air = 0;
    while (b.z > 0 && air < 200) {
      b = tickBoost(b, DT);
      top = Math.max(top, b.z);
      air++;
    }
    expect(top).toBeCloseTo((SPRING_VZ * SPRING_VZ) / (2 * 9.81), 1);
    expect(air).toBeGreaterThan(24);
    expect(air).toBeLessThan(30);
    expect([b.z, b.vz]).toEqual([0, 0]);
    const t = tickBoost(boost({ turbo: 1, slick: 1, spin: 1 }), DT);
    expect([t.turbo, t.slick, t.spin]).toEqual([0, 0, 0]);
    expect(tickBoost(t, DT)).toEqual(t);
  });

  it('use: turbo starts, spring only from the ground, oil lands behind, rocket leaves ahead at speed; nothing while spinning', () => {
    const car = body({ x: 1, y: 2, h: Math.PI / 2, vy: 3 });
    expect(useBooster(car, buggy, boost({ held: 'turbo' }), 0).boost.turbo).toBe(TURBO_TICKS);
    expect(useBooster(car, buggy, boost({ held: 'spring', z: 0.1, vz: 1 }), 0).boost.held).toBe('spring');
    const oil = useBooster(car, buggy, boost({ held: 'oil' }), 0).oil!;
    expect(oil.x).toBeCloseTo(1, 9);
    expect(oil.y).toBeLessThan(2 - buggy.radius - OIL_RADIUS);
    expect(oil.t).toBe(OIL_TICKS);
    const rocket = useBooster(car, buggy, boost({ held: 'rocket' }), 2).rocket!;
    expect([rocket.x, rocket.y]).toEqual([1, 2]);
    expect(rocket.vy).toBeCloseTo(ROCKET_SPEED + 3, 9);
    expect(rocket.owner).toBe(2);
    expect(useBooster(car, buggy, boost({ held: 'rocket', spin: 3 }), 0)).toEqual({ boost: boost({ held: 'rocket', spin: 3 }) });
    expect(useBooster(car, buggy, NO_BOOST, 0)).toEqual({ boost: NO_BOOST });
  });
});

describe('rockets', () => {
  const wallAt = (x: number): Segment => ({ ax: x, ay: -10, bx: x, by: 10 });
  const rocket = (o: Partial<Rocket>): Rocket => ({ x: 0, y: 0, vx: ROCKET_SPEED, vy: 0, t: ROCKET_TICKS, owner: 0, bounced: false, ...o });

  it('fly straight, bounce off the first wall and break at the second; expire after their time', () => {
    let r: Rocket | null = rocket({});
    r = moveRocket(r, [wallAt(5)], DT)!;
    expect(r.x).toBeCloseTo(ROCKET_SPEED * DT, 9);
    for (let i = 0; i < 40 && r && !r.bounced; i++) r = moveRocket(r, [wallAt(1)], DT);
    expect(r!.bounced).toBe(true);
    expect(r!.vx).toBeLessThan(0);
    expect(r!.x).toBeLessThan(1);
    let s: Rocket | null = r;
    for (let i = 0; i < 40 && s; i++) s = moveRocket(s, [wallAt(1), wallAt(-1)], DT);
    expect(s).toBeNull();
    expect(moveRocket(rocket({ t: 1 }), [], DT)).toBeNull();
  });

  it('never pass through a wall, however fast (property)', () => {
    fc.assert(
      fc.property(fc.double({ min: 5, max: 60, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true }), (v, a) => {
        let r: Rocket | null = rocket({ vx: v * Math.cos(a), vy: v * Math.sin(a) });
        for (let i = 0; i < 30 && r; i++) {
          r = moveRocket(r, [wallAt(1)], DT);
          if (r) expect(r.x).toBeLessThan(1);
        }
      })
    );
  });

  it('hit a car on the ground in their way, but not their own car at launch, cars in the air or spinning cars', () => {
    const r = rocket({ x: 1, t: ROCKET_TICKS - 5, owner: 1 });
    const car = body({ x: 1.1 });
    expect(rocketHits(r, car, 0.15, NO_BOOST, 0)).toBe(true);
    expect(rocketHits(r, car, 0.15, NO_BOOST, 1)).toBe(false);
    expect(rocketHits({ ...r, t: ROCKET_TICKS - 40 }, car, 0.15, NO_BOOST, 1)).toBe(true);
    expect(rocketHits(r, car, 0.15, boost({ z: 0.1 }), 0)).toBe(false);
    expect(rocketHits(r, car, 0.15, boost({ spin: 3 }), 0)).toBe(false);
    expect(rocketHits(r, body({ x: 1.3 }), 0.15, NO_BOOST, 0)).toBe(false);
  });

  it('a hit spins the car and leaves it 30 % of its speed', () => {
    const car = body({ vx: 5, vy: 1 });
    const b = applyHit(car, boost({ turbo: 50 }));
    expect([car.vx, car.vy]).toEqual([5 * HIT_KEEP, 1 * HIT_KEEP]);
    expect([b.spin, b.turbo]).toEqual([SPIN_TICKS, 0]);
    expect(car.w).toBeGreaterThan(5);
  });

  it('oil catches cars on the ground near its centre only', () => {
    const o = { x: 0, y: 0, t: 10 };
    expect(onOil(body({ x: 0.2 }), 0.15, NO_BOOST, o)).toBe(true);
    expect(onOil(body({ x: 0.4 }), 0.15, NO_BOOST, o)).toBe(false);
    expect(onOil(body({ x: 0.1 }), 0.15, boost({ z: 0.05 }), o)).toBe(false);
  });
});

describe('pads in a race', () => {
  let track: CompiledTrack;
  // Not while the file loads: else mutation testing runs every test for every change in track.ts.
  beforeEach(() => {
    track = trackById(HERE);
  });

  it('lie on the road, fully inside the barriers', () => {
    expect(track.pads.length).toBeGreaterThan(0);
    padPositions(track, track.pads).forEach((p, k) => {
      expect(Math.abs(track.pads[k]!.offset) + PAD_RADIUS).toBeLessThanOrEqual(track.width / 2);
      expect(Number.isFinite(p[0]) && Number.isFinite(p[1])).toBe(true);
    });
    // Each row offers different boosters.
    const rows = new Map<number, Set<string>>();
    for (const p of track.pads) rows.set(p.sample, (rows.get(p.sample) ?? new Set()).add(p.kind));
    for (const kinds of rows.values()) expect(kinds.size).toBe(3);
  });

  it('give the shown booster to a car that drives over them, then refill after a while', () => {
    const s = toGo(raceHere({ seed: 1, opponents: 1 }));
    const [px, py] = padPositions(track, track.pads)[0]!;
    let r = withCar(s, 0, { x: px - 0.05, y: py, h: 0, vx: 2, vy: 0 });
    r = withCar(r, 1, { x: px - 3, y: py - 0.3 });
    r = step(r, NO_INPUT);
    expect(r.cars[0]!.boost.held).toBe(track.pads[0]!.kind);
    expect(r.pads[0]).toBe(PAD_RESPAWN);
    // A car that already holds a booster leaves the next pad alone.
    let t = withCar(r, 0, { x: px, y: py, vx: 0 });
    t = { ...t, pads: t.pads.map(() => 0) };
    const again = step(t, NO_INPUT);
    expect(again.cars[0]!.boost.held).toBe(track.pads[0]!.kind);
    expect(again.pads[0]).toBe(0);
    // Refill.
    let u = r;
    for (let i = 0; i < PAD_RESPAWN; i++) u = { ...u, pads: u.pads.map((p) => Math.max(0, p - 1)) };
    expect(u.pads[0]).toBe(0);
  });

  it('random mode: the drawn booster comes from the seed, with equal odds for every car (an eighth each)', () => {
    const counts = new Map<string, number>(BOOSTERS.map((b) => [b, 0]));
    const [px, py] = padPositions(track, track.pads)[4]!;
    for (let seed = 0; seed < 800; seed++) {
      const s = toGo(raceHere({ seed, opponents: 1, pickups: 'random' }));
      // Seat each car on the pad in turn: car index must not matter.
      const who = seed % 2;
      let r = withCar(s, who, { x: px, y: py, vx: 0, vy: 0 });
      r = withCar(r, 1 - who, { x: px - 3, y: py });
      const after = step(r, NO_INPUT);
      const held = after.cars[who]!.boost.held!;
      counts.set(held, counts.get(held)! + 1);
      // Reproducible.
      expect(step(r, NO_INPUT).cars[who]!.boost.held).toBe(held);
    }
    for (const n of counts.values()) {
      expect(n).toBeGreaterThan(70);
      expect(n).toBeLessThan(130);
    }
  });

  it('are off in time trials and when switched off', () => {
    expect(raceHere({ seed: 1, mode: 'time', pickups: 'fixed' })).toMatchObject({ pickups: 'off', pads: [] });
    expect(raceHere({ seed: 1, pickups: 'off' })).toMatchObject({ pickups: 'off', pads: [] });
    expect(raceHere({ seed: 1 })).toMatchObject({ pickups: 'fixed' });
    expect(raceHere({ seed: 1 }).pads).toHaveLength(track.pads.length);
  });
});

describe('boosters in a race', () => {
  let track: CompiledTrack;
  // Not while the file loads: else mutation testing runs every test for every change in track.ts.
  beforeEach(() => {
    track = trackById(HERE);
  });
  const solo = (patch: Partial<CarState>, extra: Partial<RaceState> = {}) => {
    const s = toGo(raceHere({ seed: 3, opponents: 1, pickups: 'off' }));
    return { ...withCar(withCar(s, 0, patch), 1, { x: track.start.x - 2.5, y: track.start.y }), ...extra };
  };

  it('a spring jump carries a car over oil without slipping', () => {
    const s = solo({ x: 4, y: 1.45, h: 0, vx: 4, vy: 0, boost: boost({ held: 'spring' }) }, { oil: [{ x: 4.6, y: 1.45, t: 100 }] });
    let r = step(s, { ...NO_INPUT, boost: true });
    let slipped = false;
    for (let i = 0; i < 15; i++) {
      r = step(r, NO_INPUT);
      if (r.cars[0]!.boost.slick > 0) slipped = true;
    }
    expect(r.cars[0]!.x).toBeGreaterThan(4.7);
    expect(slipped).toBe(false);
    // Without the jump the same car slips.
    let g = solo({ x: 4, y: 1.45, h: 0, vx: 4, vy: 0 }, { oil: [{ x: 4.6, y: 1.45, t: 100 }] });
    for (let i = 0; i < 15; i++) g = step(g, NO_INPUT);
    expect(g.cars[0]!.boost.slick).toBeGreaterThan(0);
  });

  it('a rocket fired with the nose against a barrier stays on the track, at any angle (property)', () => {
    const b = track.bounds;
    fc.assert(
      fc.property(fc.integer({ min: 0, max: track.centre.length - 1 }), fc.constantFrom(-1, 1), fc.double({ min: -1.4, max: 1.4, noNaN: true }), (i, side, turn) => {
        // Touching the left (1) or right (-1) barrier, facing it within ±80°.
        const c = track.centre[i]!;
        const t = track.tangent[i]!;
        const off = side * (track.width / 2 - buggy.radius - 0.001);
        const h = Math.atan2(t[0] * side, -t[1] * side) + turn;
        let r = solo({ x: c[0] - t[1] * off, y: c[1] + t[0] * off, h: Math.atan2(Math.sin(h), Math.cos(h)), vx: 0, vy: 0, boost: boost({ held: 'rocket' }) });
        r = step(r, { ...NO_INPUT, boost: true });
        for (let k = 0; k < ROCKET_TICKS && r.rockets.length; k++) {
          for (const o of r.rockets) {
            const near = Math.min(...track.centre.map((p) => Math.hypot(p[0] - o.x, p[1] - o.y)));
            expect(near).toBeLessThan(track.width / 2 + 0.02);
            expect(o.x).toBeGreaterThan(b.minX);
            expect(o.y).toBeGreaterThan(b.minY);
          }
          expect(isValidState(r)).toBe(true);
          r = step(r, NO_INPUT);
        }
      }),
      { numRuns: 60 }
    );
  });

  it('a fired rocket hits the car ahead, which spins and slows', () => {
    const s = toGo(raceHere({ seed: 3, opponents: 1, pickups: 'off' }));
    let r = withCar(s, 0, { x: 3.4, y: 1.45, h: 0, vx: 2, vy: 0, boost: boost({ held: 'rocket' }) });
    r = withCar(r, 1, { x: 5.4, y: 1.45, h: 0, vx: 2, vy: 0 });
    r = step(r, { ...NO_INPUT, boost: true });
    expect(r.rockets).toHaveLength(1);
    let hit = false;
    for (let i = 0; i < 30 && !hit; i++) {
      r = step(r, NO_INPUT);
      hit = r.cars[1]!.boost.spin > 0;
    }
    expect(hit).toBe(true);
    expect(r.rockets).toHaveLength(0);
    expect(Math.hypot(r.cars[1]!.vx, r.cars[1]!.vy)).toBeLessThan(2);
    expect(isValidState(r)).toBe(true);
  });

  it('a spinning car turns at the spin rate and answers neither throttle nor steering', () => {
    const at = { x: 4, y: 1.45, h: 0, vx: 1, vy: 0, boost: boost({ spin: 20 }) };
    const coast = step(solo(at), NO_INPUT).cars[0]!;
    const driven = step(solo(at), { ...NO_INPUT, throttle: 1, steer: -1 }).cars[0]!;
    expect(driven).toEqual(coast);
    expect(coast.w).toBe(SPIN_RATE);
  });

  describe('the later four', () => {
    const use = (held: CarBoost['held'], patch: Partial<CarState> = {}, extra: Partial<RaceState> = {}) => step(solo({ x: 4, y: 1.45, h: 0, vx: 3, vy: 0, boost: boost({ held }), ...patch }, extra), { ...NO_INPUT, boost: true });
    const coast = (r: RaceState, n: number) => {
      for (let i = 0; i < n; i++) r = step(r, NO_INPUT);
      expect(isValidState(r)).toBe(true);
      return r;
    };

    it('spikes: firm grip on any ground for five seconds, and oil does nothing', () => {
      expect(driveMods(boost({ spikes: 1 }))).toEqual({ grip: SPIKES_GRIP });
      const ice = { grip: 0.4, speed: 0.7, drag: 1, rough: 0.8 };
      expect(spiked(ice, boost({ spikes: 1 }))).toEqual({ ...ice, grip: 1, speed: 1, rough: 0 });
      expect(spiked(ice, NO_BOOST)).toBe(ice);
      let r = use('spikes', { boost: boost({ held: 'spikes', slick: 30 }) }, { oil: [{ x: 4.6, y: 1.45, t: 100 }] });
      expect([r.cars[0]!.boost.spikes, r.cars[0]!.boost.slick]).toEqual([SPIKES_TICKS - 1, 0]);
      for (let i = 0; i < 15; i++) {
        r = step(r, NO_INPUT);
        expect(r.cars[0]!.boost.slick).toBe(0);
      }
      expect(r.cars[0]!.x).toBeGreaterThan(4.6);
      expect(r.oil).toHaveLength(1);
      expect(coast(r, SPIKES_TICKS).cars[0]!.boost).not.toHaveProperty('spikes');
    });

    it('bumper: takes one rocket, puddle or strip, then it is gone; unused it lasts ten seconds', () => {
      const car = body({ vx: 5 });
      expect(applyHit(car, boost({ bumper: 9, turbo: 4 }))).toEqual(boost({ turbo: 4 }));
      expect([car.vx, car.w]).toEqual([5, 0]);
      for (const tape of [undefined, true] as const) expect(crossOil(car, boost({ bumper: 9 }), { x: 0, y: 0, t: 5, ...(tape ? { tape } : {}) })).toEqual({ boost: NO_BOOST, gone: true });
      expect(car.vx).toBe(5);
      const r = use('bumper', {}, { oil: [{ x: 4.6, y: 1.45, t: 500 }, { x: 5.4, y: 1.45, t: 500 }] });
      expect(r.cars[0]!.boost.bumper).toBe(BUMPER_TICKS - 1);
      const first = coast(r, 10);
      expect([first.oil.length, first.cars[0]!.boost.slick]).toEqual([1, 0]);
      expect(first.cars[0]!.boost).not.toHaveProperty('bumper');
      expect(coast(use('bumper', { vx: 0 }), BUMPER_TICKS - 1).cars[0]!.boost).not.toHaveProperty('bumper');
    });

    it('fan: pushes other cars away, light ones more, and clears the road; far ones and its own car stay as they are', () => {
      const near = (o: Partial<CarState>, oil: RaceState['oil'] = []) => step({ ...withCar(solo({ x: 4, y: 1.45, h: 0, vx: 0, vy: 0, boost: boost({ held: 'fan' }) }), 1, { x: 4.8, y: 1.45, h: 0, vx: 0, vy: 0, ...o }), oil }, { ...NO_INPUT, boost: true });
      const r = near({}, [{ x: 4, y: 1.2, t: 90 }, { x: 5, y: 1.2, t: 90, tape: true }, { x: 4 + FAN_RADIUS + 0.1, y: 1.45, t: 90 }]);
      expect(r.cars[1]!.vx).toBeGreaterThan(1.2);
      expect(Math.hypot(r.cars[0]!.vx, r.cars[0]!.vy)).toBeLessThan(0.01);
      expect(r.cars[0]!.boost.gust).toBe(FAN_TICKS - 1);
      expect(r.oil.map((o) => o.x)).toEqual([4 + FAN_RADIUS + 0.1]);
      // Only what the computer car drives by itself in one tick.
      for (const o of [{ x: 4 + FAN_RADIUS + 0.05 }, { boost: boost({ z: 0.3 }) }, { out: -20 }]) expect(near(o).cars[1]!.vx).toBeLessThan(0.2);
      const [light, heavy, close] = [body({ x: 1 }), body({ x: 1 }), body({ x: 0.3 })];
      blow(light, 0, 0, 1);
      blow(heavy, 0, 0, 2);
      blow(close, 0, 0, 1);
      expect(light.vx).toBeCloseTo(FAN_PUSH * (1 - 1 / FAN_RADIUS) + 0.5, 9);
      expect(heavy.vx).toBeCloseTo(light.vx / 2, 9);
      expect(close.vx).toBeGreaterThan(light.vx);
      const same = body({});
      blow(same, 0, 0, 1);
      expect([same.vx, same.vy]).toEqual([0, 0]);
    });

    it('fan: does not reach a car on the road above or below', () => {
      const id = 'kids-room-3';
      const t = trackById(id);
      const over = t.centre.findIndex((c, i) => t.height[i]! > 0.9 && t.centre.some((d, k) => Math.abs(k - i) > 100 && t.height[k]! < 0.05 && Math.hypot(c[0] - d[0], c[1] - d[1]) < 0.1));
      const under = t.centre.findIndex((d, k) => Math.abs(k - over) > 100 && t.height[k]! < 0.05 && Math.hypot(d[0] - t.centre[over]![0], d[1] - t.centre[over]![1]) < 0.1);
      const next = (i: number) => Math.max(0, t.gateSample.findIndex((s) => s > i));
      const at = (i: number, ahead: number): Partial<CarState> => ({ x: t.centre[i + ahead]![0], y: t.centre[i + ahead]![1], h: Math.atan2(t.tangent[i]![1], t.tangent[i]![0]), vx: 0, vy: 0, lap: 1, nextGate: next(i + ahead) });
      const s = toGo({ ...newRace({ seed: 1, track: id, opponents: 1, pickups: 'off' }), track: id });
      const push = (other: Partial<CarState>) => {
        const r = step(withCar(withCar(s, 0, { ...at(over, 0), boost: boost({ held: 'fan' }) }), 1, other), { ...NO_INPUT, boost: true });
        return Math.hypot(r.cars[1]!.vx, r.cars[1]!.vy);
      };
      expect(push(at(under, 4))).toBeLessThan(0.3);
      expect(push(at(over, 6))).toBeGreaterThan(1.5);
    });

    it('tape: a strip behind the car that brakes the first one to cross it and is gone then', () => {
      const laid = use('tape');
      expect(laid.oil).toEqual([{ x: expect.closeTo(4 - buggy.radius - OIL_RADIUS - 0.05, 1), y: expect.closeTo(1.45, 6), t: OIL_TICKS - 1, tape: true }]);
      let r: RaceState = { ...solo({ x: 4, y: 1.45, h: 0, vx: 4, vy: 0 }), oil: [{ x: 4.6, y: 1.45, t: 100, tape: true }] };
      while (r.oil.length && r.tick < 60) r = step(r, { ...NO_INPUT, throttle: 1 });
      expect(r.cars[0]!.boost.stuck).toBe(STUCK_TICKS);
      expect(r.cars[0]!.vx).toBeLessThan(4.8 * STUCK_KEEP);
      expect(r.cars[0]!.boost.slick).toBe(0);
      for (let i = 0; i < STUCK_TICKS - 1; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
      expect(r.cars[0]!.vx).toBeLessThan(buggy.topSpeed * STUCK_TOP);
      expect(coast(r, 1).cars[0]!.boost).not.toHaveProperty('stuck');
      expect(driveMods(boost({ stuck: 1 }))).toEqual({ top: STUCK_TOP });
      expect(driveMods(boost({ stuck: 1, turbo: 1 }))).toEqual({ thrust: 7, top: TURBO_TOP * STUCK_TOP });
    });

    it('a state with impossible values is not accepted', () => {
      const s = solo({});
      for (const [k, max] of Object.entries(TIMED)) {
        expect(isValidState(withCar(s, 0, { boost: boost({ [k]: max }) })), k).toBe(true);
        for (const bad of [0, max + 1, 1.5, '3']) expect(isValidState(withCar(s, 0, { boost: boost({ [k]: bad as number }) })), `${k} ${bad}`).toBe(false);
      }
      const strip = { x: 4, y: 1.45, t: 5 };
      expect(isValidState({ ...s, oil: [{ ...strip, tape: true }] })).toBe(true);
      expect(isValidState({ ...s, oil: [{ ...strip, tape: 1 }] })).toBe(false);
    });

    it('computer drivers use them when they help', () => {
      const t = trackById(HERE);
      const bend = t.centre.findIndex((_, i) => curvatureAt(t, i) > 0.45);
      const at = (i: number) => {
        const k = (i + t.centre.length) % t.centre.length;
        return body({ x: t.centre[k]![0], y: t.centre[k]![1], h: Math.atan2(t.tangent[k]![1], t.tangent[k]![0]) });
      };
      const view = (held: CarBoost['held'], others: { x: number; y: number }[] = []) => ({ held, airborne: false, others, oil: [] });
      expect(wantsBoost(at(bend - 10), t, view('spikes'))).toBe(true);
      expect(wantsBoost(at(bend - 30), t, view('spikes'))).toBe(false);
      const beach = trackById('building-site-3');
      const flat = beach.centre.findIndex((_, i) => surfaceAt(beach, ...beach.centre[i]!) === 'sand' && Array.from({ length: 16 }, (_, k) => curvatureAt(beach, i + k)).every((c) => c < 0.45));
      expect(wantsBoost(body({ x: beach.centre[flat]![0], y: beach.centre[flat]![1] }), beach, view('spikes'))).toBe(true);
      const car = body({ x: 5, y: 2 });
      const other = (dx: number, dy: number) => [{ x: 5 + dx, y: 2 + dy }];
      expect([-0.1, -3.9, -4.1, 0.5].map((dx) => wantsBoost(car, t, view('bumper', other(dx, 0))))).toEqual([true, true, false, false]);
      expect(wantsBoost(car, t, view('bumper', other(-2, 1.1)))).toBe(false);
      expect([0.8, -0.8, 1].map((dx) => wantsBoost(car, t, view('fan', other(dx, 0))))).toEqual([true, true, false]);
      expect([-2, -2.6, 1].map((dx) => wantsBoost(car, t, view('tape', other(dx, 0))))).toEqual([true, false, false]);
    });
  });

  it('a car in the air does not bump the car it passes over', () => {
    const over = (z: number) => {
      const s = withCar(solo({ x: 4, y: 1.45, h: 0, vx: 0, vy: 0, boost: boost({ z, vz: 0 }) }), 1, { x: 4.1, y: 1.45, h: 0, vx: 0, vy: 0 });
      return Math.abs(step(s, NO_INPUT).cars[0]!.x - 4);
    };
    expect(over(0.4)).toBe(0);
    expect(over(0)).toBeGreaterThan(0.05);
  });

  it('oil dries after its time, and a pad that is refilling gives nothing', () => {
    let r = solo({ x: 4, y: 1.45 }, { oil: [{ x: 8, y: 1.45, t: 3 }] });
    const left = [1, 2, 3].map(() => {
      r = step(r, NO_INPUT);
      return r.oil.length;
    });
    expect(left).toEqual([1, 1, 0]);
    const race = toGo(raceHere({ seed: 3, opponents: 1, pickups: 'fixed' }));
    const [px, py] = padPositions(track, track.pads)[0]!;
    const on = (cool: number) => step({ ...withCar(race, 0, { x: px, y: py, vx: 0, vy: 0 }), pads: race.pads.map(() => cool) }, NO_INPUT);
    expect(on(5).cars[0]!.boost.held).toBeNull();
    expect(on(5).pads[0]).toBe(4);
    expect(on(0).cars[0]!.boost.held).toBe(track.pads[0]!.kind);
  });

  it('computer drivers judge "ahead", "behind" and "beside" in their own frame, at any heading, with the stated limits', () => {
    // A car at (4, 2) heading 1.1 rad; objects placed at (ahead, side) metres in its frame (side positive = left).
    const h = 1.1;
    const car = body({ x: 4, y: 2, h });
    const at = (ahead: number, side: number) => ({ x: 4 + Math.cos(h) * ahead - Math.sin(h) * side, y: 2 + Math.sin(h) * ahead + Math.cos(h) * side });
    const view = { held: null, airborne: false, others: [], oil: [] } as const;
    const spring = (a: number, sd: number) => wantsBoost(car, track, { ...view, held: 'spring', oil: [at(a, sd)] });
    expect(spring(1, 0.3)).toBe(true);
    expect(spring(1, -0.3)).toBe(true);
    expect(spring(1.3, 0)).toBe(false);
    expect(spring(1, 0.4)).toBe(false);
    expect(spring(-0.5, 0)).toBe(false);
    const oil = (a: number, sd: number) => wantsBoost(car, track, { ...view, held: 'oil', others: [at(a, sd)] });
    expect(oil(-2, 0.4)).toBe(true);
    expect(oil(-2, -0.4)).toBe(true);
    expect(oil(-2.7, 0)).toBe(false);
    expect(oil(-1, 0.6)).toBe(false);
    expect(oil(1, 0)).toBe(false);
    const rocket = (a: number, sd: number) => wantsBoost(car, track, { ...view, held: 'rocket', others: [at(a, sd)] });
    expect(rocket(5, 0.9)).toBe(true);
    expect(rocket(5, -0.9)).toBe(true);
    expect(rocket(5, 1.2)).toBe(false);
    expect(rocket(6.5, 0)).toBe(false);
    expect(rocket(0.2, 0)).toBe(false);
    expect(rocket(-3, 0)).toBe(false);
  });

  it('turbo only when the next 20 samples (2 m) are nearly straight', () => {
    const view = { held: 'turbo', airborne: false, others: [], oil: [] } as const;
    // On the straight with the bend 21 samples away: go; with it 20 away: wait.
    const c = track.centre;
    let i = 0;
    while (i < c.length && curvatureAt(track, i) < 0.35) i++;
    const far = c[i - 21]!;
    const near = c[i - 20]!;
    expect(wantsBoost(body({ x: far[0], y: far[1] }), track, view)).toBe(true);
    expect(wantsBoost(body({ x: near[0], y: near[1] }), track, view)).toBe(false);
  });

  it('computer drivers use boosters by simple, visible rules', () => {
    const car = body({ x: 4, y: 1.45, h: 0 });
    const view = { held: null, airborne: false, others: [], oil: [] } as const;
    expect(wantsBoost(car, track, { ...view, held: 'turbo' })).toBe(true);
    expect(wantsBoost(car, track, { ...view, held: 'turbo', airborne: true })).toBe(false);
    expect(wantsBoost(car, track, view)).toBe(false);
    expect(wantsBoost(car, track, { ...view, held: 'spring' })).toBe(false);
    expect(wantsBoost(car, track, { ...view, held: 'spring', oil: [{ x: 4.8, y: 1.45 }] })).toBe(true);
    expect(wantsBoost(car, track, { ...view, held: 'spring', oil: [{ x: 3.5, y: 1.45 }] })).toBe(false);
    expect(wantsBoost(car, track, { ...view, held: 'oil', others: [{ x: 2.5, y: 1.5 }] })).toBe(true);
    expect(wantsBoost(car, track, { ...view, held: 'oil', others: [{ x: 6, y: 1.45 }] })).toBe(false);
    expect(wantsBoost(car, track, { ...view, held: 'rocket', others: [{ x: 7, y: 1.6 }] })).toBe(true);
    expect(wantsBoost(car, track, { ...view, held: 'rocket', others: [{ x: 5, y: 2.4 }] })).toBe(false);
    expect(wantsBoost(car, track, { ...view, held: 'rocket', others: [{ x: 11, y: 1.45 }] })).toBe(false);
    // Turbo waits before a bend (the hairpin after the straight).
    const late = body({ x: 13.7, y: 1.45, h: 0 });
    expect(wantsBoost(late, track, { ...view, held: 'turbo' })).toBe(false);
  });

});

describe('migration to version 3', () => {
  it('gives an R2 race boosters-off fields, so it continues exactly as before', () => {
    const v3 = raceHere({ seed: 5, pickups: 'off' });
    const { pickups: _p, pads: _d, oil: _o, rockets: _r, rng: _g, ...rest } = v3;
    const v2 = { ...rest, v: 2, cars: v3.cars.map(({ boost: _b, ...c }) => c) };
    const m = migrateState(v2, 2)!;
    expect(isValidState(m)).toBe(true);
    expect(m).toMatchObject({ pickups: 'off', pads: [], oil: [], rockets: [], rng: 5 });
    expect(m.cars.every((c) => c.boost.held === null)).toBe(true);
    expect(migrateState({ ...v2, cars: 'x' }, 2)).toBeUndefined();
    expect(migrateState(v2, 4)).toBeUndefined();
  });

  it('rejects broken booster fields', () => {
    const s = raceHere({ seed: 5 });
    const bad: unknown[] = [
      { ...s, pickups: 'lottery' },
      { ...s, mode: 'time', cars: s.cars.slice(0, 1), pickups: 'fixed' },
      { ...s, pads: [] },
      { ...s, pads: s.pads.map(() => -1) },
      { ...s, oil: [{ x: 0, y: 0, t: 0 }] },
      { ...s, oil: [{ x: 1e9, y: 0, t: 5 }] },
      { ...s, rockets: [{ x: 3, y: 1, vx: 1, vy: 0, t: 5, owner: 9, bounced: false }] },
      { ...s, rockets: [{ x: 3, y: 1, vx: 1, vy: 0, t: 5, owner: 0, bounced: 'no' }] },
      { ...s, rng: -1 },
      withCar(s, 0, { boost: { ...NO_BOOST, held: 'banana' as never } }),
      withCar(s, 0, { boost: { ...NO_BOOST, z: -1 } }),
      withCar(s, 0, { boost: { ...NO_BOOST, turbo: 999 } }),
      withCar(s, 0, { boost: null as never })
    ];
    for (const b of bad) expect(isValidState(b)).toBe(false);
    expect(isValidState({ ...s, rockets: [{ x: 3, y: 1, vx: 1, vy: 0, t: 5, owner: 0, bounced: true }] })).toBe(true);
  });
});
