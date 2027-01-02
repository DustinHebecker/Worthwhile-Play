import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { autopilot, SKILLS } from '../src/ai';
import { bounce, NO_BOOST } from '../src/boosters';
import { CAR_IDS, carSpec } from '../src/cars';
import { whereIs } from '../src/mishap';
import { NO_INPUT, type CarBody } from '../src/physics';
import { layTrack, type Plan } from '../src/plan';
import { environmentOf, isValidState, progress, RACE_TRACK_IDS, step, trackById } from '../src/rules';
import { compileTrack, groundVelocity, heightAt, levelAt, slopeAt, trackOn, wayAt, windowOf, type CompiledTrack, type CompiledWay } from '../src/track';
import { at, reference, started } from './drive';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

/** A rectangle of 12 × 6 m with a way across it, one metre wide. */
const plan: Plan = {
  id: 'plan',
  width: 2,
  gates: 12,
  pace: 0.9,
  layered: true,
  start: [4, 0],
  corners: [[12, 0, 1.5], [12, 6, 1.5], [0, 6, 1.5], [0, 0, 1.5]],
  heights: [[[8, 6], 0], [[6, 6], 0.4], [[4, 6], 0]],
  floors: [[[12, 2], [12, 4], 'sand']],
  pads: [[[6, 0], 'turbo', 'oil', 'rocket']],
  ways: [{ instead: [0, 1], corners: [[9, 0, 1.2], [9, 6, 1.2]], widths: [[[9, 2.4], 1], [[9, 3.6], 1]], floors: [[[9, 2.4], [9, 3.6], 'mud']], obstacles: [[[9, 3], 0, 0.1]] }]
};
// Tracks are made inside the tests, never while the file loads: else mutation testing runs every test for every change in track.ts.
let short: CompiledTrack;
let way: CompiledWay;
beforeEach(() => {
  short = compileTrack(layTrack(plan));
  way = short.ways[0]!;
});

describe('width that changes', () => {
  let t: CompiledTrack;
  beforeEach(() => {
    t = compileTrack(layTrack({ ...plan, ways: [], widths: [[[4, 0], 2], [[8, 0], 3], [[8, 6], 1.4]] }));
  });

  it('goes from place to place without a jump, and gates, walls and pads go with it', () => {
    const near = (x: number, y: number) => t.centre.findIndex((c) => Math.hypot(c[0] - x, c[1] - y) < 0.06);
    expect(t.half[near(4, 0)]! * 2).toBeCloseTo(2, 2);
    expect(t.half[near(6, 0)]! * 2).toBeCloseTo(2.5, 1);
    expect(t.half[near(8, 0)]! * 2).toBeCloseTo(3, 2);
    expect(t.half[near(8, 6)]! * 2).toBeCloseTo(1.4, 2);
    t.half.forEach((h, i) => {
      expect(Math.abs(t.half[(i + 1) % t.half.length]! - h)).toBeLessThan(0.05);
      expect(Math.hypot(t.left[i]![0] - t.centre[i]![0], t.left[i]![1] - t.centre[i]![1])).toBeCloseTo(h, 9);
      expect(Math.hypot(t.right[i]![0] - t.centre[i]![0], t.right[i]![1] - t.centre[i]![1])).toBeCloseTo(h, 9);
    });
    t.gates.forEach((g, k) => expect(Math.hypot(g.ax - g.bx, g.ay - g.by)).toBeCloseTo(2 * t.half[t.gateSample[k]!]!, 9));
    // Pads spread with the road, and stay on it where it is getting wider.
    expect(t.pads[0]!.offset).toBeCloseTo(2 * 0.28, 2);
  });

  it('counts for what is road and what is not', () => {
    const open = compileTrack(layTrack({ ...plan, ways: [], widths: [[[4, 0], 2], [[8, 0], 3], [[8, 6], 1.4]], open: [[[5, 0], [9, 0], 0]], verge: 0.5 }));
    expect(whereIs(open, 8, 1.4).place).toBe('road');
    expect(whereIs(open, 5.1, 1.2).place).toBe('beside');
    expect(whereIs(open, 8, 1.9).place).toBe('beside');
    expect(whereIs(open, 8, 2.1).place).toBe('lost');
  });

  it('refuses places that are not in driving order: a width would jump', () => {
    expect(() => layTrack({ ...plan, ways: [], widths: [[[8, 0], 3], [[4, 0], 2]] })).toThrow('out of order');
  });

  it('gates reach over a verge one can drive on', () => {
    const open = compileTrack(layTrack({ ...plan, ways: [], open: [[[5, 0], [9, 0], 1]], verge: 1.5 }));
    const k = open.gateSample.findIndex((s) => open.openLeft[s]);
    const g = open.gates[k]!;
    expect(Math.hypot(g.ax - g.bx, g.ay - g.by)).toBeCloseTo(2 + 1.5, 9);
    expect(g.ay).toBeCloseTo(2.5, 6);
    expect(g.by).toBeCloseTo(-1, 6);
  });
});

