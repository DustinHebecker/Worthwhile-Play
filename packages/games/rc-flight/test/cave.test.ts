import { describe, expect, it } from 'vitest';
import { add, attitude, length, sub, type Vec3 } from '../src/math';
import { NO_STICKS } from '../src/physics';
import { courseLine } from '../src/pilot';
import { planeOf } from '../src/planes';
import { BELLY, GEAR, touch } from '../src/contact';
import { clearance, floorAt, hillAt, nearest, nearestMover, overWater, wayFree, type PlaceDef } from '../src/place';
import { cave, ground, HALLS, LAMPS, MOUTHS, over, PASSAGES, rock, SHAFT, under, WATER } from '../src/places/cave';
import { heightOf, isValidState, newFlight, type FlightState } from '../src/rules';
import { GLOOM, lightAt, rockOf, underRock } from '../src/rock';
import { run } from './fly';

const still: PlaceDef = { ...cave, movers: [] };
const flying = (p: Vec3, h: number, o: Partial<FlightState> = {}, v = 11): FlightState => ({ ...newFlight({ seed: 5, place: 'cave' }), phase: 'flying', since: 9999, air: 9999, clock: 100, body: { p, v: [v * Math.cos(h), v * Math.sin(h), 0], q: attitude(h, 0, 0), w: [0, 0, 0] }, ...o });

describe('the cave', () => {
  it('has rock over every hall, and passages one can fly through between them', () => {
    for (const h of Object.values(HALLS)) if (h !== HALLS.lake) expect(over(h.x, h.y) - under(h.x, h.y)).toBeGreaterThan(6);
    for (const [line, , high] of PASSAGES)
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i]!, line[i + 1]!];
        const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let s = 0; s <= far; s += 2) {
          const [x, y] = [a[0] + ((b[0] - a[0]) * s) / far, a[1] + ((b[1] - a[1]) * s) / far];
          if (over(x, y) > 0) expect(under(x, y), `${x} ${y}`).toBeGreaterThan(high - 1.5);
        }
      }
    const line = courseLine(cave);
    // Most of the course lies in the dark, and is clear of stone.
    expect(line.filter((p) => underRock(rock(), p)).length / line.length).toBeGreaterThan(0.65);
    for (const p of line.slice(24)) expect(clearance(still, p), p.join()).toBeGreaterThan(2.4);
  });
  it('opens to the outside at four mouths, and to the sky over the lake', () => {
    expect(MOUTHS).toHaveLength(4);
    for (const { p, h } of MOUTHS) {
      expect(wayFree(still, [p[0] - Math.cos(h) * 22, p[1] - Math.sin(h) * 22, 6], [Math.cos(h), Math.sin(h), 0], 44, 3), p.join()).toBe(true);
      expect(underRock(rock(), [p[0] - Math.cos(h) * 20, p[1] - Math.sin(h) * 20, 5])).toBe(false);
      expect(underRock(rock(), [p[0] + Math.cos(h) * 14, p[1] + Math.sin(h) * 14, 5])).toBe(true);
    }
    expect(wayFree(still, [SHAFT.x, SHAFT.y, 6], [0, 0, 1], 70, 3.5)).toBe(true);
    expect(clearance(still, [SHAFT.x + SHAFT.r + 8, SHAFT.y, 40])).toBeLessThan(0);
  });
  it('is solid: walls, roof, and the hill from outside', () => {
    for (const p of [[-80, -26, 40], [-110, 40, 5], [60, 0, 8], [0, 70, 5]] as Vec3[]) expect(clearance(still, p), p.join()).toBeLessThan(0);
    // Into a wall inside, and into the hillside from outside beside the mouth.
    expect(run(flying([-8, 38, 8], Math.PI / 2), 4, { throttle: 0.6 }).mishaps).toBeGreaterThan(0);
    expect(run(flying([-172, 10, 8], 0), 5, { throttle: 0.6 }).mishaps).toBeGreaterThan(0);
  });
  it('keeps the wind out, and its lake carries floats', () => {
    expect([cave.shelter!([-80, -26, 9]), cave.shelter!([-190, -30, 9]), cave.shelter!([SHAFT.x, SHAFT.y, 9])]).toEqual([0, 1, 1]);
    expect(overWater(cave, 0, 26)).toBe(true);
    expect(ground(-80, -26)).toBe(0);
    const s = run(flying([-22, 24, WATER + 1], 0.05, { plane: 'seaplane' }, 8), 6, (_t, q) => ({ throttle: 0, pitch: q.ground ? 0 : -0.2 }));
    expect(s).toMatchObject({ phase: 'flying', ground: true, mishaps: 0 });
  });
});

