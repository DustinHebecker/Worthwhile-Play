import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { attitude, axesOf, bankOf, length, pitchOf } from '../src/math';
import { airOf, assisted, dragOf, fly, G, liftOf, NO_STICKS, stalled, stallSpeed, trimOf, type Body } from '../src/physics';
import { classOf, PLANE_IDS, planeOf } from '../src/planes';

const CALM = [0, 0, 0] as const;
const s = planeOf('trainer');
const level = (v = s.cruise, pitch = trimOf(s)): Body => ({ p: [0, 0, 50], v: [v, 0, 0], q: attitude(0, pitch), w: [0, 0, 0] });
const go = (b: Body, seconds: number, c = NO_STICKS) => {
  for (let i = 0; i < seconds * 120; i++) b = fly(s, b, c, CALM, 1 / 120);
  return b;
};

describe('wing', () => {
  it('lifts in proportion to the angle of attack until the flow breaks away', () => {
    expect(liftOf(s, 0)).toBeCloseTo(0.25, 9);
    expect(liftOf(s, 0.1)).toBeCloseTo(0.71, 9);
    expect(liftOf(s, s.stall + 0.15)).toBeLessThan(liftOf(s, s.stall));
    expect(stalled(s, s.stall)).toBe(0);
    expect(stalled(s, -s.stall - 0.06)).toBeCloseTo(0.5, 9);
    expect(stalled(s, 1)).toBe(1);
  });
  it('drags least near zero lift and most across the flow', () => {
    expect(dragOf(s, 0)).toBeCloseTo(0.05 + 0.06 * 0.0625, 9);
    expect(dragOf(s, Math.PI / 2)).toBeCloseTo(1.45, 2);
  });
  it('knows its slowest and its trimmed speed', () => {
    for (const id of PLANE_IDS.filter((p) => classOf(p) === 'wings')) {
      const p = planeOf(id);
      expect(p.wing * stallSpeed(p) ** 2 * liftOf(p, p.stall)).toBeCloseTo(G, 6);
      expect(p.wing * p.cruise ** 2 * liftOf(p, trimOf(p))).toBeCloseTo(G, 6);
      expect(stallSpeed(p)).toBeLessThan(p.cruise * 0.75);
    }
  });
});

describe('airflow', () => {
  it('is measured against the moving air', () => {
    expect(airOf(level(10, 0), [4, 0, 0]).speed).toBeCloseTo(6, 9);
    expect(airOf(level(10, 0.1), CALM).attack).toBeCloseTo(0.1, 9);
    expect(airOf({ v: [10, 1, 0], q: attitude(0) }, CALM).slip).toBeCloseTo(Math.atan(0.1), 9);
    expect(airOf({ v: [0, 0, 0], q: attitude(0) }, CALM)).toEqual({ speed: 0, attack: 0, slip: 0 });
  });
});

describe('flight without help', () => {
  it('neither climbs nor sinks at first when trimmed', () => {
    const b = fly(s, level(), NO_STICKS, CALM, 1 / 120);
    expect(b.v[2]).toBeCloseTo(0, 3);
    expect(b.v[0]).toBeLessThan(s.cruise);
  });
  it('glides without a motor and comes down', () => {
    const b = go(level(), 8);
    expect(b.p[2]).toBeLessThan(49);
    expect(b.p[2]).toBeGreaterThan(20);
    expect(length(b.v)).toBeGreaterThan(stallSpeed(s));
  });
  it('follows its controls: roll right, nose up, nose right', () => {
    const c = { ...NO_STICKS, throttle: 0.5 };
    expect(bankOf(axesOf(go(level(), 0.3, { ...c, roll: 1 }).q))).toBeGreaterThan(0.4);
    expect(pitchOf(axesOf(go(level(), 0.3, { ...c, pitch: 1 }).q))).toBeGreaterThan(trimOf(s) + 0.2);
    expect(axesOf(go(level(), 0.3, { ...c, yaw: 1 }).q).f[1]).toBeLessThan(-0.05);
  });
  it('turns the way it banks', () => {
    const b = go({ ...level(), q: attitude(0, trimOf(s), 0.6) }, 1, { ...NO_STICKS, throttle: 0.5 });
    expect(b.v[1]).toBeLessThan(-2);
  });
  it('loses the wing when it is pulled too slow', () => {
    const b = go(level(7), 1.2, { ...NO_STICKS, pitch: 1 });
    expect(stalled(s, airOf(b, CALM).attack)).toBeGreaterThan(0.3);
    expect(b.v[2]).toBeLessThan(0);
  });
  it('has no grip without airflow, a little in the propeller wash', () => {
    const still = { ...level(0), q: attitude(0) };
    expect(fly(s, still, { ...NO_STICKS, roll: 1 }, CALM, 1 / 120).w[0]).toBeCloseTo(0, 9);
    expect(fly(s, still, { ...NO_STICKS, roll: 1, throttle: 1 }, CALM, 1 / 120).w[0]).toBeGreaterThan(0.01);
  });
  it('stays finite and never gains speed from nothing', () => {
    const c = fc.double({ min: -1, max: 1, noNaN: true });
    fc.assert(
      fc.property(c, c, c, fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 25, noNaN: true }), (roll, pitch, yaw, throttle, v) => {
        const b = go(level(v), 4, { roll, pitch, yaw, throttle });
        expect([...b.p, ...b.v, ...b.q, ...b.w].every(Number.isFinite)).toBe(true);
        expect(length(b.v)).toBeLessThan(40);
        // Without thrust: height and speed together only get less.
        if (throttle === 0) expect(b.v.reduce((e, x) => e + (x * x) / 2, 0) + G * b.p[2]).toBeLessThanOrEqual((v * v) / 2 + G * 50 + 1);
      }),
      { numRuns: 60 }
    );
  });
});

describe('help', () => {
  it('manual passes the sticks through untouched', () => {
    const sticks = { roll: 0.3, pitch: -0.2, yaw: 0.1, throttle: 0.4 };
    expect(assisted(s, level(), sticks, 'manual', CALM)).toBe(sticks);
  });
  it('keeps the motor off at zero throttle and flying otherwise', () => {
    expect(assisted(s, level(7), NO_STICKS, 'steady', CALM).throttle).toBe(0);
    expect(assisted(s, level(7), { ...NO_STICKS, throttle: 0.05 }, 'steady', CALM).throttle).toBeGreaterThan(0.6);
    expect(assisted(s, level(14), { ...NO_STICKS, throttle: 0.9 }, 'steady', CALM).throttle).toBe(0.9);
  });
  it('steers against a bank and never beyond full deflection', () => {
    const tilted = { ...level(), q: attitude(0, 0.05, 1) };
    for (const a of ['steady', 'helped'] as const) {
      const c = assisted(s, tilted, NO_STICKS, a, CALM);
      expect(c.roll).toBeLessThan(-0.2);
      for (const v of [c.roll, c.pitch, c.yaw]) expect(Math.abs(v)).toBeLessThanOrEqual(1);
    }
  });
});