describe('another way round', () => {
  it('leaves the road and joins it again, shorter here, with the same gates in the same order', () => {
    expect(short.ways).toHaveLength(1);
    expect(way.to - way.from).toBeLessThan(way.joins - way.leaves);
    const [a, b] = [short.centre[way.leaves]!, way.track.centre[way.from]!];
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.15);
    const [c, d] = [short.centre[way.joins]!, way.track.centre[way.to]!];
    expect(Math.hypot(c[0] - d[0], c[1] - d[1])).toBeLessThan(0.15);
    expect(way.track.gates).toHaveLength(short.gates.length);
    way.track.gateSample.forEach((s, i, all) => i && expect(s).toBeGreaterThan(all[i - 1]!));
    // Gates on the shared road are the same.
    short.gateSample.forEach((s, k) => {
      if (s < way.leaves - 2 || s > way.joins + 2) {
        const [g, o] = [short.gates[k]!, way.track.gates[k]!];
        expect(Math.hypot(g.ax + g.bx - o.ax - o.bx, g.ay + g.by - o.ay - o.by) / 2, String(k)).toBeLessThan(0.12);
      }
    });
  });

  it('carries what lies on it and on the road it shares, nothing of the part it leaves out', () => {
    expect(way.track.floors.map((f) => f.surface)).toEqual(['mud']);
    expect(way.track.obstacles).toHaveLength(1);
    expect(short.obstacles).toHaveLength(0);
    expect(short.floors.map((f) => f.surface)).toEqual(['sand']);
    // The bump behind the joining place is there for both.
    expect(Math.max(...way.track.height)).toBeCloseTo(0.4, 2);
    expect(way.track.half[way.track.floors[0]!.from + 5]).toBeCloseTo(0.5, 6);
  });

  it('has a mouth without barriers at both ends, and the same barriers for everybody', () => {
    const crosses = (w: { ax: number; ay: number; bx: number; by: number }, x: number, y: number) => Math.hypot((w.ax + w.bx) / 2 - x, (w.ay + w.by) / 2 - y);
    for (const t of [short, way.track]) {
      // In the mouths: the road's inner edge at (9, 1) and (9, 5).
      for (const [x, y] of [[9, 1], [9, 5]] as const) expect(Math.min(...t.walls.filter((w) => !w.round).map((w) => crosses(w, x, y)))).toBeGreaterThan(0.35);
      // The road's outer edge there still stands, and both sides of the way.
      expect(Math.min(...t.walls.map((w) => crosses(w, 9, -1)))).toBeLessThan(0.08);
      expect(Math.min(...t.walls.map((w) => crosses(w, 8.5, 3)))).toBeLessThan(0.08);
      expect(Math.min(...t.walls.map((w) => crosses(w, 9.5, 3)))).toBeLessThan(0.08);
    }
    expect(way.track.walls).toHaveLength(short.walls.length);
    expect(short.cutLeft.some(Boolean)).toBe(true);
    expect(short.cutRight.some(Boolean)).toBe(false);
    // Of the way itself only what runs apart has edges.
    expect(way.track.cutLeft[0]).toBe(true);
    expect(way.track.cutLeft[Math.floor((way.from + way.to) / 2)]).toBe(false);
  });

  it('a car is on it from where it leaves the road until it is back, and keeps to its own where both share the ground', () => {
    const gate = (sample: number) => Math.max(0, short.gateSample.findIndex((s) => s > sample));
    const g = gate(way.leaves + 10);
    expect(wayAt(short, 0, 9, 0.2, g)).toBe(0);
    expect(wayAt(short, 0, 9, 1.6, g)).toBe(1);
    expect(wayAt(short, 1, 9, 3, g + 1)).toBe(1);
    // Over both: whoever came on the road stays on it.
    expect(wayAt(short, 1, 9, 0.8, g)).toBe(1);
    expect(wayAt(short, 0, 9, 0.8, g)).toBe(0);
    // Off the way onto the road beside it, and at its end.
    expect(wayAt(short, 1, 11, 0.2, g)).toBe(0);
    expect(wayAt(short, 1, 5, 6, gate(way.joins + 5))).toBe(0);
    expect(wayAt(short, 7, 9, 3, g)).toBe(0);
    expect(trackOn(short, 1)).toBe(way.track);
    expect(trackOn(short, undefined)).toBe(short);
    expect(trackOn(short, 5)).toBe(short);
  });

  it('must begin and end behind the start line, and its places are points', () => {
    expect(() => compileTrack(layTrack({ ...plan, start: [12, 3] }))).toThrow('after the start');
    expect(() => layTrack({ ...plan, heights: [[3, 1]] })).toThrow('as points');
  });
});

