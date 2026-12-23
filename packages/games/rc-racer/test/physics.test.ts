import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { CARS, carSpec } from '../src/cars';
import { collide, crossesForward, DEFAULT_SURFACE, drive, DT, moveAll, NO_INPUT, substeps, type CarBody } from '../src/physics';
import type { Segment } from '../src/track';

const body = (over: Partial<CarBody> = {}): CarBody => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, ...over });
const buggy = carSpec('buggy');

describe('drive', () => {
  it('accelerates forward under throttle and approaches but never exceeds top speed', () => {
    const car = body();
    let prev = 0;
    for (let i = 0; i < 60 * 20; i++) {
      drive(car, buggy, { steer: 0, throttle: 1, brake: 0 }, DEFAULT_SURFACE, DT);
      expect(car.vx).toBeGreaterThanOrEqual(prev);
      prev = car.vx;
    }
    expect(car.vx).toBeGreaterThan(buggy.topSpeed * 0.8);
    expect(car.vx).toBeLessThanOrEqual(buggy.topSpeed);
    expect(Math.abs(car.vy)).toBeLessThan(1e-9);
  });

  it('coasts to a stop without input and brakes faster than it coasts', () => {
    const coast = body({ vx: 5 });
    const brake = body({ vx: 5 });
    // 5 m/s at 14 m/s² stops in ~21 ticks; afterwards holding brake reverses (tested below).
    for (let i = 0; i < 15; i++) {
      drive(coast, buggy, NO_INPUT, DEFAULT_SURFACE, DT);
      drive(brake, buggy, { steer: 0, throttle: 0, brake: 1 }, DEFAULT_SURFACE, DT);
    }
    expect(coast.vx).toBeLessThan(5);
    expect(coast.vx).toBeGreaterThan(0);
    expect(brake.vx).toBeLessThan(coast.vx);
    expect(brake.vx).toBeGreaterThanOrEqual(0);
  });

  it('reverses slowly when braking from standstill, capped well below top speed', () => {
    const car = body();
    for (let i = 0; i < 600; i++) drive(car, buggy, { steer: 0, throttle: 0, brake: 1 }, DEFAULT_SURFACE, DT);
    expect(car.vx).toBeLessThan(-0.5);
    expect(car.vx).toBeGreaterThan(-buggy.topSpeed * 0.4);
  });

  it('does not turn at standstill; steering right turns clockwise when moving forward and the other way in reverse', () => {
    const still = body();
    drive(still, buggy, { steer: 1, throttle: 0, brake: 0 }, DEFAULT_SURFACE, DT);
    expect(still.h).toBe(0);
    const fwd = body({ vx: 3 });
    const back = body({ vx: -1.5 });
    for (let i = 0; i < 10; i++) {
      drive(fwd, buggy, { steer: 1, throttle: 0, brake: 0 }, DEFAULT_SURFACE, DT);
      drive(back, buggy, { steer: 1, throttle: 0, brake: 0 }, DEFAULT_SURFACE, DT);
    }
    expect(fwd.h).toBeLessThan(0);
    expect(back.h).toBeGreaterThan(0);
  });

  it('bleeds sideways velocity faster with more grip (the racer slides, the truck grips)', () => {
    const slide = (id: 'racer' | 'truck') => {
      const car = body({ vy: 2 });
      drive(car, carSpec(id), NO_INPUT, DEFAULT_SURFACE, DT);
      return car.vy;
    };
    expect(slide('truck')).toBeLessThan(slide('racer'));
    expect(slide('racer')).toBeLessThan(2);
  });

  it('treats non-finite input as no input', () => {
    const a = body({ vx: 2 });
    const b = body({ vx: 2 });
    drive(a, buggy, { steer: Number.NaN, throttle: Infinity, brake: Number.NaN }, DEFAULT_SURFACE, DT);
    drive(b, buggy, NO_INPUT, DEFAULT_SURFACE, DT);
    expect(a).toEqual(b);
  });

  it('keeps the heading within (−π, π]', () => {
    const car = body({ vx: 4 });
    for (let i = 0; i < 2000; i++) {
      drive(car, buggy, { steer: -1, throttle: 1, brake: 0 }, DEFAULT_SURFACE, DT);
      expect(Math.abs(car.h)).toBeLessThanOrEqual(Math.PI + 0.1);
    }
  });

  it('gives the cars distinct handling: top speed, grip and acceleration rank differently', () => {
    const byTop = [...CARS].sort((a, b) => b.topSpeed - a.topSpeed).map((c) => c.id);
    const byGrip = [...CARS].sort((a, b) => b.grip - a.grip).map((c) => c.id);
    expect(byTop[0]).toBe('racer');
    expect(byGrip[0]).toBe('truck');
    expect(new Set(CARS.map((c) => c.id)).size).toBe(CARS.length);
  });
});

