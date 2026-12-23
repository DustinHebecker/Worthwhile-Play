import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BRAKE_MIN, BRAKE_SHARE, Fingers, STEER_IN, STEER_OUT, steerTowards, touchZone } from '../src/touch';

const DT = 1 / 60;

describe('touch zones', () => {
  it('left half steers left, right half right, the bottom edge brakes', () => {
    expect(touchZone(10, 100, 800, 400)).toBe('left');
    expect(touchZone(399, 319, 800, 400)).toBe('left');
    expect(touchZone(400, 10, 800, 400)).toBe('right');
    expect(touchZone(790, 319, 800, 400)).toBe('right');
    for (const x of [0, 400, 799]) expect(touchZone(x, 400 - 400 * BRAKE_SHARE, 800, 400)).toBe('brake');
  });

  it('keep the brake strip thumb-high on a low picture, but never more than half of it', () => {
    expect(touchZone(10, 200 - BRAKE_MIN, 400, 200)).toBe('brake');
    expect(touchZone(10, 200 - BRAKE_MIN - 1, 400, 200)).toBe('left');
    expect(touchZone(10, 39, 400, 80)).toBe('left');
    expect(touchZone(10, 40, 400, 80)).toBe('brake');
  });
});

describe('fingers', () => {
  it('the last steering finger wins and the first takes over again when it lifts', () => {
    const f = new Fingers();
    expect([f.any, f.steer, f.brake]).toEqual([false, 0, false]);
    f.put(1, 'left');
    f.put(2, 'right');
    expect(f.steer).toBe(1);
    f.lift(2);
    expect(f.steer).toBe(-1);
    // Resting on the same side is no new touch; sliding across the middle is.
    f.put(2, 'right');
    expect(f.put(1, 'left')).toBe(false);
    expect(f.steer).toBe(1);
    expect(f.put(1, 'right')).toBe(true);
    f.lift(2);
    expect(f.steer).toBe(1);
    f.clear();
    expect(f.any).toBe(false);
  });

  it('one thumb brakes while the other steers', () => {
    const f = new Fingers();
    f.put(1, 'left');
    f.put(2, 'brake');
    expect([f.steer, f.brake]).toEqual([-1, true]);
    f.lift(1);
    expect([f.steer, f.brake]).toEqual([0, true]);
  });
});

describe('steering wheel', () => {
  it('reaches full lock after the stated time and comes back faster', () => {
    const until = (from: number, to: number) => {
      let w = from;
      let n = 0;
      while (w !== to && n < 100) {
        w = steerTowards(w, to, DT);
        n++;
      }
      return n * DT;
    };
    expect(until(0, 1)).toBeCloseTo(STEER_IN, 1);
    expect(until(1, 0)).toBeCloseTo(STEER_OUT, 1);
    expect(until(1, 0)).toBeLessThan(until(0, 1));
    expect(steerTowards(0, 1, DT)).toBeLessThan(0.2);
  });

  it('never leaves −1 … 1, never overshoots', () => {
    fc.assert(
      fc.property(fc.double({ min: -1, max: 1, noNaN: true }), fc.constantFrom(-1, 0, 1), fc.double({ min: 0, max: 0.2, noNaN: true }), (now, wanted, dt) => {
        const next = steerTowards(now, wanted, dt);
        expect(Math.abs(next)).toBeLessThanOrEqual(1);
        expect(Math.abs(wanted - next)).toBeLessThanOrEqual(Math.abs(wanted - now));
        expect(Math.sign(wanted - next) * Math.sign(wanted - now)).toBeGreaterThanOrEqual(0);
      })
    );
  });
});
