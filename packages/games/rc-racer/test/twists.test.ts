import { beforeEach, describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { curvatureAt } from '../src/ai';
import { NO_BOOST, RAMP_LIFT, RAMP_MIN_SPEED, SPRING_VZ, takeOff } from '../src/boosters';
import { CARS, carSpec } from '../src/cars';
import { NO_INPUT } from '../src/physics';
import { groundVelocity, type CompiledTrack } from '../src/track';
import { reference } from './drive';
import { COUNTDOWN_TICKS, isValidState, MAX_LANE, newRace, RACE_TRACK_IDS, startCountdown, step, trackById, TRACKS, type CarState, type RaceState } from '../src/rules';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const started = (track: string): RaceState => {
  // The first layouts are no longer offered, but races saved there go on: put the car there by hand.
  let r = startCountdown({ ...newRace({ seed: 1, track, mode: 'time', laps: 3 }), track });
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  return r;
};
const place = (s: RaceState, patch: Partial<CarState>): RaceState => ({ ...s, cars: [{ ...s.cars[0]!, ...patch }] });

describe('ramps', () => {
  let site: CompiledTrack;
  let ramp: CompiledTrack['ramps'][number];
  let mid: readonly [number, number];
  let h: number;
  // Not while the file loads: else mutation testing runs every test for every change in track.ts.
  beforeEach(() => {
    site = trackById('building-site-1');
    ramp = site.ramps[0]!;
    mid = [(ramp.edge.ax + ramp.edge.bx) / 2, (ramp.edge.ay + ramp.edge.by) / 2];
    h = Math.atan2(ramp.dir[1], ramp.dir[0]);
  });
  /** A car `behind` metres before the top edge, moving along the track at `v` (backwards if negative). */
  const at = (behind: number, v: number) =>
    place(started('building-site-1'), { x: mid[0] - ramp.dir[0] * behind, y: mid[1] - ramp.dir[1] * behind, h, vx: ramp.dir[0] * v, vy: ramp.dir[1] * v });

  it('throw a quick car into the air from the top edge; it lands again on the straight and drives on', () => {
    let r = step(at(0.05, 5), { ...NO_INPUT, throttle: 1 });
    expect(r.cars[0]!.boost.z).toBeCloseTo(ramp.height, 9);
    let top = 0;
    let ticks = 0;
    while (r.cars[0]!.boost.z > 0 && ticks < 200) {
      r = step(r, { steer: 1, throttle: 1, brake: 0 });
      top = Math.max(top, r.cars[0]!.boost.z);
      ticks++;
      expect(isValidState(r)).toBe(true);
    }
    expect(top).toBeGreaterThan(ramp.height + 0.03);
    expect(ticks).toBeGreaterThan(15);
    expect(ticks).toBeLessThan(40);
    // In the air it cannot be steered.
    expect(r.cars[0]!.h).toBeCloseTo(h, 9);
  });

  it('do nothing to a slow car, to one that comes from the other side, or to one already in the air', () => {
    expect(step(at(0.005, 1.2), NO_INPUT).cars[0]!.boost.z).toBe(0);
    expect(step(at(-0.05, -5), NO_INPUT).cars[0]!.boost.z).toBe(0);
    expect(takeOff(NO_BOOST, RAMP_MIN_SPEED - 0.01, 0.1)).toEqual(NO_BOOST);
    expect(takeOff(NO_BOOST, RAMP_MIN_SPEED, 0.1)).toEqual({ ...NO_BOOST, z: 0.1, vz: RAMP_MIN_SPEED * RAMP_LIFT });
    expect(takeOff(NO_BOOST, 50, 0.1).vz).toBe(SPRING_VZ);
    const flying = { ...NO_BOOST, z: 0.2, vz: 1 };
    expect(takeOff(flying, 6, 0.1)).toEqual(flying);
  });

  it('leave room to land: no bend within 2.5 m after a top edge, on any track', () => {
    for (const id of RACE_TRACK_IDS) {
      const t = trackById(id);
      for (const r of t.ramps) {
        let gone = 0;
        for (let i = r.sample; gone < 2.5; i++) {
          const [a, b] = [t.centre[i % t.centre.length]!, t.centre[(i + 1) % t.centre.length]!];
          gone += Math.hypot(b[0] - a[0], b[1] - a[1]);
          expect(curvatureAt(t, i % t.centre.length)).toBeLessThan(0.3);
        }
      }
    }
  });
});

describe('narrowings', () => {
  it('leave every car on every computer line room to pass (inner edge beyond the widest car on the outermost line)', () => {
    const widest = Math.max(...CARS.map((c) => c.radius));
    let seen = 0;
    for (const { id } of TRACKS) {
      const t = trackById(id);
      for (const n of t.narrows) {
        seen++;
        for (const p of [n[1], n[2]]) expect(Math.min(...t.centre.map((c) => Math.hypot(c[0] - p[0], c[1] - p[1])))).toBeGreaterThan(widest + MAX_LANE);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('are solid: no car ever gets inside one, at any speed and angle (property)', () => {
    const inside = (n: readonly (readonly [number, number])[], x: number, y: number) => {
      const s = n.map((a, i) => {
        const b = n[(i + 1) % n.length]!;
        return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
      });
      return s.every((v) => v > 1e-9) || s.every((v) => v < -1e-9);
    };
    fc.assert(
      fc.property(fc.constantFrom('street-1', 'attic-1', 'field-1'), fc.nat(5), fc.double({ min: -3.1, max: 3.1, noNaN: true }), fc.double({ min: 0, max: 14, noNaN: true }), (id, k, h, v) => {
        const t = trackById(id);
        const n = t.narrows[k % t.narrows.length]!;
        const sample = t.centre.reduce((best, c, i) => (Math.hypot(c[0] - n[1][0], c[1] - n[1][1]) < Math.hypot(t.centre[best]![0] - n[1][0], t.centre[best]![1] - n[1][1]) ? i : best), 0);
        let r = place(started(id), { x: t.centre[sample]![0], y: t.centre[sample]![1], h, vx: Math.cos(h) * v, vy: Math.sin(h) * v });
        for (let i = 0; i < 40; i++) {
          r = step(r, { steer: 0, throttle: 1, brake: 0 });
          expect(inside(n, r.cars[0]!.x, r.cars[0]!.y)).toBe(false);
        }
        expect(isValidState(r)).toBe(true);
      }),
      { numRuns: 60 }
    );
  });
});

describe('conveyor belts', () => {
  let t: CompiledTrack;
  let along: CompiledTrack['belts'][number];
  let across: CompiledTrack['belts'][number];
  beforeEach(() => {
    t = trackById('factory-1');
    [along, across] = [t.belts[0]!, t.belts[1]!];
  });
  const centreOf = (r: readonly number[]) => ({ x: (r[0]! + r[2]!) / 2, y: (r[1]! + r[3]!) / 2 });

  it('are moving ground exactly inside their rectangle', () => {
    const c = centreOf(across.rect);
    expect(groundVelocity(t, c.x, c.y)).toEqual([-1, 0]);
    expect(groundVelocity(t, across.rect[0], across.rect[1])).toEqual([-1, 0]);
    expect(groundVelocity(t, across.rect[2], across.rect[3])).toEqual([-1, 0]);
    for (const [x, y] of [[across.rect[0] - 0.01, c.y], [across.rect[2] + 0.01, c.y], [c.x, across.rect[1] - 0.01], [c.x, across.rect[3] + 0.01]] as const) expect(groundVelocity(t, x, y)).toEqual([0, 0]);
    expect(groundVelocity(trackById('street-1'), 5, 1.3)).toEqual([0, 0]);
  });

  it('carry a car in the driving direction faster than it could go alone, by at most the speed of the belt', () => {
    const top = carSpec('buggy').topSpeed;
    let r = place(started('factory-1'), { car: 'buggy', x: along.rect[0] + 0.05, y: 1.4, h: 0, vx: top, vy: 0 });
    for (let i = 0; i < 12; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
    expect(r.cars[0]!.vx).toBeGreaterThan(top + 0.1);
    expect(r.cars[0]!.vx).toBeLessThanOrEqual(top + along.v[0]);
  });

  it('pull a crossing or standing car sideways with their own speed, but not one in the air', () => {
    const c = centreOf(across.rect);
    const x = t.centre[Math.round(t.centre.length * 0.29)]![0];
    let r = place(started('factory-1'), { x, y: c.y, h: Math.PI / 2, vx: 0, vy: 0 });
    for (let i = 0; i < 20; i++) r = step(r, NO_INPUT);
    expect(r.cars[0]!.vx).toBeLessThan(-0.8);
    expect(r.cars[0]!.vx).toBeGreaterThanOrEqual(-1);
    let air = place(started('factory-1'), { x, y: c.y, h: Math.PI / 2, vx: 0, vy: 0, boost: { ...NO_BOOST, z: 0.2, vz: 1 } });
    for (let i = 0; i < 5; i++) air = step(air, NO_INPUT);
    expect(air.cars[0]!.vx).toBe(0);
  });
});

describe('every track', () => {
  it('can be driven: the reference driver completes a lap and the state stays valid', () => {
    for (const id of RACE_TRACK_IDS) {
      let r = started(id);
      for (let i = 0; i < 4500 && r.cars[0]!.lap < 2; i++) r = step(r, reference(r));
      expect(r.cars[0]!.lap, id).toBe(2);
      expect(isValidState(r), id).toBe(true);
    }
  });
});
