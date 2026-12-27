import { describe, expect, it } from 'vitest';
import { attitude, length, sub, type Vec3 } from '../src/math';
import { assisted, fly, NO_STICKS, type Body } from '../src/physics';
import { courseLine } from '../src/pilot';
import { axesAt, clearance, deckAt, nearestMover, wayFree, windAt, type PlaceDef } from '../src/place';
import { ABBEY, AQUEDUCT, besideLeg, BRIDGE, castle, COURT, DITCH, GATE, gratingAt, ground, KEEP, LEGS, MILL, MIST, POSTERN, ROUND, VALLEY, WATER } from '../src/places/castle';
import { planeOf } from '../src/planes';
import { extentOf } from '../src/solids';

const still: PlaceDef = { ...castle, movers: [] };
const mover = (id: string) => castle.movers!.find((m) => m.id === id)!;

describe('the castle', () => {
  it('stands on a hill with a level court, a ditch before its gate and a bridge over it', () => {
    for (const [x, y] of [[-30, 0], [30, -20], [0, 28], [40, 10]] as const) expect(ground(x, y)).toBeCloseTo(COURT, 1);
    expect(ground(DITCH.x, 0)).toBeLessThan(COURT - 9);
    expect(ground(-178, 0)).toBeCloseTo(4, 1);
    // Broad steps lead up to it.
    let last = deckAt(castle, BRIDGE.from + 0.5, 0, 99)!;
    expect(last - ground(BRIDGE.from, 0)).toBeLessThan(1);
    for (let x = BRIDGE.from + 0.5; x < BRIDGE.to; x += 0.5) {
      const z = deckAt(castle, x, 0, 99)!;
      expect(Math.abs(z - last), `${x}`).toBeLessThan(0.95);
      last = z;
    }
    expect(last).toBeCloseTo(COURT - 0.4, 1);
    // Its arch lets one through along the ditch.
    expect(wayFree(still, [DITCH.x, -12, COURT - 8.5], [0, 1, 0], 24, 1.8)).toBe(true);
  });
  it('is flown into through the gatehouse, and round the keep in a spiral', () => {
    expect(wayFree(still, [GATE.x - 14, 0, COURT + 5.2], [1, 0, 0], 30, 3.4)).toBe(true);
    for (let k = 0; k < 40; k++) {
      const a = (k / 20) * 2 * Math.PI;
      const p: Vec3 = [KEEP.x + 25 * Math.cos(a), KEEP.y + 25 * Math.sin(a), COURT + 11 + 0.38 * k];
      expect(clearance(still, p), p.map((c) => c.toFixed(0)).join()).toBeGreaterThan(3);
    }
  });
  it('has a keep of thick walls, hollow, with windows on both sides one can fly through', () => {
    const { x, y, half, top } = KEEP;
    for (const p of [[x - half + 1, y - 7, COURT + 12], [x, y - half + 1, COURT + 30], [x, y + half - 1, COURT + 20], [x + half - 1, y + 8, COURT + 10]] as Vec3[]) expect(clearance(still, p), p.join()).toBeLessThan(0.1);
    expect(wayFree(still, [x - half - 8, y, COURT + 14], [1, 0, 0], 2 * half + 16, 2)).toBe(true);
    expect(wayFree(still, [x, y, COURT + 10], [0, 0, 1], 40, 3)).toBe(true);
    expect(top).toBeGreaterThan(COURT + 30);
    // Nothing hangs in it that is only drawn: the slits stay in their walls.
    const inside = castle.things.filter((t) => t.soft).filter((t) => {
      const [[x0, x1], [y0, y1], [z0, z1]] = extentOf(t.solid);
      return x1 > x - half + 2.2 && x0 < x + half - 2.2 && y1 > y - half + 2.2 && y0 < y + half - 2.2 && z1 > COURT && z0 < top;
    });
    expect(inside).toEqual([]);
    // Nor do they stick out where the wall has broken off.
    for (const t of castle.things.filter((o) => o.soft && o.look === 'plain')) if (t.solid.kind === 'box') expect(clearance(still, [t.solid.at[0], t.solid.at[1], t.solid.at[2] + 1.25]), t.solid.at.join()).toBeLessThan(0);
  });
});