describe('coming off another way', () => {
  it('starts again on the road before the fork, with the gates before it to pass again', () => {
    const id = 'attic-4';
    const t = trackById(id);
    const w = t.ways[0]!;
    const s = Math.floor((w.from + w.to) / 2) - 20;
    const [c, g] = [w.track.centre[s]!, w.track.tangent[s]!];
    const nextGate = w.track.gateSample.findIndex((k) => k > s);
    // Sideways over the edge of the plank.
    let r = started(id, { x: c[0], y: c[1], h: Math.atan2(g[1], g[0]) + Math.PI / 2, vx: -g[1] * 3, vy: g[0] * 3, way: 1, lap: 1, nextGate });
    expect(isValidState(r)).toBe(true);
    let fell = false;
    for (let i = 0; i < 200 && !(fell && (r.cars[0]!.out ?? 0) <= 0); i++) {
      r = step(r, NO_INPUT);
      fell ||= (r.cars[0]!.out ?? 0) > 0;
    }
    const car = r.cars[0]!;
    expect(fell).toBe(true);
    expect(car.way).toBeUndefined();
    const fork = t.centre[w.leaves - 12]!;
    expect(Math.hypot(car.x - fork[0], car.y - fork[1])).toBeLessThan(0.6);
    expect(car.nextGate).toBe(t.gateSample.findIndex((k) => k > w.leaves));
  });

  it('a save says which way a car is on; a way that does not exist is refused', () => {
    const r = started('attic-4', at('attic-4', 100, 0, 1));
    const having = (n: unknown) => ({ ...r, cars: [{ ...r.cars[0]!, way: n }] });
    expect(isValidState(having(1))).toBe(true);
    for (const bad of [0, 2, -1, 1.5, '1', null]) expect(isValidState(having(bad)), String(bad)).toBe(false);
    const old = started('kids-room-3', at('kids-room-3', 100, 0, 1));
    expect(isValidState({ ...old, cars: [{ ...old.cars[0]!, way: 1 }] })).toBe(false);
  });

  it('progress goes on growing on the way', () => {
    const id = 'factory-4';
    const w = trackById(id).ways[0]!;
    let last = -Infinity;
    for (let s = w.from + 4; s < w.to; s += 7) {
      const c = w.track.centre[s]!;
      const r = started(id, { x: c[0], y: c[1], lap: 1, way: 1, nextGate: w.track.gateSample.findIndex((k) => k > s) });
      const p = progress(r, 0);
      expect(p).toBeGreaterThan(last);
      last = p;
    }
  });
});

