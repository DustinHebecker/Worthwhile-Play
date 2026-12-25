import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { autopilot, SKILLS } from '../src/ai';
import { bounce, NO_BOOST } from '../src/boosters';
import { CAR_IDS, carSpec } from '../src/cars';
import { whereIs } from '../src/mishap';
import { NO_INPUT } from '../src/physics';
import { layTrack, type Plan } from '../src/plan';
import { COUNTDOWN_TICKS, isValidState, newRace, progress, RACE_TRACK_IDS, startCountdown, step, trackById, type RaceState } from '../src/rules';
import { compileTrack, groundVelocity, heightAt, levelAt, slopeAt, trackOn, wayAt, windowOf } from '../src/track';
import { at, reference, started } from './drive';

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
const short = compileTrack(layTrack(plan));
const way = short.ways[0]!;

describe('width that changes', () => {
  const t = compileTrack(layTrack({ ...plan, ways: [], widths: [[[4, 0], 2], [[8, 0], 3], [[8, 6], 1.4]] }));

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

  it('every offered track has at least one that is quicker for whoever masters it, by at most a quarter, and none a computer driver takes', () => {
    for (const id of RACE_TRACK_IDS) {
      const t = trackById(id);
      expect(t.ways.length, id).toBeGreaterThan(0);
      const lap = (k: number): number => {
        let r = started(id, {});
        for (let i = 0; i < 4000 && r.cars[0]!.lap < 3; i++) r = step(r, reference(r, SKILLS.hard, k));
        expect(r.cars[0]!.lap, `${id} ${k}`).toBe(3);
        const [first, second] = r.cars[0]!.lapEnds as [number, number];
        return second - first;
      };
      const road = lap(0);
      t.ways.forEach((_, k) => {
        const other = lap(k + 1);
        expect(other / road, `${id} ${k + 1}`).toBeGreaterThan(0.75);
        expect(other / road, `${id} ${k + 1}`).toBeLessThan(1.06);
      });
      let r: RaceState = startCountdown(newRace({ seed: 2, track: id, laps: 3, opponents: 3, pickups: 'off', difficulty: 'hard' }));
      let on = 0;
      for (let i = 0; i < COUNTDOWN_TICKS + 1500; i++) {
        r = step(r, { ...NO_INPUT, brake: 1 });
        on += r.cars.slice(1).filter((c) => c.way).length;
      }
      expect(on / (3 * 1500), id).toBeLessThan(0.05);
    }
  }, 60_000);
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
  const t = trackById('kids-room-4');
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
  const bent = compileTrack(layTrack({ ...plan, ways: [], pads: [], bowls: [[[5, 0], [9, 0], 0.4]], flows: [[[10, 6], [2, 6], -1.2]], whirls: [{ x: 12, y: 3, r: 1.2, spin: 2, pull: 1 }] }));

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
    expect(x - r.cars[0]!.x).toBeGreaterThan(0.25);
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
  const t = trackById('factory-4');
  const car = { x: t.centre[100]![0], y: t.centre[100]![1], h: Math.atan2(t.tangent[100]![1], t.tangent[100]![0]), vx: t.tangent[100]![0] * 5, vy: t.tangent[100]![1] * 5, w: 0, nextGate: t.gateSample.findIndex((s) => s > 100) };
  const thing = (sample: number, z = 0) => [{ x: t.path[sample]![0], y: t.path[sample]![1], z, dir: [1, 0] as const, v: [0, 0] as const, radius: 0.5 }];

  it('brake for what will be on their line when they get there, not for what passes over or lies far ahead', () => {
    const free = autopilot(car, carSpec('buggy'), t, SKILLS.hard);
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, () => thing(112)).brake).toBeGreaterThan(0.5);
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, () => thing(112, 2))).toEqual(free);
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, () => thing(160))).toEqual(free);
    // 2 m at 5 m/s are 24 ticks: gone long before, or there only much later.
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, (k) => (k < 6 ? thing(120) : []))).toEqual(free);
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, (k) => (k > 60 ? thing(120) : []))).toEqual(free);
    expect(autopilot(car, carSpec('buggy'), t, SKILLS.hard, 0, (k) => (k > 14 && k < 34 ? thing(120) : [])).brake).toBeGreaterThan(0);
  });

  it('spread out on a wide road', () => {
    const wide = trackById('field-4');
    const s = 60;
    const body = { x: wide.path[s]![0], y: wide.path[s]![1], h: Math.atan2(wide.tangent[s]![1], wide.tangent[s]![0]), vx: 4, vy: 0, w: 0, nextGate: wide.gateSample.findIndex((k) => k > s) };
    const steer = (lane: number) => autopilot(body, carSpec('buggy'), wide, SKILLS.medium, lane).steer;
    // 0.1 m of lane is more than 0.2 m to the side there.
    expect(steer(0.1)).toBeLessThan(steer(0) - Math.atan2(0.2, 0.5) * 2);
  });
});

describe('the eight places', () => {
  it('each have something no other has', () => {
    const say = (id: string) => {
      const t = trackById(id);
      const w = t.half.map((h) => h * 2);
      return { crossing: t.cutLeft.filter(Boolean).length > 60 && id === 'kids-room-4', springs: t.ramps.filter((r) => (r.kick ?? 0) > 1.5).length, bank: t.tilt.some((v) => v !== 0), water: t.flowing, whirl: t.whirls.length, gutter: t.bowl.some((v) => v !== 0), belts: t.belts.length, presses: t.movers.filter((m) => m.press).length, wide: Math.max(...w), narrow: Math.min(...w), open: t.openLeft.filter(Boolean).length / t.openLeft.length, high: Math.max(...t.height) };
    };
    const all = Object.fromEntries(RACE_TRACK_IDS.map((id) => [id, say(id)]));
    // One banked bend in all: the digger's bucket. Running water only in the bathroom.
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.bank)).toEqual(['building-site-4']);
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.water)).toEqual(['bathroom-4']);
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.springs)).toEqual(['kids-room-4']);
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.belts && all[id]!.presses)).toEqual(['factory-4']);
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.open > 0.95)).toEqual(['garden-4']);
    expect(RACE_TRACK_IDS.filter((id) => all[id]!.high > 2)).toEqual(['attic-4']);
    expect(RACE_TRACK_IDS.reduce((a, b) => (all[a]!.wide > all[b]!.wide ? a : b))).toBe('field-4');
    expect(RACE_TRACK_IDS.reduce((a, b) => (all[a]!.narrow < all[b]!.narrow ? a : b))).toBe('attic-4');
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
