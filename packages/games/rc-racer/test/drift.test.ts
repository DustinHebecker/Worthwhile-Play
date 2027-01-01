/**
 * Owner, 2026-12-28: "Auch beim driften wird zu stark gebremst, die Idee ist, driften wird getriggert durch kurzes bremsen in einer
 * Kurve und dauert so lange wie gelenkt wird +0.5 Sekunden, sodass man z.b. auch die Lenkrichtung beim driften ändern kann bzw. durch
 * tippen den Kurvenradius beeinflussen kann."
 */
import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { CAR_IDS, carSpec, type CarId } from '../src/cars';
import { DRIFT_TICKS, driftAlong, driftOn } from '../src/drift';
import { DRIFT_SPEED, DT, HZ, type CarBody, type DriveInput } from '../src/physics';
import { assisted, isValidState, step, trackById, type RaceState } from '../src/rules';
import { SURFACES, type SurfaceId } from '../src/track';
import { at, started } from './drive';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const body = (vx: number): CarBody => ({ x: 0, y: 0, h: 0, vx, vy: 0, w: 0 });
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const course = (c: CarBody) => Math.atan2(c.vy, c.vx);
/** How far the tail is out: positive while turning right. */
const tail = (c: CarBody) => wrap(course(c) - c.h);
const speedOf = (c: CarBody) => Math.hypot(c.vx, c.vy);

/** Drives `ticks` of a plan: the brake only for the first tenth of a second, the throttle down after it. */
function drifted(id: CarId, ground: SurfaceId, steer: (tick: number) => number, ticks: number, v = 5.6) {
  const car = body(v);
  let left = 0;
  let turned = 0;
  let widest = 0;
  let on = 0;
  for (let t = 0; t < ticks; t++) {
    const brake = t < HZ / 10 ? 1 : 0;
    const input: DriveInput = { steer: steer(t), throttle: 1 - brake, brake };
    left = driftOn(car, input, left);
    if (!left) break;
    on++;
    const was = course(car);
    driftAlong(car, carSpec(id), input, SURFACES[ground], DT);
    turned += wrap(course(car) - was);
    widest = Math.max(widest, Math.abs(tail(car)));
  }
  return { car, turned, widest, on };
}

describe('how long a drift lasts', () => {
  const go = (steer: number, brake: number): DriveInput => ({ steer, brake, throttle: 1 - brake });

  it('starts with the brake in a bend, goes on while steered to either side, and half a second more', () => {
    expect(DRIFT_TICKS).toBe(30);
    expect(driftOn(body(5), go(1, 0), 0)).toBe(0);
    expect(driftOn(body(5), go(0, 1), 0)).toBe(0);
    expect(driftOn(body(5), go(0.29, 1), 0)).toBe(0);
    expect(driftOn(body(5), go(0.3, 1), 0)).toBe(30);
    // Unless the driver wants none (the reference driver of the tests).
    expect(driftOn(body(5), { ...go(1, 1), drift: false }, 0)).toBe(0);
    // Under way: the brake is let go, the steering changes sides.
    expect(driftOn(body(5), go(1, 0), 30)).toBe(30);
    expect(driftOn(body(5), go(-1, 0), 1)).toBe(30);
    expect(driftOn(body(5), go(0.1, 0), 7)).toBe(30);
    // Let go: tick by tick to its end.
    expect(driftOn(body(5), go(0.09, 0), 30)).toBe(29);
    expect(driftOn(body(5), go(0, 0), 1)).toBe(0);
    expect(drifted('buggy', 'floor', (t) => (t < 60 ? 1 : 0), 200).on).toBe(60 + 29);
  });

  it('ends at once with the brake alone, and when the car is as slow as a walk', () => {
    expect(driftOn(body(5), go(0, 1), 30)).toBe(0);
    expect(driftOn(body(DRIFT_SPEED), go(1, 0), 30)).toBe(0);
    expect(driftOn(body(DRIFT_SPEED + 0.01), go(1, 0), 30)).toBe(30);
    // Along the nose, not across it.
    expect(driftOn({ ...body(0), vy: 5 }, go(1, 0), 30)).toBe(0);
  });
});

