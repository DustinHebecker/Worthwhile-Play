import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { CARS, carSpec } from '../src/cars';
import { AUTO_RADIUS, autoPedals, collide, crosses, crossesForward, DEFAULT_SURFACE, drive, DRIFT_SPEED, DRIFT_STEER, DT, LAYER, moveAll, NO_INPUT, PEAK_SLIP, shake, SLIDE_GRIP, substeps, tyreCurve, WALL_FRICTION, wallsNear, wantsDrift, type CarBody, type DriveInput } from '../src/physics';
import { SURFACES, type Segment, type SurfaceId } from '../src/track';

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

describe('tyres', () => {
  const run = (car: CarBody, id: 'buggy' | 'racer' | 'truck', input: Partial<DriveInput>, ground: SurfaceId, ticks: number) => {
    for (let i = 0; i < ticks; i++) drive(car, carSpec(id), { ...NO_INPUT, ...input }, SURFACES[ground], DT);
    return car;
  };
  /** Angle between where the car points and where it moves, degrees. */
  const drift = (c: CarBody) => (Math.abs(Math.atan2(-c.vx * Math.sin(c.h) + c.vy * Math.cos(c.h), Math.abs(c.vx * Math.cos(c.h) + c.vy * Math.sin(c.h)))) * 180) / Math.PI;

  it('hold most at the peak slip angle, less when they slide, alike to both sides', () => {
    expect(tyreCurve(0)).toBe(0);
    expect(tyreCurve(PEAK_SLIP)).toBeCloseTo(1, 12);
    expect(tyreCurve(PEAK_SLIP * 0.5)).toBeCloseTo(0.6875, 12);
    expect(tyreCurve(1.5)).toBe(SLIDE_GRIP);
    fc.assert(
      fc.property(fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }), (a) => {
        expect(tyreCurve(-a)).toBeCloseTo(-tyreCurve(a), 12);
        expect(Math.abs(tyreCurve(a))).toBeLessThanOrEqual(1);
      })
    );
  });

  it('never push harder than the ground holds, whatever pedals and wheel do (friction circle, property)', () => {
    const unit = fc.double({ min: 0, max: 1, noNaN: true });
    fc.assert(
      fc.property(fc.double({ min: -1, max: 1, noNaN: true }), unit, unit, fc.double({ min: 0, max: 7, noNaN: true }), fc.double({ min: -3, max: 3, noNaN: true }), fc.constantFrom(...(Object.keys(SURFACES) as SurfaceId[])), (steer, throttle, brake, vx, vy, ground) => {
        const car = body({ vx, vy });
        drive(car, buggy, { steer, throttle, brake }, SURFACES[ground], DT);
        const force = Math.hypot(car.vx - vx, car.vy - vy) / DT;
        // Rolling resistance comes on top; the rear axle holds a little more than the front.
        expect(force).toBeLessThanOrEqual(buggy.grip * SURFACES[ground].grip * 1.15 + SURFACES[ground].drag * 4 * 7 + 1e-6);
      })
    );
  });

  it('brake farther on slippery ground, in proportion to its grip', () => {
    const ticks = (ground: SurfaceId) => {
      const car = body({ vx: 5 });
      let n = 0;
      while (car.vx > 0.05 && n < 600) {
        run(car, 'buggy', { brake: 1 }, ground, 1);
        n++;
      }
      return n;
    };
    expect(ticks('tiles')).toBeGreaterThan(ticks('floor') * 1.15);
    expect(ticks('water')).toBeGreaterThan(ticks('floor') * 2);
  });

  it('corner less while braking hard: grip is shared', () => {
    const turned = (brake: number) => Math.abs(run(body({ vx: 6 }), 'truck', { steer: 1, brake }, 'floor', 8).vy);
    expect(turned(1)).toBeLessThan(turned(0));
  });

  // Reference drives (x, y, heading, vx, vy, yaw rate at the end). They pin every constant of the model: a change here means the
  // cars drive differently, so balance and test drivers need another look before these numbers are updated.
  const MANOEUVRES = {
    floor: [[0, 1, 0, 30], [1, 1, 0, 20], [-0.5, 0, 0, 15], [1, 0, 1, 10]],
    gravel: [[0.3, 1, 0, 40], [-1, 0.6, 0, 20], [0, 0, 1, 12]],
    water: [[0, 1, 0, 50], [1, 0, 0.5, 20], [0, 1, 0, 10]]
  } as const;
  it.each([
    ['buggy', 'floor', [3.4613, -0.7988, -0.0006, 1.8577, -0.6098, -0.5396]],
    ['buggy', 'gravel', [2.3983, -0.8436, 0.0147, 2.1094, -0.5594, 0.8185]],
    ['buggy', 'water', [1.9800, -0.0791, -0.2122, 1.6555, -0.3518, -0.0021]],
    ['racer', 'floor', [2.9733, -0.7384, -0.0300, 1.5657, -0.5809, -0.6669]],
    ['racer', 'gravel', [1.7318, -0.5369, 0.0374, 1.3332, -0.3132, 0.6750]],
    ['racer', 'water', [1.2330, -0.0540, -0.2177, 0.7393, -0.1650, -0.0176]],
    ['truck', 'floor', [3.2751, -0.7589, 0.0122, 1.5702, -0.4600, -1.0388]],
    ['truck', 'gravel', [2.4867, -1.0327, -0.0655, 2.0629, -0.6117, 0.5833]],
    ['truck', 'water', [2.2125, -0.0920, -0.2313, 1.8388, -0.4284, 0.0526]]
  ] as const)('drive as tuned: %s on %s', (id, ground, end) => {
    const car = body();
    for (const [steer, throttle, brake, n] of MANOEUVRES[ground])
      for (let i = 0; i < n; i++) {
        drive(car, carSpec(id), { steer, throttle, brake }, SURFACES[ground], DT);
        car.x += car.vx * DT;
        car.y += car.vy * DT;
      }
    [car.x, car.y, car.h, car.vx, car.vy, car.w].forEach((v, k) => expect(v).toBeCloseTo(end[k] as number, 3));
  });

  it('push wide when the bend is too fast: twice the speed needs far more than twice the room', () => {
    const radius = (vx: number) => {
      const c = run(body({ vx }), 'buggy', { steer: 1, throttle: 0.5 }, 'floor', 20);
      return Math.hypot(c.vx, c.vy) / Math.abs(c.w);
    };
    expect(radius(6)).toBeGreaterThan(radius(3) * 2);
  });

  it('a slide on any ground ends by itself: no car spins round under full power (all cars, all grounds)', () => {
    for (const id of ['buggy', 'racer', 'truck'] as const)
      for (const ground of Object.keys(SURFACES) as SurfaceId[]) {
        const car = body({ vx: 4, vy: 2 });
        for (let i = 0; i < 240; i++) run(car, id, { throttle: 1 }, ground, 1);
        expect(drift(car), `${id} ${ground}`).toBeLessThan(2);
        const bend = body({ vx: 4 });
        let worst = 0;
        for (let i = 0; i < 240; i++) worst = Math.max(worst, drift(run(bend, id, { throttle: 1, steer: 1 }, ground, 1)));
        expect(worst, `${id} ${ground}`).toBeLessThan(30);
      }
  });
});

