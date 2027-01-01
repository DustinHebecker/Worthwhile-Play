// @vitest-environment jsdom
/** Loopings, and what goes by the beat of the race clock: the toaster and the burners in the kitchen. */
import fc from 'fast-check';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { NO_BOOST } from '../src/boosters';
import { CAR_IDS } from '../src/cars';
import { clearOfLoops, enters, fromLoop, inBlindEnd, launch, loopPose, loopSpot, rideOn, validRide, type LoopRide } from '../src/loops';
import { whereIs } from '../src/mishap';
import { inBeat, softAt } from '../src/movers';
import { NO_INPUT } from '../src/physics';
import { layTrack } from '../src/plan';
import { drawPreview } from '../src/preview';
import { isValidState, migrateState, newRace, startCountdown, step, trackById, type CarState, type RaceState } from '../src/rules';
import { compileTrack, divider, laneAt, LANES, windowOf, type CompiledTrack } from '../src/track';
import { at, reference, started } from './drive';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const ID = 'skate-park-5';
let t: CompiledTrack;
let foot: number;
let lane: number;
beforeAll(() => {
  t = trackById(ID);
  foot = t.loops[0]!.sample;
  lane = t.loops[0]!.lane;
});
/** The player before the foot of the loop, on the lane in (or `off` metres left of the middle). */
const before = (samples: number, v: number, off = -lane / 2): RaceState => started(ID, { ...at(ID, foot - samples, off, v), nextGate: t.gateSample.findIndex((s) => s > foot - samples) });
const me = (r: RaceState): CarState => r.cars[0]!;

