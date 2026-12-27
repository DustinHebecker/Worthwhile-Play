import { describe, expect, it } from 'vitest';
import { add, attitude, axesOf, dot, length, sub, type Vec3 } from '../src/math';
import { courseLine } from '../src/pilot';
import { axesAt, clearance, nearestMover, wayFree, type Mover, type PlaceDef } from '../src/place';
import { carAt, DODGEMS, DROP, dropAt, fairground, inTent, LANE, LAP, LOOP, OLD, TENT, TRACK, WHEEL } from '../src/places/fairground';

const still: PlaceDef = { ...fairground, movers: [] };
const mover = (id: string): Mover => fairground.movers!.find((m) => m.id === id)!;

describe('the fairground', () => {
  it('can be flown through: the lane below the lights, the tent, the bumper cars, the gate', () => {
    expect(wayFree(still, [-140, LANE.y, 6], [1, 0, 0], 230, 3.4)).toBe(true);
    expect(wayFree(still, [TENT.x[0] - 12, TENT.y, 7], [1, 0, 0], 72, 3.4)).toBe(true);
    expect(wayFree(still, [DODGEMS.x[0] - 8, -88, 3.8], [1, 0, 0], 52, 2)).toBe(true);
  });
  it('has a tent of cloth: closed at its sides and above, no wind inside', () => {
    for (const p of [[54, TENT.y + TENT.half, 3], [40, TENT.y - 11, 9], [60, TENT.y, TENT.top], [TENT.x[0], TENT.y + 12, 4]] as Vec3[]) expect(clearance(still, p), p.join()).toBeLessThan(0.3);
    expect([inTent([54, TENT.y, 10]), inTent([54, TENT.y + 12, 10]), inTent([20, TENT.y, 5]), inTent([54, TENT.y, 18])]).toEqual([true, false, false, false]);
    expect([fairground.shelter!([54, TENT.y, 7]), fairground.shelter!([0, 0, 7])]).toEqual([0, 1]);
  });
});

describe('the big wheel', () => {
  it('leaves its middle free at any moment, while its cabins hang upright and go round', () => {
    for (let t = 0; t < 72; t += 0.5) for (const [y, z] of [[0, 0], [11, 0], [-11, 0], [0, 11], [0, -11]] as const) expect(nearestMover(fairground, [WHEEL.p[0], WHEEL.p[1] + y, WHEEL.p[2] + z], t)?.d ?? 9).toBeGreaterThan(2);
    const cabins = fairground.movers!.filter((m) => m.id.startsWith('cabin-'));
    expect(cabins).toHaveLength(WHEEL.cabins);
    for (const m of cabins) {
      const at = m.pose(33)!;
      expect(length(sub(at.p, WHEEL.p))).toBeCloseTo(WHEEL.r, 9);
      expect([at.pitch, at.roll]).toEqual([undefined, undefined]);
      expect(at.p[2] - 2.6).toBeGreaterThan(1.5);
    }
  });
  it('the old one has spokes that sweep through its opening', () => {
    const p: Vec3 = [OLD.p[0], OLD.p[1] + 6, OLD.p[2]];
    const seen = Array.from({ length: 80 }, (_, i) => nearestMover(fairground, p, i * 0.1)?.d ?? 9);
    expect(Math.min(...seen)).toBeLessThan(0.1);
    expect(Math.max(...seen)).toBeGreaterThan(2);
    // A spoke comes by every sixth of a turn.
    const next = nearestMover(fairground, p, 2 + (2 * Math.PI) / OLD.spokes / OLD.pace)!;
    expect(next.d).toBeCloseTo(nearestMover(fairground, p, 2)!.d, 6);
  });
});