describe('automatic throttle', () => {
  it('is flat out straight ahead and settles at what the tyres hold with the wheel turned', () => {
    expect(autoPedals(body({ vx: 3 }), buggy, SURFACES.floor, 0)).toEqual({ throttle: 1, brake: 0 });
    const bend = Math.sqrt(buggy.grip * AUTO_RADIUS);
    expect(autoPedals(body({ vx: bend - 1 }), buggy, SURFACES.floor, 1).throttle).toBe(1);
    expect(autoPedals(body({ vx: bend + 1.5 }), buggy, SURFACES.floor, -1)).toEqual({ throttle: 0, brake: 0.35 });
    // Slippery ground: earlier.
    const v = body({ vx: bend - 1 });
    expect(autoPedals(v, buggy, SURFACES.water, 1).throttle).toBe(0);
  });

  it('stays within the pedals for any car, ground, speed and wheel (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom('buggy', 'racer', 'truck'), fc.constantFrom(...(Object.keys(SURFACES) as SurfaceId[])), fc.double({ min: -8, max: 9, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true }), (id, ground, vx, steer) => {
        const p = autoPedals(body({ vx }), carSpec(id as 'buggy'), SURFACES[ground], steer);
        expect(p.throttle).toBeGreaterThanOrEqual(0);
        expect(p.throttle).toBeLessThanOrEqual(1);
        expect(p.brake).toBeGreaterThanOrEqual(0);
        expect(p.brake).toBeLessThanOrEqual(0.35);
        expect(p.throttle * p.brake).toBe(0);
      })
    );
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

  it('a light touch costs hardly any speed, a hard hit a lot (friction by pressure)', () => {
    const after = (vy: number) => {
      const car = body({ y: 0.9, vx: 5, vy });
      collide(car, 0.16, [wall]);
      return car.vx;
    };
    expect(after(0.05)).toBeGreaterThan(4.9);
    expect(after(3)).toBeCloseTo(5 - WALL_FRICTION * 3 * 1.25, 9);
    // Never backwards: straight into the wall nothing is left along it.
    expect(after(20)).toBeCloseTo(0, 9);
  });

  it('turns a nose that hits it along the track, also when the car faces the wrong way', () => {
    const turn = (h: number) => {
      const car = body({ y: 0.9, h, vx: Math.cos(h) * 2, vy: Math.sin(h) * 2 });
      for (let i = 0; i < 80; i++) {
        car.y = 0.9;
        collide(car, 0.16, [wall], [1, 0]);
      }
      return car.h;
    };
    // The track runs along +x under this wall: a nose pointing at it, straight or backwards, comes round to +x.
    for (const h of [0.5, Math.PI / 2, 2.4]) expect(turn(h)).toBeLessThan(0.3);
    // A tail against the wall is left alone.
    expect(turn(-0.5)).toBe(-0.5);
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

describe('several cars and walls together', () => {
  const wall = (ax: number, ay: number, bx: number, by: number): Segment => ({ ax, ay, bx, by });
  const car = (o: Partial<CarBody>): CarBody => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, ...o });

  it('walls near a point: those whose box comes closer than the reach on both axes, whichever way they are drawn', () => {
    const point = [10, 20] as const;
    const hit = [wall(10.9, 19, 12, 21), wall(12, 21, 10.9, 19), wall(8, 21, 9.1, 19), wall(9.1, 19, 8, 21), wall(9, 20.9, 11, 22), wall(11, 22, 9, 20.9), wall(9, 18, 11, 19.1), wall(11, 19.1, 9, 18), wall(0, 0, 30, 40)];
    for (const w of hit) expect(wallsNear([w], ...point, 1), JSON.stringify(w)).toEqual([w]);
    // Beyond the reach on one side, level with the point on the other axis; just touching it does not count.
    const miss = [wall(11, 19, 12, 21), wall(12, 19, 11, 21), wall(8, 19, 9, 21), wall(9, 21, 8, 19), wall(9, 21, 11, 22), wall(11, 22, 9, 21), wall(9, 18, 11, 19), wall(11, 19, 9, 18)];
    for (const w of miss) expect(wallsNear([w], ...point, 1), JSON.stringify(w)).toEqual([]);
    expect(wallsNear([...hit, ...miss], ...point, 1)).toEqual(hit);
  });

  it('a very fast car meets a wall that was far away at the beginning of the step', () => {
    const c = car({ vx: 60 });
    moveAll([c], [0.15], [wall(0.95, -1, 0.95, 1)], DT);
    expect(c.x).toBeLessThanOrEqual(0.8 + 1e-9);
    expect(c.vx).toBeLessThan(0);
  });

  it('each car has walls of its own, if a function tells them', () => {
    const cars = [car({ x: 0.7, vx: 8 }), car({ x: 0.7, y: 5, vx: 8 })];
    moveAll(cars, [0.15, 0.15], (i) => (i === 0 ? [wall(0.9, -9, 0.9, 9)] : []), DT);
    expect(cars[0]!.x).toBeLessThanOrEqual(0.75 + 1e-9);
    expect(cars[1]!.x).toBeCloseTo(0.7 + 8 * DT, 9);
  });

  it('cars on roads one above the other pass each other; a step smaller than a car is high does not count', () => {
    const apart = (levels: readonly number[] | undefined) => {
      const cars = [car({}), car({ x: 0.2 })];
      if (levels) moveAll(cars, [0.15, 0.15], [], DT, [], [], [], levels);
      else moveAll(cars, [0.15, 0.15], [], DT);
      return cars[1]!.x - cars[0]!.x;
    };
    for (const levels of [[0, 1], [1, 0], [0.5, 1]]) expect(apart(levels), String(levels)).toBe(0.2);
    for (const levels of [undefined, [0, 0], [1, 1], [0, LAYER], [0.7, 0.5]]) expect(apart(levels), String(levels)).toBeCloseTo(0.3, 9);
  });

  it('a car pushed by another one still does not go into a wall', () => {
    for (const order of [0, 1]) {
      const pushed = car({ x: 0.75 });
      const pusher = car({ x: 0.5, vx: 3 });
      const cars = order ? [pusher, pushed] : [pushed, pusher];
      moveAll(cars, [0.15, 0.15], [wall(0.9, -1, 0.9, 1)], DT);
      expect(pushed.x, `order ${order}`).toBeCloseTo(0.75, 9);
    }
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

describe('a nose against a wall', () => {
  // A wall along the x axis, the car just above it and standing still: only its nose can change.
  const against = (h: number, flow: number | null, round?: true) => {
    const car = body({ y: 0.1, h, w: 1 });
    const wall = { ax: -2, ay: 0, bx: 2, by: 0, ...(round ? { round } : {}) };
    expect(collide(car, 0.16, [wall], flow === null ? undefined : [Math.cos(flow), Math.sin(flow)])).toBe(true);
    expect([car.x, car.y]).toEqual([0, 0.16]);
    return { turned: car.h - h, w: car.w };
  };

  it.each([
    // heading, direction of the track (null: none), round thing?, how far the nose turns
    ['well off the track direction: fully', -0.5, 0, undefined, 0.06 * Math.sin(0.5)],
    ['the other way round: fully, to the right', -0.5, -1.2, undefined, -0.06 * Math.sin(0.5)],
    ['almost along the track: in proportion', -1.2, -1.1, undefined, 0.06 * Math.sin(1.2) * Math.sin(0.1) * 5],
    ['almost along the track, from the other side', -1.2, -1.3, undefined, -0.06 * Math.sin(1.2) * Math.sin(0.1) * 5],
    ['facing the wrong way: fully, however straight', -1.2, -1.1 + Math.PI, undefined, -0.06 * Math.sin(1.2)],
    ['without a track: towards the open side', -1.5, null, undefined, 0.06 * Math.sin(1.5) * Math.cos(1.5) * 5],
    ['on something round: towards the open side, not along the track', -1.5, 0, true as const, 0.06 * Math.sin(1.5) * Math.cos(1.5) * 5],
    ['on something round, from the other side', -1.8, 0, true as const, 0.06 * Math.sin(1.8) * -1]
  ])('turns it %s', (_, h, flow, round, turned) => {
    const r = against(h, flow, round);
    expect(r.turned).toBeCloseTo(turned, 9);
    expect(r.w).toBeCloseTo(0.8, 12);
  });

  it('leaves a car alone that touches the wall sideways or with its tail', () => {
    for (const h of [0, 0.7]) expect(against(h, 1)).toEqual({ turned: 0, w: 1 });
  });
});

describe('brake and steering together', () => {
  const slide = (id: 'buggy' | 'racer' | 'truck', ground: SurfaceId, steer: number, ticks: number, vx = 5) => {
    const car = body({ vx });
    let widest = 0;
    let turned = 0;
    for (let i = 0; i < ticks; i++) {
      const before = car.h;
      const input = { steer, throttle: 0, brake: 1 };
      drive(car, carSpec(id), { ...input, drift: wantsDrift(car, input) }, SURFACES[ground], DT);
      car.x += car.vx * DT;
      car.y += car.vy * DT;
      turned += Math.atan2(Math.sin(car.h - before), Math.cos(car.h - before));
      const along = car.vx * Math.cos(car.h) + car.vy * Math.sin(car.h);
      widest = Math.max(widest, Math.abs(Math.atan2(-car.vx * Math.sin(car.h) + car.vy * Math.cos(car.h), along)));
    }
    return { speed: Math.hypot(car.vx, car.vy), turned, widest };
  };

  it('is a slide: every car on every ground turns with its tail out, keeps rolling and never spins round', () => {
    for (const id of ['buggy', 'racer', 'truck'] as const)
      for (const ground of Object.keys(SURFACES) as SurfaceId[]) {
        const r = slide(id, ground, 1, 60);
        expect(r.speed, `${id} ${ground}`).toBeGreaterThan(1.3);
        expect(r.widest, `${id} ${ground}`).toBeGreaterThan(0.25);
        expect(r.widest, `${id} ${ground}`).toBeLessThan(0.6);
        // Right is clockwise.
        expect(r.turned, `${id} ${ground}`).toBeLessThan(-0.8);
        expect(slide(id, ground, -1, 60).turned).toBeCloseTo(-r.turned, 9);
      }
  });

  it('goes round tighter bends than steering alone, and further out the more it is steered', () => {
    const plain = body({ vx: 5 });
    for (let i = 0; i < 40; i++) drive(plain, carSpec('buggy'), { steer: 1, throttle: 1, brake: 0 }, SURFACES.floor, DT);
    expect(slide('buggy', 'floor', 1, 40).turned).toBeLessThan(plain.h);
    expect(slide('buggy', 'floor', 1, 40).widest).toBeGreaterThan(slide('buggy', 'floor', 0.5, 40).widest + 0.1);
  });

  it('needs both and some speed: the brake alone stops the car, and a slow one can still back out', () => {
    expect(wantsDrift(body({ vx: 4 }), { steer: 1, throttle: 0, brake: 1 })).toBe(true);
    expect(wantsDrift(body({ vx: 4 }), { steer: DRIFT_STEER, throttle: 0, brake: 1 })).toBe(true);
    expect(wantsDrift(body({ vx: 4 }), { steer: 0.29, throttle: 0, brake: 1 })).toBe(false);
    expect(wantsDrift(body({ vx: 4 }), { steer: 1, throttle: 0, brake: 0 })).toBe(false);
    expect(wantsDrift(body({ vx: DRIFT_SPEED }), { steer: 1, throttle: 0, brake: 1 })).toBe(false);
    // Speed along the nose counts.
    expect(wantsDrift(body({ vy: 4, h: Math.PI / 2 }), { steer: -1, throttle: 0, brake: 1 })).toBe(true);
    expect(wantsDrift(body({ vy: 4 }), { steer: -1, throttle: 0, brake: 1 })).toBe(false);
    expect(slide('buggy', 'floor', 0, 40).speed).toBeLessThan(1.5);
  });
});

describe('uneven ground', () => {
  it('pushes the nose to and fro by its roughness and the speed, the same way at the same place, and never on a floor', () => {
    const push = (o: Partial<CarBody>, rough: number) => {
      const car = body(o);
      shake(car, rough);
      return car.w;
    };
    expect(push({ x: 1.3, y: 0.4, vx: 5 }, 0)).toBe(0);
    const one = push({ x: 1.3, y: 0.4, vx: 2 }, 0.5);
    expect(one).not.toBe(0);
    expect(push({ x: 1.3, y: 0.4, vy: -2 }, 0.5)).toBe(one);
    expect(push({ x: 1.3, y: 0.4, vx: 4 }, 0.25)).toBeCloseTo(one, 12);
    expect(push({ x: 1.3, y: 0.4, vx: 60 }, 0.5)).toBeCloseTo(one * 3, 12);
    const many = Array.from({ length: 2000 }, (_, i) => push({ x: (i * 0.37) % 9, y: (i * 0.53) % 7, vx: 6 }, 1));
    expect(Math.max(...many)).toBeGreaterThan(0.5);
    expect(Math.min(...many)).toBeLessThan(-0.5);
    // No side is favoured.
    expect(Math.abs(many.reduce((a, b) => a + b, 0) / many.length)).toBeLessThan(0.03);
    expect(SURFACES.floor.rough + SURFACES.tiles.rough + SURFACES.carpet.rough).toBe(0);
    expect(SURFACES.gravel.rough).toBe(Math.max(...Object.values(SURFACES).map((s) => s.rough)));
  });
});

describe('a wall across the way', () => {
  type Way = readonly [readonly [number, number], readonly [number, number]];
  const met = ([p, q]: Way, w: typeof wall) => crosses(p[0], p[1], q[0], q[1], w);
  const wall = { ax: 2, ay: 1, bx: 4, by: 5 };
  it('is met whichever way one goes, and however the wall is drawn', () => {
    const back = { ax: 4, ay: 5, bx: 2, by: 1 };
    for (const w of [wall, back])
      for (const way of [[[1, 4], [5, 2]], [[5, 2], [1, 4]], [[0, 3], [9, 3.5]], [[3, 0], [2.5, 6]]] satisfies Way[]) expect(met(way, w), `${way}`).toBe(true);
  });

  it('is not met by a way that ends before it, begins behind it or passes either end', () => {
    for (const way of [[[1, 4], [2.5, 3.5]], [[4, 3], [6, 2]], [[1, 0], [6, 0.5]], [[2, 6], [6, 5.5]], [[0, 0], [1, 2]]] satisfies Way[]) {
      expect(met(way, wall), `${way}`).toBe(false);
      expect(met([way[1], way[0]], wall), `${way} back`).toBe(false);
    }
  });

  it('is not met by who only touches it or its end', () => {
    expect(crosses(1, 3, 3, 3, wall)).toBe(false);
    expect(crosses(3, 3, 1, 3, wall)).toBe(false);
    expect(crosses(0, 1, 9, 1, wall)).toBe(false);
    expect(crosses(0, 5, 9, 5, wall)).toBe(false);
  });
});