describe('a road that crosses itself on the ground', () => {
  let t: CompiledTrack;
  beforeEach(() => {
    t = trackById('kids-room-4');
  });
  it('has no barriers in the crossing, for whichever stretch a car is on', () => {
    const [x, y] = [13.4, 9.3];
    const near = t.walls.filter((w) => Math.hypot((w.ax + w.bx) / 2 - x, (w.ay + w.by) / 2 - y) < 0.9);
    expect(near).toEqual([]);
    for (const k of [0, 1]) expect((k ? t.cutLeft : t.cutRight).filter(Boolean).length).toBeGreaterThan(20);
  });

  it('is driven straight over, both times', () => {
    let r = started('kids-room-4', {});
    const seen: number[] = [];
    for (let i = 0; i < 2600 && r.cars[0]!.lap < 2; i++) {
      r = step(r, reference(r));
      const c = r.cars[0]!;
      if (Math.hypot(c.x - 13.4, c.y - 9.3) < 0.8 && seen[seen.length - 1] !== c.nextGate) seen.push(c.nextGate);
    }
    expect(new Set(seen).size).toBeGreaterThanOrEqual(2);
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(8);
  });
});

describe('gutters, currents, whirls and springs', () => {
  let bent: CompiledTrack;
  beforeEach(() => {
    bent = compileTrack(layTrack({ ...plan, ways: [], pads: [], bowls: [[[5, 0], [9, 0], 0.4]], flows: [[[10, 6], [2, 6], -1.2]], whirls: [{ x: 12, y: 3, r: 1.2, spin: 2, pull: 1 }] }));
  });

  it('a gutter is flat in the middle and rises to both sides, steeper and steeper', () => {
    const i = bent.centre.findIndex((c) => Math.abs(c[0] - 7) < 0.06);
    expect(levelAt(bent, i, 0)).toBe(0);
    expect(levelAt(bent, i, 0.5)).toBeCloseTo(0.4 * 0.25, 9);
    expect(levelAt(bent, i, -1)).toBeCloseTo(0.4, 9);
    // The rim is the end: what lies beyond is no higher.
    expect(levelAt(bent, i, 3)).toBeCloseTo(0.4, 9);
    expect(heightAt(bent, 7, 0.5)).toBeCloseTo(0.1, 2);
    expect(slopeAt(bent, 7, 0.5).tilt).toBeCloseTo(0.4, 1);
    expect(slopeAt(bent, 7, -0.5).tilt).toBeCloseTo(-0.4, 1);
    expect(slopeAt(bent, 7, 0).tilt).toBeCloseTo(0, 6);
    expect(slopeAt(bent, 2, 0.5).tilt).toBe(0);
  });

  it('water runs along the road, a whirl turns and draws inwards, and dry ground stands still', () => {
    // The road leads towards −x there, the water against it.
    const [vx, vy] = groundVelocity(bent, 6, 6);
    expect(vx).toBeCloseTo(1.2, 6);
    expect(Math.abs(vy)).toBeLessThan(1e-6);
    expect(Math.hypot(...groundVelocity(bent, 4, 0))).toBe(0);
    const [wx, wy] = groundVelocity(bent, 12.4, 3);
    expect(wy).toBeCloseTo(2, 6);
    expect(wx).toBeCloseTo(-1, 6);
    // Nothing at its rim and in its eye.
    expect(Math.hypot(...groundVelocity(bent, 13.2, 3))).toBeLessThan(1e-9);
    expect(Math.hypot(...groundVelocity(bent, 12, 3))).toBeLessThan(1e-9);
    expect(Math.hypot(...groundVelocity(bent, 13.1, 3))).toBeLessThan(0.4);
  });

  it('a current carries a car that does nothing', () => {
    const id = 'bathroom-4';
    const t = trackById(id);
    const s = t.flow.indexOf(Math.max(...t.flow)) + 10;
    let r = started(id, at(id, s, 0, 0));
    const x = r.cars[0]!.x;
    for (let i = 0; i < 60; i++) r = step(r, NO_INPUT);
    expect(x - r.cars[0]!.x).toBeGreaterThan(0.15);
  });

  it('a spring throws up any car on the ground, however slow, and none in the air', () => {
    expect(bounce(NO_BOOST, 1.7)).toMatchObject({ vz: 1.7, z: 1e-6 });
    const flying = { ...NO_BOOST, z: 0.2, vz: 0.1 };
    expect(bounce(flying, 1.7)).toBe(flying);
    const id = 'kids-room-4';
    const t = trackById(id);
    const kick = t.ramps.find((k) => k.kick)!;
    let r = started(id, at(id, kick.sample - 3, 0, 1));
    let top = 0;
    for (let i = 0; i < 60; i++) {
      r = step(r, { ...NO_INPUT, throttle: 0.3 });
      top = Math.max(top, r.cars[0]!.boost.z);
    }
    expect(top).toBeGreaterThan(0.1);
    // Under the bed nothing throws a car up.
    const w = t.ways[0]!;
    const k = w.track.centre.findIndex((c, i) => i > w.from && Math.abs(c[0] - 15) < 0.06 && c[1] < 17.2);
    let u = started(id, { x: w.track.centre[k - 6]![0], y: w.track.centre[k - 6]![1], h: 0, vx: 2, way: 1, lap: 1, nextGate: w.track.gateSample.findIndex((q) => q > k) });
    for (let i = 0; i < 40; i++) {
      u = step(u, { ...NO_INPUT, throttle: 0.3 });
      expect(u.cars[0]!.boost.z).toBe(0);
    }
  });
});

