import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { autopilot, curvatureAt, DEFAULT_SKILL, wrapAngle } from '../src/ai';
import { carSpec } from '../src/cars';
import type { CarBody } from '../src/physics';
import type { CompiledTrack, Vec2 } from '../src/track';

/** A closed square centreline, 5 m sides, a sample every 0.1 m; corners at samples 0, 50, 100, 150 (driven +x first). */
function square(): CompiledTrack {
  const centre: Vec2[] = [];
  for (let i = 0; i < 50; i++) centre.push([i * 0.1, 0]);
  for (let i = 0; i < 50; i++) centre.push([5, i * 0.1]);
  for (let i = 0; i < 50; i++) centre.push([5 - i * 0.1, 5]);
  for (let i = 0; i < 50; i++) centre.push([0, 5 - i * 0.1]);
  return { centre, path: centre } as unknown as CompiledTrack;
}

const body = (o: Partial<CarBody>): CarBody => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, ...o });
const buggy = carSpec('buggy');
const straightTarget = buggy.topSpeed * DEFAULT_SKILL.pace;

describe('wrapAngle', () => {
  it('keeps ±π and wraps everything else into [−π, π]', () => {
    expect(wrapAngle(Math.PI)).toBe(Math.PI);
    expect(wrapAngle(-Math.PI)).toBe(-Math.PI);
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngle(-2.5 * Math.PI)).toBeCloseTo(-0.5 * Math.PI, 12);
    fc.assert(
      fc.property(fc.double({ min: -50, max: 50, noNaN: true }), (a) => {
        const r = wrapAngle(a);
        expect(Math.abs(r)).toBeLessThanOrEqual(Math.PI);
        expect(Math.cos(r)).toBeCloseTo(Math.cos(a), 9);
        expect(Math.sin(r)).toBeCloseTo(Math.sin(a), 9);
      })
    );
  });
});

describe('curvatureAt', () => {
  it('is 1/R on a circle and 0 on a straight', () => {
    const centre: Vec2[] = [];
    for (let i = 0; i < 120; i++) centre.push([3 * Math.cos((2 * Math.PI * i) / 120), 3 * Math.sin((2 * Math.PI * i) / 120)]);
    const circle = { centre } as unknown as CompiledTrack;
    for (const i of [0, 7, 60, 119]) expect(curvatureAt(circle, i)).toBeCloseTo(1 / 3, 6);
    expect(curvatureAt(square(), 25)).toBe(0);
  });

  it('measures a corner from its three points (exact value) and is 0 where points coincide', () => {
    // At sample 48 the three points are (4.5, 0), (4.8, 0), (5, 0.1).
    const k = curvatureAt(square(), 48);
    const expected = (2 * 0.03) / (0.3 * Math.hypot(0.2, 0.1) * Math.hypot(0.5, 0.1));
    expect(k).toBeCloseTo(expected, 9);
    expect(curvatureAt(square(), 47)).toBe(0);
    const dot = { centre: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1]] } as unknown as CompiledTrack;
    expect(curvatureAt(dot, 3)).toBe(0);
  });

  it('wraps around the start of the centreline', () => {
    // Sample 1 with span 3 uses sample 198 (just before the corner at 0): a corner.
    expect(curvatureAt(square(), 1)).toBeGreaterThan(1);
    expect(curvatureAt(square(), 1)).toBeCloseTo(curvatureAt(square(), 51), 9);
  });
});