describe('the top of the hill', () => {
  it('counts as ground from above, not from below', () => {
    const [x, y] = [-20, -20];
    const top = hillAt(cave, x, y, 90)!;
    expect(top).toBeCloseTo(over(x, y), 0);
    expect(floorAt(cave, x, y, 90)).toBe(top);
    expect(floorAt(cave, x, y, 10)).toBe(0);
    expect(floorAt(cave, x, y)).toBe(0);
    expect(hillAt(cave, SHAFT.x, SHAFT.y, 90)).toBeNull();
    expect(hillAt(cave, -200, 0, 90)).toBeNull();
    expect(heightOf(flying([x, y, top + 8], 0))).toBeCloseTo(8 - GEAR, 6);
  });
  it('bears an aircraft that hovers down onto it', () => {
    const [x, y] = [-24, -14];
    const s = run(flying([x, y, over(x, y) + 5], 0, { plane: 'liftjet', on: true, tilt: 1, gear: true, wheels: 1 }, 0), 9, { throttle: 0 });
    expect(s).toMatchObject({ ground: true, mishaps: 0, landings: 1 });
    const above = s.body.p[2] - hillAt(cave, s.body.p[0], s.body.p[1], 99)!;
    expect(above).toBeGreaterThan(BELLY - 0.02);
    expect(above).toBeLessThan(GEAR + 0.05);
    expect(isValidState(s)).toBe(true);
  });
});

describe('a hillside', () => {
  /** Rises to the east with 45 degrees from x = 0; the aircraft flies north along it, its right wing tip in the slope. */
  const slope: PlaceDef = { ...cave, movers: [], things: [], rock: rockOf([40, 40], () => 0, (x) => Math.max(0, x)) };
  const plane = planeOf('trainer');
  const graze = (east: number, over = 0.45) => touch(plane, { p: [10, 0, 10 + over], v: [east, 6, 0], q: attitude(Math.PI / 2, 0, 0), w: [0, 0, 0] }, { ...NO_STICKS, throttle: 0.5 }, slope, 1 / 120);
  it('is near from above as ground, and as a thing once one is in it', () => {
    expect(nearest(slope, [10, 0, 11])).toMatchObject({ d: expect.closeTo(Math.SQRT1_2, 5), top: true });
    expect(nearest(slope, [10, 0, 9.9])?.top).toBe(true);
    expect(nearest(slope, [10, 0, 9.4])?.top).toBeUndefined();
    expect(nearest(slope, [10, 0, 17])).toBeNull();
  });
  it('may be grazed gently, which lifts the aircraft a little; flying into it is a crash', () => {
    const soft = graze(0.5);
    expect(soft).toMatchObject({ crash: null, ground: false });
    expect(soft.body.p[2]).toBeGreaterThan(10.45);
    expect(graze(9)).toMatchObject({ crash: 'ground', ground: false });
    expect(graze(9, 3)).toMatchObject({ crash: null });
  });
  it('is too steep to stand on, a gentle one is not', () => {
    const land = (steep: number) => touch(plane, { p: [10, 0, 10 * steep + 0.15], v: [0, 0, -1], q: attitude(Math.PI / 2, 0, 0), w: [0, 0, 0] }, { ...NO_STICKS, throttle: 0 }, { ...slope, rock: rockOf([40, 40], () => 0, (x) => Math.max(0, x * steep)) }, 1 / 120);
    expect(land(0.1)).toMatchObject({ ground: true, crash: null });
    expect(land(0.95).ground).toBe(false);
  });
});