describe('computer drivers and moving things', () => {
  let t: CompiledTrack;
  let car: CarBody & { nextGate: number };
  beforeEach(() => {
    t = trackById('factory-4');
    car = { x: t.centre[100]![0], y: t.centre[100]![1], h: Math.atan2(t.tangent[100]![1], t.tangent[100]![0]), vx: t.tangent[100]![0] * 5, vy: t.tangent[100]![1] * 5, w: 0, nextGate: t.gateSample.findIndex((s) => s > 100) };
  });
  const thing = (sample: number, z = 0) => [{ x: t.path[sample]![0], y: t.path[sample]![1], z, dir: [1, 0] as const, v: [0, 0] as const, radius: 0.5 }];

  /** Something as wide as the road there. */
  const block = (sample: number, z = 0) => thing(sample, z).map((o) => ({ ...o, radius: 2.6 }));

  it('go past what leaves room beside it, to the side that is free', () => {
    const free = autopilot(car, carSpec('buggy'), t, SKILLS.hard);
    const go = autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, () => thing(120));
    expect(go.brake).toBe(0);
    expect(go.throttle).toBe(free.throttle);
    // To the left first; to the right if something stands there as well.
    expect(go.steer).toBeLessThan(free.steer - 0.3);
    const g = t.tangent[120]!;
    const both = () => [...thing(120), ...thing(120).map((o) => ({ ...o, x: o.x - g[1] * 0.9, y: o.y + g[0] * 0.9 }))];
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, both).steer).toBeGreaterThan(free.steer + 0.3);
  });

  it('brake for what will be in the way when they get there, not for what passes over or lies far ahead', () => {
    const free = autopilot(car, carSpec('buggy'), t, SKILLS.hard);
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, () => block(112)).brake).toBeGreaterThan(0.5);
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, () => block(112, 2))).toEqual(free);
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, () => block(165))).toEqual(free);
    // 2 m at 5 m/s are 24 ticks: there only much later, or just then.
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, (k) => (k > 60 ? block(120) : []))).toEqual(free);
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, (k) => (k > 14 && k < 34 ? block(120) : [])).brake).toBeGreaterThan(0);
  });

  it('spread out on a wide road', () => {
    const wide = trackById('field-4');
    const s = 60;
    const body = { x: wide.path[s]![0], y: wide.path[s]![1], h: Math.atan2(wide.tangent[s]![1], wide.tangent[s]![0]), vx: 4, vy: 0, w: 0, nextGate: wide.gateSample.findIndex((k) => k > s) };
    const steer = (lane: number) => autopilot(body, carSpec('buggy'), wide, SKILLS.medium, lane).steer;
    // 0.1 m of lane is more than 0.2 m to the side there, 0.7 m ahead.
    expect(steer(0.1)).toBeLessThan(steer(0) - Math.atan2(0.2, 0.7) * 2);
  });
});