describe('in the valley', () => {
  it('the abbey can be flown through lengthways and left upwards', () => {
    expect(wayFree(still, [ABBEY.x[1] + 12, ABBEY.y, 9.4], [-1, 0, 0], 70, 3.4)).toBe(true);
    expect(wayFree(still, [8, ABBEY.y, 9], [0, 0, 1], 40, 3)).toBe(true);
    expect(clearance(still, [7.5, ABBEY.y - ABBEY.half, VALLEY + 3])).toBeLessThan(0.1);
    expect(clearance(still, [0, ABBEY.y, VALLEY + 14])).toBeLessThan(0.1);
  });
  it('every arch of the aqueduct is open, and between them it stands on piers', () => {
    expect(LEGS.map((leg) => leg.arcs.length)).toEqual([3, 6, 2]);
    for (const leg of LEGS)
      for (const [k, [s, r, spring]] of leg.arcs.entries()) {
        const { x, y, yaw } = besideLeg(leg, s);
        const across: Vec3 = [Math.cos(yaw), Math.sin(yaw), 0];
        const z = Math.max(spring - 1, ground(x, y) + r * 0.6);
        expect(wayFree(still, [x - across[0] * 5, y - across[1] * 5, z], across, 10, r * 0.55), `${x} ${y}`).toBe(true);
        // Its top lies under the water, and not in the ground.
        expect(spring + r).toBeLessThan(AQUEDUCT.water - 1);
        expect(spring + r - ground(x, y), `${x} ${y}`).toBeGreaterThan(4);
        const next = leg.arcs[k + 1];
        if (next) {
          const pier = besideLeg(leg, (s + r + next[0] - next[1]) / 2);
          expect(clearance(still, [pier.x, pier.y, ground(pier.x, pier.y) + 3])).toBeLessThan(0);
        }
      }
    expect(wayFree(still, [AQUEDUCT.x - 8, 84, 11], [1, 0, 0], 16, 3.4)).toBe(true);
  });
  it('the aqueduct leads its water without a gap from the spring to the castle', () => {
    let last: Vec3 | null = null;
    for (const leg of LEGS) {
      const { long } = besideLeg(leg, 0);
      for (let s = 0; s <= long; s += 1) {
        const { x, y } = besideLeg(leg, s);
        const p: Vec3 = [x, y, AQUEDUCT.water - 0.2];
        expect(clearance(still, p), `${x} ${y}`).toBeLessThan(0);
        if (last) expect(length(sub(p, last))).toBeLessThan(2);
        last = p;
      }
    }
    const first = besideLeg(LEGS[0]!, 0);
    expect(ground(first.x, first.y)).toBeGreaterThan(AQUEDUCT.water - 1.5);
    // It ends in a tower of the wall.
    expect(clearance({ ...still, things: still.things.filter((t) => t.look === 'brick') }, [last![0] + 1.5, last![1] + 1.5, COURT + 1])).toBeLessThan(0);
  });
  it('mist lies on low ground only', () => {
    expect(MIST.length).toBeGreaterThan(30);
    for (const [x, y, z, r] of MIST) {
      const floor = Math.max(WATER, ground(x, y));
      expect(z - floor).toBeGreaterThan(0.5);
      expect(z - floor).toBeLessThan(2.5);
      expect(floor).toBeLessThan(COURT - 9);
      expect(r).toBeGreaterThan(10);
    }
  });
});