describe('the lanes at a loop', () => {
  it('are kept apart by one line from the left edge to the middle and on to the right edge', () => {
    expect(divider(-LANES, 1.2)).toBeCloseTo(1.2, 9);
    expect(divider(LANES, 1.2)).toBeCloseTo(-1.2, 9);
    for (const d of [-6, -3, 0, 6]) expect(divider(d, 1.2)).toBeCloseTo(0, 9);
    expect(divider(-16, 1.2)).toBeCloseTo(0.6, 9);
    for (let d = -LANES; d < LANES; d++) expect(divider(d + 1, 1)).toBeLessThanOrEqual(divider(d, 1));
  });

  it('computer drivers go in on the right and come out on the left', () => {
    expect([laneAt(-LANES - 1), laneAt(-20), laneAt(0), laneAt(8), laneAt(9), laneAt(LANES), laneAt(LANES + 1)]).toEqual([0, -1, -1, -1, 1, 1, 0]);
    const off = (i: number) => {
      const [p, c, g] = [t.path[i]!, t.centre[i]!, t.tangent[i]!];
      return -(p[0] - c[0]) * g[1] + (p[1] - c[1]) * g[0];
    };
    for (const d of [-12, -5, 0]) expect(off(foot + d)).toBeLessThan(divider(d, lane) - 0.39);
    for (const d of [10, 20]) expect(off(foot + d)).toBeGreaterThan(divider(d, lane) + 0.39);
  });

  it('straight ahead with the foot down, from any place on the road and from the grid, the barrier leads into the loop', () => {
    for (const w of [t, ...t.ways.map((o) => o.track)]) expect(w.walls.filter((s) => s.lane).length, w.id).toBe(2 * LANES);
    for (const f of [-0.8, -0.3, 0.1, 0.5, 0.85]) {
      let r = started(ID, { ...at(ID, foot - 42, f * lane, 5), nextGate: t.gateSample.findIndex((s) => s > foot - 42) });
      for (let i = 0; i < 400 && !me(r).loop; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
      expect(me(r).loop, String(f)).toBeDefined();
    }
    let r = startCountdown(newRace({ seed: 4, track: ID, laps: 3, opponents: 3 }));
    const rode = new Set<number>();
    for (let i = 0; i < 180 + 700; i++) {
      r = step(r, { ...NO_INPUT, throttle: 1 });
      r.cars.forEach((c, k) => c.loop && rode.add(k));
    }
    expect([...rode].sort()).toEqual([0, 1, 2, 3]);
  });

  it('nobody gets past beside the loop: every car on the road is led onto the lane in (property)', () => {
    fc.assert(
      fc.property(fc.double({ min: -0.85, max: 0.85, noNaN: true }), fc.double({ min: -0.5, max: 0.5, noNaN: true }), fc.double({ min: 1, max: 7, noNaN: true }), (f, turn, v) => {
        let r = started(ID, { ...at(ID, foot - 42, f * lane, v, turn), nextGate: t.gateSample.findIndex((s) => s > foot - 42) });
        let rode = false;
        for (let i = 0; i < 900 && fromLoop(t, 0, near(r)) < LANES + 4; i++) {
          r = step(r, reference(r));
          rode ||= me(r).loop !== undefined;
        }
        expect(rode).toBe(true);
        expect(fromLoop(t, 0, near(r))).toBeGreaterThanOrEqual(LANES + 4);
      }),
      { numRuns: 25 }
    );
  });
});

const near = (r: RaceState): number => {
  let best = 0;
  t.centre.forEach((c, i) => {
    if (Math.hypot(c[0] - me(r).x, c[1] - me(r).y) < Math.hypot(t.centre[best]![0] - me(r).x, t.centre[best]![1] - me(r).y)) best = i;
  });
  return best;
};

describe('a ride through a loop', () => {
  it('begins at the foot on the lane in, forwards and on the ground, and gives every car the speed it needs', () => {
    const l = t.loops[0]!;
    const [fx, fy] = l.dir;
    const car = (off: number, v: number) => ({ x: l.x + fx * 0.02 - fy * off, y: l.y + fy * 0.02 + fx * off, vx: fx * v, vy: fy * v });
    const from = (off: number): [number, number] => [l.x - fx * 0.02 - fy * off, l.y - fy * 0.02 + fx * off];
    const slow = enters(t, car(-0.6, 1), from(-0.6), 0.16)!;
    expect(slow.v).toBeCloseTo(launch(l.radius), 9);
    expect(slow.o).toBeCloseTo(l.lane / 2 - 0.6, 6);
    expect(enters(t, car(-0.6, 9), from(-0.6), 0.16)!.v).toBeCloseTo(9, 6);
    // Not on the lane out, not off the road, not backwards, not short of it.
    expect(enters(t, car(0.4, 6), from(0.4), 0.16)).toBeUndefined();
    expect(enters(t, car(-l.lane - 0.1, 6), from(-l.lane - 0.1), 0.16)).toBeUndefined();
    expect(enters(t, { ...car(-0.6, 6), x: from(-0.6)[0], y: from(-0.6)[1] }, [car(-0.6, 6).x, car(-0.6, 6).y], 0.16)).toBeUndefined();
    expect(enters(t, { ...car(-0.6, 6), x: from(-0.6)[0], y: from(-0.6)[1] }, from(-0.6), 0.16)).toBeUndefined();
    // Close to the edge it keeps its wheels on the band.
    expect(Math.abs(enters(t, car(-0.05, 6), from(-0.05), 0.16)!.o)).toBeCloseTo(l.lane / 2 - 0.16, 6);
    expect(enters(trackById('street-4'), car(-0.6, 6), from(-0.6), 0.16)).toBeUndefined();
  });

  it('goes up the front, over the top and down the back, one lane to the left, fastest at the bottom', () => {
    const l = t.loops[0]!;
    const v = launch(l.radius);
    const spot = (a: number, o = 0) => loopSpot(t, { k: 0, a, v, o });
    const local = (s: { x: number; y: number }) => [(s.x - l.x) * l.dir[0] + (s.y - l.y) * l.dir[1], -(s.x - l.x) * l.dir[1] + (s.y - l.y) * l.dir[0]] as const;
    expect(local(spot(0))[1]).toBeCloseTo(-l.lane / 2, 9);
    expect(local(spot(2 * Math.PI))[1]).toBeCloseTo(l.lane / 2, 9);
    expect(local(spot(2 * Math.PI))[0]).toBeCloseTo(0, 9);
    expect(local(spot(Math.PI / 2))).toEqual([expect.closeTo(l.radius, 9), expect.closeTo(-l.lane / 4, 9)]);
    expect(local(spot(1, 0.2))[1] - local(spot(1))[1]).toBeCloseTo(0.2, 9);
    expect(spot(Math.PI).z).toBeCloseTo(2 * l.radius, 9);
    expect(spot(Math.PI / 2).z).toBeCloseTo(l.radius, 9);
    // At the top it is still pressed against the band.
    expect(spot(Math.PI).speed ** 2 / l.radius).toBeGreaterThan(9.81 * 1.3);
    expect(spot(0).speed).toBeCloseTo(v, 9);
    expect(spot(Math.PI).speed ** 2).toBeCloseTo(v * v - 4 * 9.81 * l.radius, 6);
    expect(loopPose(t, { k: 0, a: 2, v, o: 0 })).toEqual({ z: spot(2).z, pitch: 2, foot: [l.x, l.y], radius: l.radius });
    // However slow a broken save says it was, it gets round.
    let ride: LoopRide | undefined = { k: 0, a: 0.1, v: 0, o: 0 };
    let n = 0;
    while (ride && n < 1000) {
      ride = rideOn(t, ride, 1 / 60);
      n++;
    }
    expect(n).toBeLessThan(400);
  });

  it('every car comes out beside where it went in, on the lane out, as fast, facing on; quicker ones are round sooner', () => {
    for (const car of CAR_IDS) {
      const ticks = [3, 8].map((v) => {
        let r = before(3, v);
        r = { ...r, cars: [{ ...me(r), car }] };
        let n = 0;
        while (!me(r).loop && n < 60) {
          r = step(r, { ...NO_INPUT, throttle: 1 });
          n++;
        }
        const ride = me(r).loop!;
        expect(ride.v).toBeGreaterThanOrEqual(launch(0.8) - 1e-9);
        const gate = me(r).nextGate;
        n = 0;
        while (me(r).loop && n < 200) {
          r = step(r, { ...NO_INPUT, steer: 1, throttle: 1, boost: true });
          expect(isValidState(r)).toBe(true);
          expect(me(r).nextGate).toBe(gate);
          n++;
        }
        const { i, off } = { i: near(r), off: -(me(r).x - t.loops[0]!.x) * t.loops[0]!.dir[1] + (me(r).y - t.loops[0]!.y) * t.loops[0]!.dir[0] };
        expect(Math.abs(fromLoop(t, 0, i))).toBeLessThanOrEqual(1);
        expect(off).toBeGreaterThan(0.1);
        expect(Math.hypot(me(r).vx, me(r).vy)).toBeCloseTo(ride.v, 6);
        expect(me(r).h).toBeCloseTo(Math.atan2(t.loops[0]!.dir[1], t.loops[0]!.dir[0]), 6);
        return n;
      });
      expect(ticks[0]).toBeLessThan(100);
      expect(ticks[1]).toBeLessThan(ticks[0]!);
    }
  });

  it('a save in the middle of it goes on exactly; a half-set or impossible one is refused', () => {
    let r = before(3, 6);
    while (!me(r).loop) r = step(r, { ...NO_INPUT, throttle: 1 });
    for (let i = 0; i < 20; i++) r = step(r, NO_INPUT);
    let copy = JSON.parse(JSON.stringify(r)) as RaceState;
    expect(isValidState(copy)).toBe(true);
    for (let i = 0; i < 90; i++) [r, copy] = [step(r, NO_INPUT), step(copy, NO_INPUT)];
    expect(copy).toEqual(r);
    const ride = { k: 0, a: 2, v: 7, o: 0.1 };
    expect(validRide(ride, t)).toBe(true);
    for (const bad of [null, 3, {}, { ...ride, k: 1 }, { ...ride, k: -1 }, { ...ride, k: 0.5 }, { ...ride, a: -1 }, { ...ride, a: 7 }, { ...ride, a: NaN }, { ...ride, a: undefined }, { ...ride, v: -1 }, { ...ride, v: Infinity }, { ...ride, o: 3 }, { ...ride, o: '0' }]) {
      expect(validRide(bad, t), JSON.stringify(bad)).toBe(false);
      expect(isValidState({ ...r, cars: [{ ...me(r), loop: bad }] })).toBe(false);
    }
    expect(validRide(ride, trackById('street-4'))).toBe(false);
  });

  it('races of version 5 go on unchanged as version 6', () => {
    let r = started('street-4', {});
    for (let i = 0; i < 100; i++) r = step(r, reference(r));
    const five = { ...JSON.parse(JSON.stringify(r)), v: 5 };
    expect(migrateState(five, 5)).toEqual(r);
    expect(migrateState({ ...five, cars: [] }, 5)).toBeUndefined();
  });

  it('whoever leaps over the way in lands in the blind end and is set back with a run-up, whoever leaps far enough is past it', () => {
    const i = foot + 10;
    const [c, g] = [t.centre[i]!, t.tangent[i]!];
    const place = (off: number) => [c[0] - g[1] * off, c[1] + g[0] * off] as const;
    expect(inBlindEnd(t, i, -0.8)).toBe(true);
    expect(inBlindEnd(t, i, 0.4)).toBe(false);
    expect(inBlindEnd(t, foot - 5, -0.8)).toBe(false);
    expect(inBlindEnd(t, foot + LANES, -0.8)).toBe(false);
    const gate = t.gateSample.findIndex((s) => s > i);
    expect(whereIs(t, ...place(-0.8), windowOf(t, gate)).place).toBe('lost');
    expect(whereIs(t, ...place(0.4), windowOf(t, gate)).place).toBe('road');
    expect(clearOfLoops(t, foot + 3)).toBe(foot - LANES - 4);
    expect(clearOfLoops(t, foot - 40)).toBe(foot - 40);
    let r = started(ID, { ...at(ID, i, -0.8, 0), nextGate: gate });
    let n = 0;
    let back = false;
    while (n < 900 && fromLoop(t, 0, near(r)) < LANES + 4) {
      r = step(r, reference(r));
      back ||= fromLoop(t, 0, near(r)) < -LANES;
      n++;
    }
    expect(back).toBe(true);
    expect(n).toBeLessThan(500);
  });

  it('a car that has flown past gates before it is set back to the run-up passes them again', () => {
    const i = foot + 12;
    let r = started(ID, { ...at(ID, i, -0.9, 0), nextGate: t.gateSample.findIndex((s) => s > i) + 1 });
    const flown = me(r).nextGate;
    for (let n = 0; n < 60; n++) r = step(r, NO_INPUT);
    expect(fromLoop(t, 0, near(r))).toBeLessThan(-5);
    expect(me(r).nextGate).toBeLessThan(flown);
    for (let n = 0; n < 500 && me(r).nextGate <= flown; n++) r = step(r, reference(r));
    expect(me(r).nextGate).toBe(flown + 1);
  });

  it('elsewhere on the same track a car set back keeps its gates: after two falls at a gap it is set down behind it', () => {
    const pit = t.pit.indexOf(true);
    const g = t.gateSample.findIndex((s) => s > pit);
    let r = started(ID, { ...at(ID, pit + 3, 0, 0), nextGate: g, falls: 2, out: 2 });
    r = step(step(r, NO_INPUT), NO_INPUT);
    expect(near(r)).toBeGreaterThan(t.pit.lastIndexOf(true));
    expect(me(r).nextGate).toBeGreaterThanOrEqual(g);
    // Fewer falls: before the gap again, the gate behind it still to come.
    let s = started(ID, { ...at(ID, pit + 3, 0, 0), nextGate: g, falls: 1, out: 2 });
    s = step(step(s, NO_INPUT), NO_INPUT);
    expect(near(s)).toBeLessThan(pit);
    expect(me(s).nextGate).toBe(g);
  });

  it('nothing on the road touches a car in the loop: no other car, no rocket, no oil', () => {
    let r = before(3, 6);
    while (!me(r).loop) r = step(r, { ...NO_INPUT, throttle: 1 });
    const other: CarState = { ...me(r), boost: { ...NO_BOOST }, lane: 0 };
    delete other.loop;
    const alone = step({ ...r, cars: [me(r)] }, NO_INPUT);
    const crowd = step({ ...r, mode: 'race', cars: [me(r), other], oil: [{ x: me(r).x, y: me(r).y, t: 100 }], rockets: [{ x: me(r).x, y: me(r).y, vx: 1, vy: 0, t: 50, owner: 1, bounced: false }] } as RaceState, NO_INPUT);
    expect(crowd.cars[0]).toEqual(alone.cars[0]);
  });
});

describe('the picture of the place', () => {
  it('shows the looping as a ring, elsewhere none', () => {
    expect(drawPreview(ID).querySelectorAll('[data-loop]').length).toBe(2);
    expect(drawPreview('street-4').querySelectorAll('[data-loop]').length).toBe(0);
  });
});

describe('what goes by the beat', () => {
  it('a beat is on for the last share of every period', () => {
    const beat = { period: 100, on: 0.3 };
    expect([0, 69, 70, 99, 100, 170, -1].map((n) => inBeat(beat, n))).toEqual([false, false, true, true, false, true, true]);
    expect(inBeat({ ...beat, phase: 70 }, 0)).toBe(true);
  });

  it('a spring with a beat throws a car up only while it is on', () => {
    const track = () => compileTrack(layTrack({ id: 'p', width: 2, gates: 8, start: [2, 0], corners: [[20, 0, 1], [20, 6, 1], [0, 6, 1], [0, 0, 1]], pads: [], kicks: [[[6, 0], 3], [[9, 0], 3, { period: 60, on: 0.5 }]] }));
    expect(track().ramps.map((r) => r.every)).toEqual([undefined, { period: 60, on: 0.5 }]);
    const id = 'kitchen-4';
    const k = trackById(id);
    const toaster = k.ramps.find((r) => r.every)!;
    const flies = (tick: number): boolean => {
      let r: RaceState = { ...started(id, at(id, toaster.sample - 1, 0, 4)), tick };
      for (let i = 0; i < 4; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
      return r.cars[0]!.boost.z > 0.05;
    };
    expect(flies(toaster.every!.period * 0.85)).toBe(true);
    expect(flies(toaster.every!.period * 0.2)).toBe(false);
    // The slices stand up while it throws.
    const slices = k.movers.filter((m) => m.period === toaster.every!.period);
    expect(slices).toHaveLength(2);
    for (const m of slices) expect(1 - m.press!.down).toBeCloseTo(toaster.every!.on, 9);
  });

  it('a burner is ground of its own only while it burns, and at least half of them are out at any time', () => {
    const k = trackById('kitchen-4');
    const burners = k.movers.filter((m) => m.soft === 'carpet');
    expect(burners).toHaveLength(4);
    const lit = (tick: number) => burners.filter((m) => softAt(k, tick, m.path[0]![0], m.path[0]![1]) === 'carpet').length;
    const all = Array.from({ length: 60 }, (_, i) => lit(i * 10));
    expect(Math.max(...all)).toBe(2);
    expect(Math.min(...all)).toBeLessThanOrEqual(2);
    for (const m of burners) {
      const own = Array.from({ length: 60 }, (_, i) => softAt(k, i * 10, m.path[0]![0], m.path[0]![1]) !== undefined);
      expect(own).toContain(true);
      expect(own).toContain(false);
    }
  });
});