describe('the places', () => {
  it('each have something no other has', () => {
    const say = (id: string) => {
      const t = trackById(id);
      const w = t.half.map((h) => h * 2);
      return { crossing: t.cutLeft.filter(Boolean).length > 60 && id === 'kids-room-4', springs: t.ramps.filter((r) => (r.kick ?? 0) > 1.5 && !r.every).length, toasters: t.ramps.filter((r) => r.every).length, bank: t.tilt.some((v) => v !== 0), water: t.flowing, whirl: t.whirls.length, sways: t.sways.length, gutter: t.bowl.some((v) => v !== 0), belts: t.belts.length, presses: t.movers.filter((m) => m.press).length, wide: Math.max(...w), narrow: Math.min(...w), open: t.openLeft.filter(Boolean).length / t.openLeft.length, high: Math.max(...t.height) };
    };
    const all = Object.fromEntries(RACE_TRACK_IDS.map((id) => [id, say(id)]));
    // Running water only in the bathroom.
    // What runs in the skate park is no water but the launcher before the only looping, in the factory the conveyor up to the catwalk.
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.water)).toEqual(['bathroom-5', 'factory-5', 'skate-park-5']);
    expect(RACE_TRACK_IDS.filter((id) => environmentOf(id).makeshift?.band !== undefined)).toEqual(['factory-5', 'skate-park-5']);
    expect(RACE_TRACK_IDS.filter((id) => trackById(id).loops.length)).toEqual(['skate-park-5']);
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.springs)).toEqual(['kids-room-5']);
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.toasters)).toEqual(['kitchen-5']);
    // A bridge that sways only between the trees.
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.sways)).toEqual(['tree-house-6']);
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.belts && all[id]!.presses)).toEqual(['factory-5']);
    // Nearly everywhere one may leave the road: not on the building site's scaffold, in the trees and in the two places that are all road.
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.open < 0.95)).toEqual(['building-site-5', 'tree-house-6', 'car-park-5', 'skate-park-5']);
    // And nearly everywhere the road climbs onto something.
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.high < 2)).toEqual(['skate-park-5']);
    expect(RACE_TRACK_IDS.reduce((a, b) => (all[a]!.wide > all[b]!.wide ? a : b))).toBe('factory-5');
    // The fox's earth is the narrowest spot of all.
    expect(RACE_TRACK_IDS.reduce((a, b) => (all[a]!.narrow < all[b]!.narrow ? a : b))).toBe('field-6');
    // Nowhere the same width all the way.
    for (const id of RACE_TRACK_IDS) expect(all[id]!.wide / all[id]!.narrow, id).toBeGreaterThan(1.3);
  });

  it('every car on every way always sees a stretch of road with its gate in it (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom(...RACE_TRACK_IDS), fc.constantFrom(...CAR_IDS), fc.nat(40), (id, _car, g) => {
        const t = trackById(id);
        for (const o of [t, ...t.ways.map((w) => w.track)]) {
          const k = g % o.gates.length;
          const [from, count] = windowOf(o, k)!;
          const m = o.centre.length;
          expect((((o.gateSample[k]! - from) % m) + m) % m).toBeLessThan(count);
          expect(o.windows![k]!.walls.length).toBeLessThan(o.walls.length);
        }
      })
    );
  });
});

describe('beside two roads', () => {
  it('a car on the lawn belongs to the road it is nearer to, not to the one it came from', () => {
    const t = trackById('garden-4');
    const g = t.gateSample.findIndex((s) => s > 430);
    // Between the stepping stones and the bend round the pond, close to the bend.
    expect(wayAt(t, 1, 24.8, 18.3, g)).toBe(0);
    expect(wayAt(t, 1, 24.8, 20.2, g)).toBe(1);
  });
});