describe('a drift', () => {
  it('hardly costs speed: every car keeps three quarters of its best for as long as it goes round', () => {
    for (const id of CAR_IDS)
      for (const ground of ['floor', 'carpet', 'gravel'] as const) {
        const best = carSpec(id).topSpeed * SURFACES[ground].speed;
        const r = drifted(id, ground, () => 1, 120, best * 0.8);
        expect(speedOf(r.car), `${id} ${ground}`).toBeGreaterThan(best * 0.74);
        expect(speedOf(r.car), `${id} ${ground}`).toBeLessThan(best * 0.8);
      }
  });

  it('turns every car on every ground to the side it is steered to, tail out, alike to both sides', () => {
    for (const id of CAR_IDS)
      for (const ground of Object.keys(SURFACES) as SurfaceId[]) {
        const [right, left] = [drifted(id, ground, () => 1, 60, 4), drifted(id, ground, () => -1, 60, 4)];
        // Right is clockwise.
        expect(right.turned, `${id} ${ground}`).toBeLessThan(-0.7);
        expect(tail(right.car), `${id} ${ground}`).toBeGreaterThan(0.35);
        expect(left.turned).toBeCloseTo(-right.turned, 9);
        expect(tail(left.car)).toBeCloseTo(-tail(right.car), 9);
      }
  });

  it('goes over to the other side when the steering does', () => {
    const r = drifted('buggy', 'floor', (t) => (t < 45 ? 1 : -1), 90);
    expect(r.on).toBe(90);
    expect(tail(r.car)).toBeLessThan(-0.35);
    expect(Math.abs(course(r.car))).toBeLessThan(0.3);
  });

  it('gets wider with taps, and the more so the shorter they are', () => {
    const taps = (share: number) => drifted('racer', 'floor', (t) => (t < 6 || t % 20 < 20 * share ? 1 : 0), 120);
    const [full, half, some] = [taps(1), taps(0.5), taps(0.25)];
    expect([full.on, half.on, some.on]).toEqual([120, 120, 120]);
    expect(Math.abs(half.turned)).toBeLessThan(Math.abs(full.turned) * 0.65);
    expect(Math.abs(some.turned)).toBeLessThan(Math.abs(half.turned) * 0.75);
    expect(Math.abs(some.turned)).toBeGreaterThan(0.4);
  });

  it('gets tighter and slower with the brake held on, but never stops', () => {
    const car = body(5.6);
    for (let t = 0; t < 150; t++) driftAlong(car, carSpec('buggy'), { steer: 1, throttle: 0, brake: 1 }, SURFACES.floor, DT);
    expect(speedOf(car)).toBeCloseTo(2.4, 6);
    // A car that is already slower is not pushed.
    const slow = body(1.8);
    driftAlong(slow, carSpec('buggy'), { steer: 1, throttle: 0, brake: 1 }, SURFACES.floor, DT);
    expect(speedOf(slow)).toBeCloseTo(1.8, 6);
  });

  it('rolls out without throttle, and takes the push of a booster', () => {
    const [coasts, pushed, drives] = [body(4), body(4), body(4)];
    for (let t = 0; t < 30; t++) {
      driftAlong(coasts, carSpec('buggy'), { steer: 1, throttle: 0, brake: 0 }, SURFACES.floor, DT);
      driftAlong(drives, carSpec('buggy'), { steer: 1, throttle: 1, brake: 0 }, SURFACES.floor, DT);
      driftAlong(pushed, carSpec('buggy'), { steer: 1, throttle: 1, brake: 0 }, SURFACES.floor, DT, { thrust: 8, top: 1.3 });
    }
    expect(speedOf(coasts)).toBeCloseTo(4 - 1.2 / 2, 2);
    expect(speedOf(drives)).toBeGreaterThan(4.6);
    expect(speedOf(pushed)).toBeGreaterThan(speedOf(drives) + 1);
    expect(speedOf(pushed)).toBeLessThanOrEqual(7 * 1.3 + 1e-9);
  });

  it('never spins a car round, whatever the driver does', () => {
    fc.assert(
      fc.property(fc.constantFrom(...CAR_IDS), fc.constantFrom(...(Object.keys(SURFACES) as SurfaceId[])), fc.array(fc.integer({ min: -10, max: 10 }), { minLength: 4, maxLength: 30 }), (id, ground, plan) => {
        const r = drifted(id, ground, (t) => (t < 6 ? 1 : (plan[Math.floor(t / 8) % plan.length] as number) / 10), 240, 6);
        expect(r.widest).toBeLessThan(0.95);
        expect(speedOf(r.car)).toBeLessThan(carSpec(id).topSpeed + 1e-9);
        expect([r.car.h, r.car.w, r.car.vx, r.car.vy].every(Number.isFinite)).toBe(true);
        expect(Math.abs(r.car.h)).toBeLessThanOrEqual(Math.PI + 0.2);
      }),
      { numRuns: 60 }
    );
  });
});