describe('the wind', () => {
  it('rises before the hill and before the keep, sinks behind them', () => {
    const lift = (x: number, y: number, over: number) => castle.rise!([x, y, ground(x, y) + over]);
    expect(lift(-92, 30, 9)).toBeGreaterThan(0.6);
    expect(lift(78, 10, 9)).toBeLessThan(-0.5);
    expect(castle.rise!([KEEP.x - 17, 0, COURT + 16])).toBeGreaterThan(0.5);
    expect(castle.rise!([KEEP.x + 17, 0, COURT + 16])).toBeLessThan(-0.6);
    expect(lift(-92, 30, 50)).toBe(0);
    expect(Math.abs(lift(-150, -40, 9))).toBeLessThan(0.5);
  });
  it('is weaker between walls', () => {
    const blows = (p: Vec3) => length([...windAt(castle, p, 7, 3).slice(0, 2), 0] as unknown as Vec3);
    expect(blows([KEEP.x, 0, COURT + 6])).toBeLessThan(blows([-150, 40, ground(-150, 40) + 6]) * 0.3);
    expect(castle.shelter!([20, ABBEY.y, 8])).toBeLessThan(0.5);
    expect(castle.shelter!([-30, -10, COURT + 4])).toBe(0.5);
    expect(castle.shelter!([-30, -10, COURT + 20])).toBe(1);
  });
  it('helps a glider before the western slope: it keeps more of its height and speed', () => {
    const glider = planeOf('glider');
    const after = (x: number): number => {
      let b: Body = { p: [x, -34, ground(-92, 30) + 14], v: [0, 9, 0], q: attitude(Math.PI / 2, 0, 0), w: [0, 0, 0] };
      const energy = (): number => b.p[2] + (b.v[0] ** 2 + b.v[1] ** 2 + b.v[2] ** 2) / 19.62;
      const from = energy();
      for (let i = 0; i < 7 * 120; i++) {
        const wind = windAt(castle, b.p, i / 120, 4);
        b = fly(glider, b, assisted(glider, b, NO_STICKS, 'steady', wind), wind, 1 / 120);
      }
      return energy() - from;
    };
    expect(after(-98)).toBeGreaterThan(after(-170) + 1.5);
  });
});

describe('what moves at the castle', () => {
  it('the grating of the postern stays open, comes down, stays shut and goes up again', () => {
    expect([gratingAt(5), gratingAt(20), gratingAt(ROUND - 0.001), gratingAt(ROUND + 5)]).toEqual([1, 0, expect.closeTo(1, 3), 1]);
    for (let t = 0; t < ROUND; t += 0.1) expect(Math.abs(gratingAt(t + 0.1) - gratingAt(t))).toBeLessThan(0.05);
    const way: Vec3 = [POSTERN.x + 1.2, POSTERN.y + 0.6, COURT + 4];
    expect(nearestMover(castle, way, 20)!.d).toBeLessThan(0.6);
    expect(nearestMover(castle, way, 5)?.d ?? 9).toBeGreaterThan(3.9);
    expect(wayFree(still, [POSTERN.x - 9, POSTERN.y, COURT + 4], [1, 0, 0], 18, 2.8)).toBe(true);
  });
  it('the sails turn across the way of the wind, clear of ground and mill', () => {
    for (let t = 0; t < 9; t += 0.3) {
      const at = mover('sails').pose(t)!;
      const { l } = axesAt(at);
      const tip: Vec3 = [at.p[0] + l[0] * MILL.r, at.p[1] + l[1] * MILL.r, at.p[2] + l[2] * MILL.r];
      expect(clearance(still, tip), `${t}`).toBeGreaterThan(0.8);
    }
  });
  it('leaves the course free at any moment and never jumps', () => {
    const line = courseLine(castle).filter((_, i) => i % 2 === 0);
    for (let t = 0; t < 100; t += 0.5) {
      for (const p of line) if ((nearestMover(castle, p, t)?.d ?? 9) < 2.2) expect.fail(`${t} ${p.join()}`);
      for (const m of castle.movers!) expect(length(sub(m.pose(t)!.p, m.pose(t + 0.1)!.p)), m.id).toBeLessThan(0.4);
    }
  });
});