describe('computer drivers in trouble', () => {
  let t: CompiledTrack;
  let hill: CompiledTrack['obstacles'][number];
  let nextGate: number;
  const spec = carSpec('buggy');
  beforeEach(() => {
    t = trackById('garden-4');
    hill = t.obstacles[0]!;
    nextGate = t.gateSample.findIndex((s) => s > hill.sample);
  });
  /** In front of the molehill, `gap` m away from it and `side` m to its left, looking along the road (towards +x). */
  const before = (gap: number, side: number, vx = 0, h = 0) => ({ x: hill.x - hill.radius - spec.radius - gap, y: hill.y + side, h, vx, vy: 0, w: 0, nextGate });

  it('aim past something solid right in front of them, on the nearer side', () => {
    expect(autopilot(before(0.2, 0.15, 2), spec, t).steer).toBe(-1);
    expect(autopilot(before(0.2, -0.15, 2), spec, t).steer).toBe(1);
    // Far enough away, beside it or behind it, it is no concern.
    const line = (body: ReturnType<typeof before>) => autopilot({ ...body }, spec, { ...t, obstacles: [] });
    for (const body of [before(0.8, 0.1, 2), before(0.2, 0.75, 2), { ...before(0, 0.1, 2), x: hill.x + 0.7 }]) expect(autopilot(body, spec, t)).toEqual(line(body));
  });

  it('back up when they stand with their nose against it, until there is room to go round', () => {
    expect(autopilot(before(0.02, 0.1), spec, t)).toEqual({ steer: 1, throttle: 0, brake: 1 });
    expect(autopilot(before(0.02, -0.1), spec, t)).toEqual({ steer: -1, throttle: 0, brake: 1 });
    // Still rolling back: a little more.
    expect(autopilot(before(0.4, 0.1, -0.5), spec, t).brake).toBe(1);
    expect(autopilot(before(0.4, 0.1, 0), spec, t)).toMatchObject({ throttle: 1, brake: 0 });
    expect(autopilot(before(0.02, 0.1, 1), spec, t).brake).toBe(0);
  });

  it('turn round gently when they face the wrong way, in reverse where they stand, forwards where something is behind them', () => {
    const s = 60;
    const [c, g] = [t.centre[s]!, t.tangent[s]!];
    const wrong = (speed: number, w = 0, off = 0) => {
      const h = Math.atan2(g[1], g[0]) + 2.6;
      return { x: c[0] - g[1] * off, y: c[1] + g[0] * off, h, vx: Math.cos(h) * speed, vy: Math.sin(h) * speed, w, nextGate: t.gateSample.findIndex((k) => k > s) };
    };
    expect(autopilot(wrong(2), spec, t)).toMatchObject({ throttle: 0.25, brake: 0, steer: 1 });
    // Already turning the other way: on with it.
    expect(autopilot(wrong(2, 1), spec, t).steer).toBe(-1);
    expect(autopilot(wrong(0), spec, t)).toEqual({ steer: -1, throttle: 0, brake: 1 });
    const [b, tail] = [wrong(0), wrong(0).h + Math.PI];
    const rock = { x: b.x + Math.cos(tail) * 0.5, y: b.y + Math.sin(tail) * 0.5, radius: 0.3, sample: s };
    expect(autopilot(b, spec, { ...t, obstacles: [rock] })).toMatchObject({ throttle: 1, brake: 0 });
    // A barrier behind it counts as well, an open edge does not: 0.1 m from the edge.
    const side = { ...wrong(0, 0, 0.9), h: Math.atan2(g[1], g[0]) + 3.1 };
    const slim = { ...t, half: t.half.map(() => 1), obstacles: [] };
    const walled = { ...slim, openLeft: t.openLeft.map(() => false), openRight: t.openRight.map(() => false) };
    expect(autopilot(side, spec, walled).throttle).toBe(1);
    expect(autopilot(side, spec, slim).brake).toBe(1);
    // In a narrow way there is no room for it.
    expect(autopilot(b, spec, { ...t, half: t.half.map(() => 0.6) }).throttle).toBe(1);
  });

  it('take back the wheel while they still turn, on the new tracks only', () => {
    const s = 60;
    const c = t.path[s]!;
    const body = (w: number) => ({ x: c[0], y: c[1], h: Math.atan2(t.tangent[s]![1], t.tangent[s]![0]), vx: 4, vy: 0, w, nextGate: t.gateSample.findIndex((k) => k > s) });
    expect(autopilot(body(1), spec, t).steer - autopilot(body(0), spec, t).steer).toBeCloseTo(0.12 * 2.2, 6);
    const old = { ...t, paced: false };
    expect(autopilot(body(1), spec, old)).toEqual(autopilot(body(0), spec, old));
    // The ground counts into their pace there: grass is slower than a floor.
    expect(autopilot({ ...body(0), vx: 6.2 }, spec, t).brake).toBeGreaterThan(0);
    expect(autopilot({ ...body(0), vx: 6.2 }, spec, old).brake).toBe(0);
  });
});