describe('the roller coaster', () => {
  it('has a closed track without a kink, above the ground, with a loop one can fly through', () => {
    const [first, last] = [TRACK[0]!, TRACK[TRACK.length - 1]!];
    expect(length(sub(first.p, last.p))).toBeLessThan(1e-9);
    TRACK.forEach((b, i) => {
      expect(b.p[2]).toBeGreaterThan(2.4);
      if (!i) return;
      const a = TRACK[i - 1]!;
      expect(b.t).toBeGreaterThanOrEqual(a.t);
      if (b.s - a.s < 0.05) return;
      const ways = [a, b].map((q) => axesOf(attitude(q.h, q.pitch)).f);
      expect(dot(ways[0]!, ways[1]!), `${i} ${b.p.map((c) => c.toFixed(1))}`).toBeGreaterThan(0.93);
    });
    expect(Math.max(...TRACK.map((b) => b.pitch))).toBeCloseTo(2 * Math.PI, 6);
    expect(wayFree(still, [LOOP.x + 10, LOOP.y, LOOP.low + LOOP.r], [-1, 0, 0], 20, 4)).toBe(true);
  });
  it('carries its cars along the track, heads inwards in the loop, a round without a jump', () => {
    for (let t = 0; t < LAP * 1.2; t += 0.1) {
      for (const behind of [0, 7.5]) {
        const [a, b] = [carAt(t, behind), carAt(t + 0.1, behind)];
        const step = length(sub(b.p, a.p));
        expect(step, `${t}`).toBeLessThan(1.8);
        expect(step, `${t}`).toBeGreaterThan(0.15);
        expect(dot(axesAt(a).f, sub(b.p, a.p)) / step, `${t}`).toBeGreaterThan(0.93);
        expect(Math.min(...TRACK.map((q) => length(sub(q.p, a.p))))).toBeLessThan(0.6);
      }
    }
    // Upside down at the top of the loop.
    const top = TRACK.reduce((best, q) => (Math.abs(q.pitch - Math.PI) < Math.abs(best.pitch - Math.PI) ? q : best));
    const { u } = axesAt(carAt(top.t, 0));
    expect(u[2]).toBeLessThan(-0.95);
    expect(top.p[2]).toBeCloseTo(LOOP.low + 2 * LOOP.r, 1);
  });
  it('keeps its cars apart', () => {
    for (let t = 0; t < LAP; t += 0.7) for (const k of [0, 1, 2]) expect(length(sub(mover(`train-${k}`).pose(t)!.p, mover(`train-${k + 1}`).pose(t)!.p))).toBeGreaterThan(2.1);
  });
  it('its train touches neither posts nor the loop it stands in', () => {
    for (let t = 0; t < LAP; t += 0.2) {
      const at = carAt(t, 0);
      const { l, u } = axesAt(at);
      for (const v of [-0.7, 0, 0.7]) expect(clearance(still, add(add(at.p, u, 1.4), l, v)), `${t.toFixed(1)} ${at.p.map((c) => c.toFixed(1))}`).toBeGreaterThan(0.15);
    }
  });
});

describe('the other rides', () => {
  it('the free fall goes slowly up and fast down, softly at its end', () => {
    expect([dropAt(0), dropAt(15.5), dropAt(25)]).toEqual([3, DROP.top - 4, 3]);
    expect(dropAt(19.2)).toBeLessThan((DROP.top - 1) / 2 + 1);
    for (let t = 0; t < 52; t += 0.05) expect(Math.abs(dropAt(t + 0.05) - dropAt(t))).toBeLessThan(0.75);
  });
  it('the boat swings both ways, and its hull is where it is drawn', () => {
    const boat = mover('swing-boat');
    const pitches = Array.from({ length: 60 }, (_, i) => boat.pose(i * 0.1)!.pitch!);
    expect(Math.max(...pitches)).toBeGreaterThan(0.7);
    expect(Math.min(...pitches)).toBeLessThan(-0.7);
    for (const t of [0, 1.5, 4.4]) {
      const at = boat.pose(t)!;
      const { f, u } = axesAt(at);
      expect(nearestMover(fairground, add(add(at.p, u, -7.8), f, 1), t)!.d, `${t}`).toBeLessThan(-0.5);
      const side = nearestMover(fairground, add(add(at.p, u, -9.6), f, 1), t)!;
      expect(side.d).toBeCloseTo(1, 6);
      side.normal().forEach((c, i) => expect(c).toBeCloseTo(-u[i]!, 3));
    }
  });
  it('leaves the course free at any moment', () => {
    const line = courseLine(fairground).filter((_, i) => i % 2 === 0);
    for (let t = 0; t < 120; t += 0.4) for (const p of line) if ((nearestMover(fairground, p, t)?.d ?? 9) < 2) expect.fail(`${t} ${p.join()}`);
  }, 30_000);
});
