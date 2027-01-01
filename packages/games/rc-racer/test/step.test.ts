/** What one tick of a race does to cars and rockets where roads part, things move and the place ends. */
import { describe, expect, it } from 'vitest';
import { NO_BOOST } from '../src/boosters';
import { NO_INPUT } from '../src/physics';
import { cruise, step, trackById, type CarState, type RaceState } from '../src/rules';
import type { CompiledTrack, MoverDef } from '../src/track';
import { at, started } from './drive';

const player = (r: RaceState): CarState => r.cars[0]!;
const boost = (o: Partial<CarState['boost']>) => ({ ...NO_BOOST, ...o });

describe('a car where another way leaves the road and joins it again', () => {
  const ID = 'factory-4';
  /** Standing on the way itself, half way along it, and on the road just behind the place where both meet again. */
  const spots = () => {
    const t = trackById(ID);
    const w = t.ways[0]!;
    const s = Math.floor(w.from + (w.to - w.from) / 2);
    const [c, g] = [w.track.centre[s]!, w.track.tangent[s]!];
    const onWay = { x: c[0], y: c[1], h: Math.atan2(g[1], g[0]), lap: 1, nextGate: w.track.gateSample.findIndex((k) => k > s) };
    return { onWay, onRoad: at(ID, w.joins + 6, 0, 0) };
  };

  it('is on the way as soon as it stands on it, and off it again on the road', () => {
    const { onWay, onRoad } = spots();
    expect(player(step(started(ID, onWay), NO_INPUT)).way).toBe(1);
    expect(player(step(started(ID, { ...onWay, way: 1 }), NO_INPUT)).way).toBe(1);
    expect(player(step(started(ID, { ...onRoad, way: 1 }), NO_INPUT))).not.toHaveProperty('way');
    expect(player(step(started(ID, onRoad), NO_INPUT))).not.toHaveProperty('way');
  });

  it('stays where it was counted while it lies beside the track, and changes again once it is put back', () => {
    const { onWay, onRoad } = spots();
    expect(player(step(started(ID, { ...onWay, out: 9 }), NO_INPUT)).way).toBeUndefined();
    expect(player(step(started(ID, { ...onRoad, way: 1, out: 9 }), NO_INPUT)).way).toBe(1);
    expect(player(step(started(ID, { ...onWay, out: -9 }), NO_INPUT)).way).toBe(1);
  });
});

describe('a car in the way of something that moves', () => {
  const ID = 'street-4';
  /** Runs `f` with only this moving thing on the track. */
  const withMover = <T>(def: MoverDef, f: () => T): T => {
    const t = trackById(ID) as { movers: readonly MoverDef[] };
    const own = t.movers;
    t.movers = [def];
    try {
      return f();
    } finally {
      t.movers = own;
    }
  };
  /** A level piece of road with barriers on both sides, its middle and its left-hand side. */
  const place = () => {
    const t = trackById(ID);
    const flat = (i: number) => [-20, -10, 0, 10, 20].every((k) => !t.openLeft[i + k] && !t.openRight[i + k] && t.height[i + k] === 0 && Math.abs(t.tangent[i + k]![0] * t.tangent[i]![0] + t.tangent[i + k]![1] * t.tangent[i]![1]) > 0.9999 && t.bowl[i + k] === 0);
    const s = t.centre.findIndex((_, i) => i > 30 && i < t.centre.length - 30 && flat(i));
    expect(s).toBeGreaterThan(0);
    const [c, g] = [t.centre[s]!, t.tangent[s]!];
    return { t, s, left: (m: number) => [c[0] - g[1] * m, c[1] + g[0] * m] as const, offset: (r: CarState) => (r.x - c[0]) * -g[1] + (r.y - c[1]) * g[0] };
  };
  const still = (p: readonly [number, number], radius = 0.3, more: Partial<MoverDef> = {}): MoverDef => ({ path: [p], period: 100, parts: [{ back: 0, radius }], ...more });

  it('is pushed out of it on the ground, not while it lies beside the track, not under or above it', () => {
    const { s, left, offset } = place();
    const push = (patch: Partial<CarState>, more: Partial<MoverDef> = {}) => withMover(still(left(-0.3), 0.3, more), () => offset(player(step(started(ID, { ...at(ID, s, 0, 0), ...patch }), NO_INPUT))));
    expect(push({})).toBeGreaterThan(0.05);
    expect(push({ out: -5 })).toBeGreaterThan(0.05);
    expect(push({ out: 9 })).toBeCloseTo(0, 6);
    expect(push({}, { z: 0.8 })).toBeCloseTo(0, 6);
    // In the air it reaches things that hang there and passes over those on the ground.
    expect(push({ boost: boost({ z: 0.7 }) }, { z: 0.8 })).toBeGreaterThan(0.05);
    expect(push({ boost: boost({ z: 1.4 }) })).toBeCloseTo(0, 6);
  });

  it('meets it where it is at the end of the tick', () => {
    const { s, left, offset } = place();
    // There and back in four ticks: of those around tick 41 only that one has it at the car.
    const swing = (phase: number) => withMover(still(left(-0.3), 0.3, { path: [left(-0.3), left(-6)], period: 4, phase }), () => offset(player(step({ ...started(ID, at(ID, s, 0, 0)), tick: 40 }, NO_INPUT))));
    expect(swing(3)).toBeGreaterThan(0.05);
    for (const phase of [0, 1, 2]) expect(swing(phase)).toBeCloseTo(0, 6);
  });

  it('is never pushed through a barrier', () => {
    const { t, s, left, offset } = place();
    const edge = t.half[s]!;
    const car = started(ID, at(ID, s, edge - 0.16, 0));
    const end = withMover(still(left(edge - 0.5), 0.4), () => offset(player(step(car, NO_INPUT))));
    expect(end).toBeLessThan(edge - 0.13);
  });

  it('is left alone when it rolls on after the finish; the others are not', () => {
    const { s, left, offset } = place();
    const base = started(ID, at(ID, s, 0, 0));
    const other: CarState = { ...player(base), ...at(ID, s, 0, 0) };
    const far = at(ID, s + 15, 0, 0);
    const end = (patch: readonly [Partial<CarState>, Partial<CarState>]) =>
      withMover(still(left(-0.3)), () => cruise({ ...base, phase: 'finished', cars: [{ ...other, ...patch[0] }, { ...other, ...patch[1] }] }).cars.map(offset));
    // It only steers a little by itself.
    expect(Math.abs(end([{}, far])[0]!)).toBeLessThan(0.005);
    expect(end([far, {}])[1]).toBeGreaterThan(0.05);
  });
});