describe('autopilot', () => {
  it('always returns clamped, finite inputs and is deterministic (property)', () => {
    const track = square();
    fc.assert(
      fc.property(
        fc.double({ min: -1, max: 6, noNaN: true }),
        fc.double({ min: -1, max: 6, noNaN: true }),
        fc.double({ min: -4, max: 4, noNaN: true }),
        fc.double({ min: -15, max: 15, noNaN: true }),
        fc.double({ min: -15, max: 15, noNaN: true }),
        (x, y, h, vx, vy) => {
          const car = body({ x, y, h, vx, vy });
          const a = autopilot(car, buggy, track);
          expect(autopilot(car, buggy, track)).toEqual(a);
          expect(a.steer).toBeGreaterThanOrEqual(-1);
          expect(a.steer).toBeLessThanOrEqual(1);
          for (const v of [a.throttle, a.brake]) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(1);
          }
          // Never throttle and brake at once.
          expect(a.throttle > 0 && a.brake > 0).toBe(false);
        }
      )
    );
  });

  it('accelerates fully from standstill on a straight, steering straight ahead', () => {
    const input = autopilot(body({ x: 1, y: 0 }), buggy, square());
    expect(input.throttle).toBe(1);
    expect(input.brake).toBe(0);
    expect(input.steer).toBeCloseTo(0, 12);
  });

  it('steers towards the look-ahead point in proportion to the angle error (positive = right)', () => {
    // Look-ahead point (1.5, 0) from (1, 0.1): angle error −atan2(0.1, 0.5) → steer right by 2.2 × that.
    const input = autopilot(body({ x: 1, y: 0.1 }), buggy, square());
    expect(input.steer).toBeCloseTo(2.2 * Math.atan2(0.1, 0.5), 9);
    expect(autopilot(body({ x: 1, y: -0.1 }), buggy, square()).steer).toBeCloseTo(-2.2 * Math.atan2(0.1, 0.5), 9);
    expect(autopilot(body({ x: 1, y: 0, h: 2 }), buggy, square()).steer).toBe(1);
    expect(autopilot(body({ x: 1, y: 0, h: -2 }), buggy, square()).steer).toBe(-1);
  });

  it('holds a band around the straight-line target speed: part throttle inside it, braking above it', () => {
    expect(autopilot(body({ x: 1, vx: straightTarget }), buggy, square())).toMatchObject({ throttle: 0.3, brake: 0 });
    expect(autopilot(body({ x: 1, vx: straightTarget + 0.25 }), buggy, square())).toMatchObject({ throttle: 0.3, brake: 0 });
    expect(autopilot(body({ x: 1, vx: straightTarget - 0.1 }), buggy, square())).toMatchObject({ throttle: 1, brake: 0 });
    const over = autopilot(body({ x: 1, vx: straightTarget + 0.35 }), buggy, square());
    expect(over.throttle).toBe(0);
    expect(over.brake).toBeCloseTo(0.175, 9);
    expect(autopilot(body({ x: 1, vx: 20 }), buggy, square()).brake).toBe(1);
  });

  it('brakes harder for the same corner on a slippery ground (the ground grip scales the corner speed)', () => {
    const k = curvatureAt(square(), 48);
    const wet = { ...square(), surfaces: [], base: 'water' } as unknown as CompiledTrack;
    const dry = { ...square(), surfaces: [], base: 'floor' } as unknown as CompiledTrack;
    const atCorner = body({ x: 3.8, vx: 3 });
    const expected = (grip: number) => Math.min(1, Math.max(0, (3 - Math.sqrt((0.8 * buggy.grip * grip * DEFAULT_SKILL.cornerGrip) / k)) / 2));
    expect(autopilot(atCorner, buggy, dry).brake).toBeCloseTo(expected(1), 9);
    expect(autopilot(atCorner, buggy, wet).brake).toBeCloseTo(expected(0.4), 9);
    expect(autopilot(atCorner, buggy, wet).brake).toBeGreaterThan(autopilot(atCorner, buggy, dry).brake);
  });

  it('measures speed along its heading (moving up the second side, heading +y)', () => {
    const input = autopilot(body({ x: 5, y: 1, h: Math.PI / 2, vy: straightTarget + 0.35 }), buggy, square());
    expect(input.brake).toBeCloseTo(0.175, 9);
    expect(autopilot(body({ x: 5, y: 1, h: Math.PI / 2, vx: 3 }), buggy, square()).throttle).toBe(1);
  });

  it('brakes for a corner exactly twice the look-ahead ahead, at the speed the grip allows', () => {
    // Car at sample 38: sample 48 (j = 10 = 2 × look-ahead) is the first bent sample before the corner at 50.
    const k = curvatureAt(square(), 48);
    const corner = Math.sqrt((0.8 * buggy.grip * DEFAULT_SKILL.cornerGrip) / k);
    const input = autopilot(body({ x: 3.8, vx: 5 }), buggy, square());
    expect(input.throttle).toBe(0);
    expect(input.brake).toBeCloseTo(Math.min(1, (5 - corner) / 2), 9);
    // One sample earlier the corner is out of sight: full throttle.
    expect(autopilot(body({ x: 3.7, vx: 5 }), buggy, square()).throttle).toBe(1);
    // A more careful driver brakes harder for the same corner.
    const careful = autopilot(body({ x: 3.8, vx: 3 }), buggy, square(), { ...DEFAULT_SKILL, cornerGrip: 0.3 });
    expect(careful.brake).toBeCloseTo(Math.min(1, (3 - Math.sqrt((0.8 * buggy.grip * 0.3) / k)) / 2), 9);
    // More grip allows more corner speed.
    const grippy = autopilot(body({ x: 3.8, vx: 3 }), carSpec('truck'), square());
    expect(grippy.brake).toBeCloseTo(Math.min(1, Math.max(0, (3 - Math.sqrt((0.8 * carSpec('truck').grip * 0.9) / k)) / 2)), 9);
  });
});
