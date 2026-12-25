import { describe, expect, it } from 'vitest';
import { attitude, type Vec3 } from '../src/math';
import type { Body } from '../src/physics';
import type { PlaceDef } from '../src/place';
import { planeOf, type PlaneId } from '../src/planes';
import { canDive, endFlight, gentlest, placeOf, withAssist } from '../src/rules';
import { aloft, run } from './fly';

/** Dry ground without anything on it. */
const land = (ground: PlaceDef['ground']): PlaceDef => ({ ...placeOf('bridges'), things: [], water: -100, ground });
const flat = land(() => 5);
const flying = (z: number, v: Vec3): Body => ({ p: [0, 0, z], v, q: attitude(0, 0, 0), w: [0, 0, 0] });

describe('height for a pull-out', () => {
  /** Lowest height at which a dive with this velocity may go on, m above sea level. */
  const lowest = (id: PlaneId, v: Vec3, place = flat): number => {
    let z = 5;
    while (!canDive(place, planeOf(id), flying(z, v))) z += 0.1;
    return z;
  };
  it('is what the bend, the way until it begins and a reserve need', () => {
    // Straight down with 20 m/s: a radius of 20 / 1.9 m, 9 m until it begins, 3 m in reserve, 5 m of ground. With 12 m/s the wing sets the radius.
    expect((['trainer', 'aerobat', 'glider'] as const).map((id) => [lowest(id, [0, 0, -12]), lowest(id, [0, 0, -20]), lowest(id, [14, 0, -14])].map((z) => Math.round(z * 10) / 10))).toEqual([[21.1, 27.6, 17.4], [21.2, 27.6, 17.4], [19.8, 27.6, 17.4]]);
  });
  it('is little in level flight and does not depend on the direction', () => {
    expect(lowest('trainer', [12, 0, 0])).toBeCloseTo(8, 0);
    expect(lowest('trainer', [12, 0, 5])).toBeCloseTo(8, 0);
    expect(lowest('trainer', [0, -14, -14])).toBeCloseTo(lowest('trainer', [14, 0, -14]), 5);
  });
  it('counts from the ground ahead, not from that below', () => {
    const v = 10;
    // Eight tenths of a second ahead: 8 m.
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const wall = (far: number) => land((px, py) => (px * x + py * y > far ? 25 : 5));
      const go: Vec3 = [x * v, y * v, -10];
      expect(lowest('aerobat', go, wall(7)) - lowest('aerobat', go)).toBeCloseTo(20, 1);
      expect(lowest('aerobat', go, wall(9))).toBeCloseTo(lowest('aerobat', go), 1);
      expect(lowest('aerobat', [-go[0], -go[1], -10], wall(0))).toBeCloseTo(lowest('aerobat', go), 1);
    }
  });
});

describe('steepest descent with "Steady"', () => {
  it('rounds out above the ground with the motor off', () => {
    // Half a metre per second at the ground, seven tenths more for each metre of height.
    expect(gentlest(flat, flying(5.2, [10, 0, 0]), false)).toBeCloseTo(-0.05, 9);
    expect(gentlest(flat, flying(4, [10, 0, 0]), false)).toBeCloseTo(-0.05, 9);
    expect(gentlest(flat, flying(10.2, [10, 0, 0]), false)).toBeCloseTo(-0.4, 9);
    expect(gentlest(flat, flying(10.2, [1, 0, 0]), false)).toBeCloseTo(-0.85, 9);
    expect(gentlest(flat, flying(60, [10, 0, 0]), false)).toBe(-0.85);
  });
  it('keeps a metre above the ground of the next two seconds with the motor on', () => {
    expect(gentlest(flat, flying(60, [10, 0, 0]), true)).toBe(-0.85);
    // Over flat ground the way to the farthest point is the gentlest.
    expect(gentlest(flat, flying(15.1, [10, 0, 0]), true)).toBeCloseTo(-9 / 18, 9);
    expect(gentlest(flat, flying(0, [10, 0, 0]), true)).toBe(0.6);
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const hill = land((px, py) => (px * x + py * y > 11 ? 17 : 5));
      expect(gentlest(hill, flying(15.1, [x * 10, y * 10, 0]), true)).toBeCloseTo(3 / 12, 9);
      expect(gentlest(hill, flying(15.1, [-x * 10, -y * 10, 0]), true)).toBeCloseTo(-9 / 18, 9);
    }
  });
  it('is used by "Steady", with the motor off for landing', () => {
    const end = (throttle: number) => run(aloft({ p: [-60, -52, 14.5], speed: 9 }), 2.5, { pitch: -1, throttle }).body.p[2];
    expect(end(0)).toBeLessThan(end(0.45) - 0.4);
  });
});

it('the help of a finished flight stays as it was', () => {
  const s = endFlight(aloft());
  expect(withAssist(s, 'manual')).toBe(s);
  expect(withAssist(aloft(), 'manual').assist).toBe('manual');
});
