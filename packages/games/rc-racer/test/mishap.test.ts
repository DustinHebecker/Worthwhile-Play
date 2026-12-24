import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { autopilot, SKILLS } from '../src/ai';
import { NO_BOOST } from '../src/boosters';
import { BACK_TICKS, BESIDE, knockedOver, landsBadly, MAX_FALLS, OUT_TICKS, setBack, TIP_TICKS, VERGE, whereIs } from '../src/mishap';
import { NO_INPUT, type CarBody } from '../src/physics';
import { layTrack } from '../src/plan';
import { COUNTDOWN_TICKS, isValidState, newRace, RACE_TRACK_IDS, specOf, startCountdown, step, trackById, type CarState, type RaceState } from '../src/rules';
import { compileTrack, heightAt, levelAt, windowOf } from '../src/track';

const body = (o: Partial<CarBody>): CarBody => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, ...o });

/** An oblong: along y = 0 to the right, back along y = 8. Raised between x 6 and 14 (open on the left from 7 to 9), a gap 14–15. */
const plan = {
  id: 'oblong',
  width: 1.8,
  gates: 8,
  start: [2, 0] as const,
  corners: [[24, 0, 2], [24, 8, 2], [0, 8, 2], [0, 0, 2]] as const,
  heights: [[[3, 0], 0], [[6, 0], 0.6], [[14, 0], 0.6], [[14, 0], 0], [[15, 0], 0], [[15, 0], 0.4], [[18, 0], 0]] as const,
  open: [[[7, 0], [9, 0], 1], [[20, 8], [16, 8], 0]] as const,
  pits: [[[14.1, 0], [15, 0]]] as const,
  banks: [[[12, 8], [6, 8], 0.5]] as const,
  pads: []
};
const road = compileTrack(layTrack(plan));

describe('a track laid from a drawing', () => {
  it('starts where it should, in the driving direction, with samples every 0.1 m and rounded bends', () => {
    expect(road.centre[0]![0]).toBeCloseTo(2, 1);
    expect(road.tangent[0]![0]).toBeGreaterThan(0.999);
    road.centre.forEach((c, i) => {
      const n = road.centre[(i + 1) % road.centre.length]!;
      expect(Math.hypot(n[0] - c[0], n[1] - c[1])).toBeGreaterThan(0.09);
      expect(Math.hypot(n[0] - c[0], n[1] - c[1])).toBeLessThan(0.11);
    });
    // The corner itself is cut by the radius: (√2 − 1) · r away.
    expect(Math.min(...road.centre.map((c) => Math.hypot(c[0] - 24, c[1])))).toBeCloseTo((Math.SQRT2 - 1) * 2, 1);
  });

  it('puts things at the places named, by point or by metres from the start; the same place twice is a step', () => {
    expect(heightAt(road, 4.5, 0)).toBeCloseTo(0.3, 2);
    expect(heightAt(road, 10, 0)).toBeCloseTo(0.6, 9);
    expect(heightAt(road, 13.95, 0)).toBeCloseTo(0.6, 2);
    expect(heightAt(road, 14.15, 0)).toBe(0);
    const metres = layTrack({ ...plan, heights: [], open: [], pits: [], banks: [], obstacles: [[5, 0.1, 0.3]], pads: [[12, 'oil', 'turbo', 'spring']] });
    expect(metres.obstacles).toEqual([{ sample: 50, offset: 0.1, radius: 0.3 }]);
    expect(metres.pads!.map((p) => [p.sample, p.kind])).toEqual([[120, 'oil'], [120, 'turbo'], [120, 'spring']]);
    expect(metres.pads![0]!.offset).toBe(-metres.pads![2]!.offset);
  });

  it('refuses a radius that does not fit', () => {
    expect(() => layTrack({ ...plan, corners: [[4, 0, 3], [4, 4, 3], [0, 4, 3], [0, 0, 3]] })).toThrow(/corners 0 and 1.*radius/);
    expect(() => layTrack({ ...plan, corners: [[4, 0, 5], [4, 4, 1], [0, 4, 1], [0, 0, 1]] })).toThrow(/corner 0.*radius/);
  });
});