describe('jumps and landings in a race', () => {
  it('a spring throws up the cars of its own stretch of road only', () => {
    const ID = 'kids-room-4';
    const t = trackById(ID);
    const spring = t.ramps.find((r) => r.kick)!;
    const over = (nextGate?: number) => {
      const car = at(ID, spring.sample - 1, 0, 9);
      const r = step(started(ID, { ...car, ...(nextGate === undefined ? {} : { nextGate }) }), NO_INPUT);
      return player(r).boost.vz;
    };
    expect(over()).toBeGreaterThan(1);
    const gate = at(ID, spring.sample - 1, 0, 0).nextGate!;
    expect(over((gate + Math.floor(t.gates.length / 2)) % t.gates.length)).toBeLessThanOrEqual(0);
  });

  it('a car sideways in the air rolls over when it lands, not before', () => {
    const ID = 'street-4';
    const turned = (z: number) => {
      const p = at(ID, 40, 0, 4);
      return player(step(started(ID, { ...p, h: p.h! + Math.PI / 2, boost: boost({ z, vz: -4.5 }) }), NO_INPUT));
    };
    expect(turned(0.02).tip).toBeGreaterThan(0);
    expect(turned(0.02).boost.z).toBe(0);
    expect(turned(1).tip).toBeUndefined();
  });
});

describe('a rocket at the end of the place', () => {
  const fly = (id: string, x: number, y: number, g?: number) => {
    const s = { ...started(id, at(id, 40, 0, 0)), pickups: 'fixed' as const, pads: trackById(id).pads.map(() => 9) };
    return step({ ...s, rockets: [{ x, y, vx: 0, vy: 0, t: 50, owner: 0, bounced: false, ...(g === undefined ? {} : { g }) }] }, NO_INPUT).rockets;
  };
  const beyond = (t: CompiledTrack, by: number) => {
    const { minX, maxX, minY, maxY } = t.bounds;
    const [mx, my] = [(minX + maxX) / 2, (minY + maxY) / 2];
    return [[minX - by, my], [maxX + by, my], [mx, minY - by], [mx, maxY + by]] as const;
  };

  it('is gone a little beyond the track on every side, further out where one can drive beside the road', () => {
    for (const [id, spare] of [['garden-4', trackById('garden-4').verge + 1.5], ['garden-5', 1], ['kids-room-1', 1]] as const) {
      for (const [x, y] of beyond(trackById(id), spare - 0.05)) expect(fly(id, x, y), `${id} ${x} ${y}`).toHaveLength(1);
      for (const [x, y] of beyond(trackById(id), spare + 0.05)) expect(fly(id, x, y), `${id} ${x} ${y}`).toHaveLength(0);
    }
  });

  it('knows its next gate only on tracks with roads above each other', () => {
    const [x, y] = trackById('kids-room-1').centre[100]!;
    expect(fly('kids-room-1', x, y)[0]).not.toHaveProperty('g');
    const [u, v] = trackById('garden-5').centre[200]!;
    const next = trackById('garden-5').gateSample.findIndex((k) => k > 200);
    expect(fly('garden-5', u, v, next)[0]!.g).toBe(next);
  });
});