describe('arrows and crystals', () => {
  it('has green arrows on the rock itself, on both walls of every passage that leads out', () => {
    const strokes = cave.things.filter((t) => t.soft && t.colour === 0x4fe58a).map((t) => t.solid as Extract<typeof t.solid, { kind: 'bar' }>);
    // Eight strokes each; one or two arrows on either wall.
    for (const { p, h } of MOUTHS)
      for (const side of [-1, 1]) {
        const here = strokes.filter(({ a: q }) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 34 && ((q[1] - p[1]) * Math.cos(h) - (q[0] - p[0]) * Math.sin(h)) * side > 0);
        expect([8, 16], `${p.join()} ${side}`).toContain(here.length);
      }
    expect(strokes.length).toBeGreaterThanOrEqual(104);
    for (const s of strokes) for (const u of [0, 0.5, 1]) {
      const p = add(s.a, sub(s.b, s.a), u);
      expect(underRock(rock(), p)).toBe(true);
      // Neither in the air nor sunk into the rock.
      expect(clearance(still, p), p.join()).toBeLessThan(0.3);
      expect(clearance(still, p), p.join()).toBeGreaterThan(-0.15);
    }
    // The tip is nearer to the mouth than the tail.
    for (let k = 0; k < strokes.length; k += 8) {
      const out = (p: Vec3) => Math.min(...MOUTHS.map((m) => Math.hypot(m.p[0] - p[0], m.p[1] - p[1])));
      expect(out(strokes[k + 3]!.b)).toBeLessThan(out(strokes[k]!.a) - 1.5);
    }
  });
  it('has rock crystals of many sizes, angles and shapes', () => {
    const all = cave.things.filter((t) => t.draw === 'crystal').map((t) => t.solid as Extract<typeof t.solid, { kind: 'bar' }>);
    const spread = (of: (s: (typeof all)[number]) => number) => {
      const v = all.map(of).sort((a, b) => a - b);
      return v[Math.floor(v.length * 0.95)]! / v[Math.floor(v.length * 0.05)]!;
    };
    expect(all.length).toBeGreaterThan(90);
    expect(spread((s) => length(sub(s.b, s.a)))).toBeGreaterThan(4);
    expect(spread((s) => length(sub(s.b, s.a)) / s.r)).toBeGreaterThan(2);
    const steep = all.map((s) => (s.b[2] - s.a[2]) / length(sub(s.b, s.a)));
    expect(steep.filter((v) => v > 0.9).length).toBeGreaterThan(10);
    expect(steep.filter((v) => v < 0.7).length).toBeGreaterThan(10);
  });
});

describe('light and what moves', () => {
  it('leaves no part of the course without a lamp nearby', () => {
    for (const p of courseLine(cave)) if (underRock(rock(), p)) expect(Math.max(...lightAt(LAMPS, [p[0], p[1], 0])) - GLOOM[2], p.map((c) => c.toFixed(0)).join()).toBeGreaterThan(0.08);
  });
  it('keeps the course free of the train, which runs clear of the stones', () => {
    const line = courseLine(cave).filter((_, i) => i % 2 === 0);
    for (let t = 0; t < 126; t += 0.6) {
      for (const p of line) if ((nearestMover(cave, p, t)?.d ?? 9) < 2) expect.fail(`${t} ${p.join()}`);
      for (const m of cave.movers!) expect(length(sub(m.pose(t)!.p, m.pose(t + 0.1)!.p)), m.id).toBeLessThan(0.4);
      const { p } = cave.movers![0]!.pose(t)!;
      expect(clearance(still, [p[0], p[1], 1.2]), `${p.map((c) => c.toFixed(0))}`).toBeGreaterThan(0.7);
    }
  });
});