describe('where a car is', () => {
  it('on the road, beside it where it is open and level, lost below a raised road, over a gap and too far away', () => {
    expect(whereIs(road, 10, 0.5)).toEqual({ place: 'road', level: expect.closeTo(0.6, 9) });
    expect(whereIs(road, 8, 1.2)).toEqual({ place: 'lost', level: 0 });
    expect(whereIs(road, 14.5, 0).place).toBe('lost');
    // The level opening on the way back.
    expect(whereIs(road, 18, 8 + 0.9 + VERGE - 0.05).place).toBe('beside');
    expect(whereIs(road, 18, 8 + 0.9 + VERGE + 0.05).place).toBe('lost');
    // Behind a barrier.
    expect(whereIs(road, 22, 9.2).place).toBe('lost');
    expect(BESIDE.speed).toBeLessThan(0.6);
    // A track without edges never asks.
    const safe = trackById('garden-1');
    expect(whereIs(safe, 1e3, 1e3)).toEqual({ place: 'road', level: 0 });
  });

  it('a bank rises from its lower to its outer edge', () => {
    const i = road.centre.findIndex((c, k) => k > 300 && c[0] < 9);
    // Heading left (−x), left is −y; the left edge is the higher one.
    expect(levelAt(road, i, -0.9)).toBeCloseTo(0, 9);
    expect(levelAt(road, i, 0)).toBeCloseTo(0.45, 2);
    expect(levelAt(road, i, 0.9)).toBeCloseTo(0.9, 2);
    expect(heightAt(road, 9, 7.1)).toBeCloseTo(0.9, 2);
    expect(heightAt(road, 9, 8.9)).toBeCloseTo(0, 2);
  });
});

describe('the way back', () => {
  it('leads a little behind the place, before a gap with a run-up, never past the next gate, or beyond the gap after too many falls', () => {
    const put = (x: number, y: number, over?: boolean, gate?: number) => {
      const car = body({ x, y, h: 2, vx: -3, w: 4 });
      setBack(road, car, undefined, over, gate);
      expect(car.h).toBeCloseTo(0, 6);
      expect(car.w).toBe(0);
      expect(car.vx).toBeGreaterThan(1);
      expect(Math.abs(car.y)).toBeLessThan(0.6);
      return car.x;
    };
    expect(put(10, 1.5)).toBeCloseTo(8.6, 0);
    expect(put(14.6, 0)).toBeLessThan(8.5);
    // Just short of the far edge it still counts as the gap.
    expect(put(15.3, 0)).toBeLessThan(8.5);
    expect(put(14.6, 0, true)).toBeGreaterThan(15.1);
    expect(put(10, 1.5, false, 50)).toBeCloseTo(5.9, 0);
  });
});

describe('rolling over', () => {
  it('takes a hard landing sideways or a hard knock from the side', () => {
    const sideways = body({ h: Math.PI / 2, vx: 4 });
    expect(landsBadly(sideways, -2.5)).toBe(true);
    expect(landsBadly(sideways, -1.5)).toBe(false);
    expect(landsBadly(body({ h: Math.PI / 2, vx: 1 }), -3)).toBe(false);
    expect(landsBadly(body({ vx: 4 }), -3)).toBe(false);
    expect(landsBadly(body({ vx: -4 }), -3)).toBe(false);
    expect(knockedOver(body({}), 0, 4)).toBe(true);
    expect(knockedOver(body({}), 0, -4)).toBe(true);
    expect(knockedOver(body({}), 5, 1)).toBe(false);
    expect(knockedOver(body({ h: Math.PI / 2 }), 4, 0)).toBe(true);
  });
});

const KIDS = 'kids-room-3';
const started = (track: string, patch: Partial<CarState>): RaceState => {
  let r = startCountdown(newRace({ seed: 1, track, mode: 'time', laps: 3 }));
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  return { ...r, cars: [{ ...r.cars[0]!, ...patch }] };
};
/** Puts the player at a sample, with the gate that fits. */
const at = (id: string, sample: number, off: number, v: number, turn = 0): Partial<CarState> => {
  const t = trackById(id);
  const [c, g] = [t.centre[sample]!, t.tangent[sample]!];
  const h = Math.atan2(g[1], g[0]) + turn;
  const next = t.gateSample.findIndex((s) => s > sample);
  return { x: c[0] - g[1] * off, y: c[1] + g[0] * off, h, vx: Math.cos(h) * v, vy: Math.sin(h) * v, lap: 1, nextGate: Math.max(0, next) };
};