describe('a drift in a race', () => {
  const ID = 'field-6';
  /** Onto the long straight, where there is room. */
  const fast = (id = ID): RaceState => started(id, at(id, 60, 0, 5.5));
  const tap = (r: RaceState, n = 6): RaceState => {
    for (let i = 0; i < n; i++) r = step(r, { steer: 0.8, throttle: 0, brake: 1 });
    return r;
  };

  it('goes on after the tap, is saved with the race, and goes on the same way from there', () => {
    let r = tap(fast());
    expect(r.cars[0]!.drift).toBe(DRIFT_TICKS);
    for (let i = 0; i < 10; i++) r = step(r, { steer: -0.8, throttle: 1, brake: 0 });
    expect(r.cars[0]!.drift).toBe(DRIFT_TICKS);
    for (let i = 0; i < 10; i++) r = step(r, { steer: 0, throttle: 1, brake: 0 });
    expect(r.cars[0]!.drift).toBe(DRIFT_TICKS - 10);
    expect(isValidState(r)).toBe(true);
    let copy = JSON.parse(JSON.stringify(r)) as RaceState;
    for (let i = 0; i < 40; i++) [r, copy] = [step(r, { steer: 0, throttle: 1, brake: 0 }), step(copy, { steer: 0, throttle: 1, brake: 0 })];
    expect(copy).toEqual(r);
    expect('drift' in r.cars[0]!).toBe(false);
  });

  it('keeps the foot down for whoever has the automatic throttle', () => {
    const run = (auto: boolean) => {
      let r = tap({ ...fast(), autoThrottle: auto });
      for (let i = 0; i < 40; i++) r = step(r, { steer: 0.5, throttle: 0, brake: 0 });
      return Math.hypot(r.cars[0]!.vx, r.cars[0]!.vy);
    };
    expect(run(true)).toBeGreaterThan(run(false) + 0.4);
  });

  it('is over when the car lies on its side, falls or spins', () => {
    const r = tap(fast());
    const with_ = (patch: object): RaceState => ({ ...r, cars: [{ ...r.cars[0]!, ...patch }] });
    const next = (s: RaceState) => step(s, { steer: 1, throttle: 1, brake: 0 }).cars[0]!;
    expect('drift' in next(with_({ tip: 20 }))).toBe(false);
    expect('drift' in next(with_({ out: 20 }))).toBe(false);
    expect('drift' in next(with_({ boost: { ...r.cars[0]!.boost, spin: 20 } }))).toBe(false);
  });

  it('is refused in a save where there is none: too long, none left, another car’s, on an earlier layout', () => {
    const r = tap(fast());
    const says = (s: RaceState, drift: unknown) => isValidState({ ...s, cars: [{ ...s.cars[0]!, drift }] });
    expect(says(r, 1)).toBe(true);
    for (const bad of [0, 31, 1.5, '3', null]) expect(says(r, bad), String(bad)).toBe(false);
    const old = started('field-1', {});
    expect(trackById('field-1').paced).toBe(false);
    expect(isValidState(old)).toBe(true);
    expect(says(old, 3)).toBe(false);
    // There, brake and steering slide as they always did.
    const quick = started('field-1', at('field-1', 40, 0, 4));
    expect(assisted(quick, { steer: 1, throttle: 0, brake: 1 }).drift).toBe(true);
    expect('drift' in step(quick, { steer: 1, throttle: 0, brake: 1 }).cars[0]!).toBe(false);
  });
});