describe('walls', () => {
  const wall: Segment = { ax: -10, ay: 1, bx: 10, by: 1 };

  it('pushes an overlapping car out to exactly its radius and reflects inward velocity', () => {
    const car = body({ y: 0.9, vy: 3 });
    expect(collide(car, 0.16, [wall])).toBe(true);
    expect(car.y).toBeCloseTo(1 - 0.16, 9);
    expect(car.vy).toBeLessThan(0);
    expect(car.vy).toBeGreaterThan(-3);
  });

  it('ignores walls farther away than the radius', () => {
    const car = body({ y: 0.5, vy: 1 });
    expect(collide(car, 0.16, [wall])).toBe(false);
    expect(car).toEqual(body({ y: 0.5, vy: 1 }));
  });

  it('sub-steps so that one sub-step moves at most a quarter radius', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 50, noNaN: true }), fc.double({ min: 0.05, max: 0.5, noNaN: true }), (v, r) => {
        const car = body({ vx: v });
        const n = substeps(car, r, DT);
        expect((v * DT) / n).toBeLessThanOrEqual(r * 0.25 + 1e-12);
      })
    );
  });

  it('never tunnels through a wall at any speed or angle (property)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1, max: 1, noNaN: true }),
        fc.double({ min: 0.5, max: 40, noNaN: true }),
        fc.double({ min: 0.1, max: Math.PI - 0.1, noNaN: true }),
        (x, speed, angle) => {
          const car = body({ x, y: 0, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
          for (let i = 0; i < 60; i++) moveAll([car], [buggy.radius], [wall], DT);
          expect(car.y).toBeLessThanOrEqual(1 - buggy.radius + 1e-9);
        }
      )
    );
  });

  it('a full physics step with steering never crosses a wall either (property)', () => {
    fc.assert(
      fc.property(fc.array(fc.record({ steer: fc.double({ min: -1, max: 1, noNaN: true }), throttle: fc.double({ min: 0, max: 1, noNaN: true }), brake: fc.double({ min: 0, max: 1, noNaN: true }) }), { minLength: 1, maxLength: 200 }), (inputs) => {
        const box: Segment[] = [
          { ax: -1, ay: -1, bx: 1, by: -1 },
          { ax: 1, ay: -1, bx: 1, by: 1 },
          { ax: 1, ay: 1, bx: -1, by: 1 },
          { ax: -1, ay: 1, bx: -1, by: -1 }
        ];
        const car = body({ vx: 8 });
        for (const input of inputs) {
          drive(car, carSpec('racer'), input, DEFAULT_SURFACE, DT);
          moveAll([car], [carSpec('racer').radius], box, DT);
          expect(Math.abs(car.x)).toBeLessThan(1);
          expect(Math.abs(car.y)).toBeLessThan(1);
        }
      })
    );
  });
});

describe('crossesForward', () => {
  // Gate across a road driven in +x: left wall at y=+1, right wall at y=−1.
  const gate: Segment = { ax: 0, ay: 1, bx: 0, by: -1 };
  it('counts crossing in the driving direction only, within the gate', () => {
    expect(crossesForward(-0.1, 0, 0.1, 0, gate)).toBe(true);
    expect(crossesForward(0.1, 0, -0.1, 0, gate)).toBe(false);
    expect(crossesForward(-0.1, 2, 0.1, 2, gate)).toBe(false);
    expect(crossesForward(-0.2, 0, -0.1, 0, gate)).toBe(false);
  });
  it('counts landing exactly on the gate, but not leaving it', () => {
    expect(crossesForward(-0.1, 0, 0, 0, gate)).toBe(true);
    expect(crossesForward(0, 0, 0.1, 0, gate)).toBe(false);
  });
});