describe('in a race', () => {
  const kids = trackById(KIDS);
  // On the railway high above the floor, where both sides are open.
  const bridge = kids.openLeft.findIndex((o, i) => o && kids.openRight[i]) + 12;

  it('a car that drives over an open edge falls, lies there and stands on the road again, a little behind', () => {
    let r = started(KIDS, at(KIDS, bridge, 0, 4, Math.PI / 2));
    let fell = 0;
    let deepest = 0;
    for (let i = 0; i < 240; i++) {
      r = step(r, { ...NO_INPUT, throttle: 1 });
      const c = r.cars[0]!;
      expect(isValidState(r)).toBe(true);
      deepest = Math.min(deepest, c.boost.vz);
      if (c.out === OUT_TICKS) fell++;
      if (c.out === -BACK_TICKS) break;
    }
    expect(fell).toBe(1);
    expect(deepest).toBeLessThan(-3);
    const c = r.cars[0]!;
    expect(whereIs(kids, c.x, c.y, windowOf(kids, c.nextGate)).place).toBe('road');
    expect(c.falls).toBe(1);
    // It can go on at once.
    for (let i = 0; i < BACK_TICKS; i++) r = step(r, NO_INPUT);
    expect(r.cars[0]!.out).toBeUndefined();
  });

  it('under a bridge the road below is a road of its own: no wall, height or car of the one above touches a car there', () => {
    const cross = kids.centre.findIndex((c, i) => i > 600 && kids.centre.some((d, k) => Math.abs(k - i) > 100 && kids.height[k]! > 0.9 && Math.hypot(c[0] - d[0], c[1] - d[1]) < 0.08));
    expect(cross).toBeGreaterThan(600);
    let r = started(KIDS, at(KIDS, cross - 12, 0, 4));
    for (let i = 0; i < 40; i++) {
      r = step(r, { ...NO_INPUT, throttle: 1 });
      expect(r.cars[0]!.boost.z).toBe(0);
      expect(Math.hypot(r.cars[0]!.vx, r.cars[0]!.vy)).toBeGreaterThan(3.8);
    }
    const w = windowOf(kids, r.cars[0]!.nextGate);
    expect(heightAt(kids, kids.centre[cross]![0], kids.centre[cross]![1], w)).toBeLessThan(0.05);
  });

  it('a car that rolls over cannot be steered for a moment, then stands on its wheels facing the way the race goes', () => {
    let r = started(KIDS, { ...at(KIDS, 30, 0, 3), tip: TIP_TICKS, h: 2.5 });
    const h = r.cars[0]!.h;
    for (let i = 0; i < TIP_TICKS - 1; i++) {
      r = step(r, { steer: 1, throttle: 1, brake: 0 });
      expect(r.cars[0]!.h).toBeCloseTo(h, 6);
    }
    r = step(r, NO_INPUT);
    expect(r.cars[0]!.tip).toBeUndefined();
    expect(Math.abs(r.cars[0]!.h)).toBeLessThan(0.05);
    expect(isValidState(r)).toBe(true);
  });

  it('nobody gets stuck at a gap: after falling twice a car goes on behind it', () => {
    const pit = kids.pit.indexOf(true);
    let r = started(KIDS, at(KIDS, pit - 6, 0, 1));
    let falls = 0;
    for (let i = 0; i < 1500; i++) {
      // Far too slow for the jump, every time.
      const c = r.cars[0]!;
      const slow = Math.hypot(c.vx, c.vy) > 1.4;
      r = step(r, { ...autopilot(c, specOf(r, 0), kids, SKILLS.easy), throttle: slow ? 0 : 1, brake: slow ? 0.3 : 0 });
      if (r.cars[0]!.out === OUT_TICKS) falls++;
      if ((r.cars[0]!.x > 11 && r.cars[0]!.y > 11.5) || falls > MAX_FALLS + 1) break;
    }
    expect(falls).toBe(MAX_FALLS);
    expect(r.cars[0]!.x).toBeGreaterThan(11);
  });

  it('a step is a wall from below: a car that drives at it backwards does not climb it but is turned round', () => {
    const field = trackById('field-3');
    const edge = field.height.findIndex((h, i) => h > 0.9 && field.height[i + 1]! < 0.1);
    let r = started('field-3', at('field-3', edge + 8, 0.1, 2, Math.PI - 0.2));
    r.cars[0]!.nextGate = field.gateSample.findIndex((s) => s > edge + 8);
    let turned = false;
    for (let i = 0; i < 300; i++) {
      r = step(r, { ...NO_INPUT, throttle: 1 });
      const c = r.cars[0]!;
      if (!turned) expect(whereIs(field, c.x, c.y).level).toBeLessThan(0.02);
      const t = field.tangent[edge + 8]!;
      turned ||= Math.cos(c.h) * t[0] + Math.sin(c.h) * t[1] > 0;
    }
    expect(turned).toBe(true);
  });

  it('a car that rolls over just after it was set back leaves a state that can be saved', () => {
    let r = started(KIDS, { ...at(KIDS, 30, 0, 1), out: -2, tip: 20 });
    for (let i = 0; i < 5; i++) {
      r = step(r, NO_INPUT);
      expect(isValidState(r)).toBe(true);
    }
    expect(r.cars[0]!.out).toBeUndefined();
    expect(r.cars[0]!.tip).toBe(15);
  });

  it('a car set back stays on its own stretch, even if another one is nearer', () => {
    const field = trackById('field-3');
    const g = field.gateSample[19]!;
    // Beside the stretch at sample 495, which comes much earlier.
    const car = body({ x: field.centre[495]![0], y: field.centre[495]![1] });
    const i = setBack(field, car, undefined, false, g);
    expect(i).toBeGreaterThan(g - 140);
    expect(i).toBeLessThan(g);
  });

  it('a car that backs up further and further is set back on its stretch instead of leaving the world', () => {
    for (const id of RACE_TRACK_IDS) {
      let r = startCountdown(newRace({ seed: 1, track: id, laps: 3, mode: 'time' }));
      for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
      const b = trackById(id).bounds;
      let away = 0;
      for (let i = 0; i < 1800; i++) {
        r = step(r, { ...NO_INPUT, brake: 1 });
        const c = r.cars[0]!;
        away = Math.max(away, b.minX - c.x, c.x - b.maxX, b.minY - c.y, c.y - b.maxY);
      }
      expect(isValidState(r), id).toBe(true);
      expect(away, id).toBeLessThan(2);
    }
  });

  it('whatever the player does, on any track: the state stays valid and the car comes back to the road (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom(...RACE_TRACK_IDS), fc.nat(700), fc.array(fc.record({ steer: fc.constantFrom(-1, 0, 1), brake: fc.constantFrom(0, 0, 1), ticks: fc.integer({ min: 5, max: 60 }) }), { minLength: 3, maxLength: 8 }), fc.boolean(), fc.boolean(), (id, from, moves, spring, back) => {
        const t = trackById(id);
        let sample = from % t.centre.length;
        // Not over a gap and not inside an obstacle, where no car can get.
        const taken = (i: number) => t.pit[i] || t.obstacles.some((o) => Math.hypot(o.x - t.centre[i]![0], o.y - t.centre[i]![1]) < o.radius + 0.3);
        while (taken(sample)) sample = (sample + 1) % t.centre.length;
        let r = started(id, at(id, sample, 0, 4));
        if (spring) r = { ...r, cars: [{ ...r.cars[0]!, boost: { ...NO_BOOST, held: 'spring' } }] };
        for (const m of moves) for (let i = 0; i < m.ticks; i++) r = step(r, { steer: m.steer, throttle: m.brake ? 0 : 1, brake: m.brake, boost: true });
        if (back) for (let i = 0; i < 600; i++) r = step(r, { ...NO_INPUT, steer: Math.sin(i / 50) * 0.3, brake: 1 });
        expect(isValidState(r), id).toBe(true);
        // Let the computer take over: within ten seconds the car is on the road and gets on.
        const gate = r.cars[0]!.nextGate;
        let passed = false;
        for (let i = 0; i < 600 && !passed; i++) {
          r = step(r, autopilot(r.cars[0]!, specOf(r, 0), t, SKILLS.easy));
          passed = r.cars[0]!.nextGate !== gate;
        }
        expect(passed, `${id} from ${sample}`).toBe(true);
        expect(isValidState(r), id).toBe(true);
      }),
      { numRuns: 60 }
    );
  });
});
