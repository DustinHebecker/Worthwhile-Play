import { describe, expect, it } from 'vitest';
import { length, sub, type Vec3 } from '../src/math';
import { courseLine } from '../src/pilot';
import { clearance, floorAt, nearestMover, overWater, wayFree, windAt, type PlaceDef } from '../src/place';
import { ALLEY, CARRY, COLS, CONTAINER, EACH, LOAD, port, QUAY, ROWS, SHED, shipCrane, TUNNEL, YARD, yardCrane } from '../src/places/port';

const still: PlaceDef = { ...port, movers: [] };
const [LONG, WIDE, HIGH] = CONTAINER;
/** One round of the yard crane, and of the ship's crane, s. */
const [YARD_ROUND, SHIP_ROUND] = [6 * EACH, 2 * EACH];
const corners = ([x, y, z]: Vec3): Vec3[] => [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [0, 1].map((c): Vec3 => [x + (a * LONG) / 2, y + (b * WIDE) / 2, z + c * HIGH])));

describe('the yard', () => {
  it('has free lanes along and across, and blocks between them', () => {
    for (const y of [-1, 28.4]) expect(wayFree(still, [-104, y, 9], [1, 0, 0], 208, 3), `lane ${y}`).toBe(true);
    expect(wayFree(still, [-72, 55.5, 9], [1, 0, 0], 176, 3)).toBe(true);
    for (const x of [-58, 0, 58]) expect(wayFree(still, [x, 0, 9], [0, 1, 0], 84, 3), `cross lane ${x}`).toBe(true);
    for (const [a] of COLS.slice(0, 3)) for (const [c] of ROWS) expect(clearance(still, [a + 3, c + 1, YARD + 1.3])).toBeLessThan(0);
  });
  it('can be flown through: the gate of containers, the shed, the gap in the ship', () => {
    expect(wayFree(still, [TUNNEL.x + 14, TUNNEL.y, YARD + 3.9], [-1, 0, 0], 28, 3)).toBe(true);
    expect(clearance(still, [TUNNEL.x + 1.3, TUNNEL.y, TUNNEL.top + 1])).toBeLessThan(0);
    expect(wayFree(still, [SHED.x[0] - 6, SHED.y, YARD + 5], [1, 0, 0], SHED.x[1] - SHED.x[0] + 12, 3)).toBe(true);
    expect(wayFree(still, [-17.5, -70, 14], [0, 1, 0], 62, 3)).toBe(true);
  });
  it('ends at the quay; beyond it is water', () => {
    expect(floorAt(port, 0, QUAY + 5)).toBe(YARD);
    expect(overWater(port, 0, QUAY - 5)).toBe(true);
  });
  it('shelters its lanes from the sea breeze', () => {
    const at = (p: Vec3) => Math.hypot(...windAt(port, p, 9, 4));
    expect(at([0, 29, 10])).toBeLessThan(at([0, 29, 20]) * 0.6);
  });
});

describe('the yard crane', () => {
  const inAlley = (t: number) => [0, 1, 2].filter((i) => Math.abs(yardCrane.load(i, t)[0] - ALLEY.x) < 0.01 && yardCrane.load(i, t)[2] < YARD + 3 * HIGH).length;
  it('builds a wall in the alley, one container after the other, and takes it down again', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((k) => inAlley(k * EACH + (k < 6 ? CARRY + 1 : 0.1)))).toEqual([1, 2, 3, 2, 1, 0, 0]);
    // Free down to the ground at first; at its highest one flies above it.
    const height = (t: number) => {
      let z = YARD + 0.5;
      while ((nearestMover(port, [ALLEY.x, ALLEY.y, z], t)?.d ?? 9) < 0.4) z += 0.1;
      return z;
    };
    expect(height(6 * EACH - 1)).toBeCloseTo(YARD + 0.5, 6);
    expect(height(3 * EACH - 1)).toBeGreaterThan(YARD + 3 * HIGH);
    expect(wayFree(still, [ALLEY.x, ALLEY.y - 14, YARD + 4], [0, 1, 0], 28, 3)).toBe(true);
  });
  it('never drops a container into another nor into a block, and nothing jumps', () => {
    for (let t = 0; t < 2 * YARD_ROUND; t += 0.25) {
      const loads = [0, 1, 2].map((i) => yardCrane.load(i, t));
      loads.forEach((p, i) => {
        expect(length(sub(p, yardCrane.load(i, t + 0.1))), `${i} ${t}`).toBeLessThan(0.7);
        for (const c of corners(p)) expect(clearance(still, [c[0], c[1], c[2] + 0.05]), `${i} ${t}`).toBeGreaterThan(-0.01);
        for (const q of loads.slice(i + 1)) expect(Math.abs(p[0] - q[0]) >= LONG - 1e-6 || Math.abs(p[2] - q[2]) >= HIGH - 1e-6, `${i} ${t}`).toBe(true);
      });
      expect(length(sub(yardCrane.hook(t), yardCrane.hook(t + 0.1))), `${t}`).toBeLessThan(1.2);
    }
  });
  it('begins anew without a jump', () => {
    for (const i of [0, 1, 2]) expect(length(sub(yardCrane.load(i, YARD_ROUND - 0.01), yardCrane.load(i, YARD_ROUND + 0.01)))).toBeLessThan(0.05);
    expect(length(sub(yardCrane.hook(YARD_ROUND - 0.01), yardCrane.hook(YARD_ROUND + 0.01)))).toBeLessThan(0.05);
  });
});

describe('the crane at the ship', () => {
  it('takes a container ashore and back, clear of the ship and of its own legs', () => {
    expect(shipCrane.load(0, 0)).toEqual([LOAD.x, LOAD.ship, LOAD.up]);
    expect(shipCrane.load(0, CARRY + 1)).toEqual([LOAD.x, LOAD.shore, LOAD.down]);
    for (let t = 0; t < 2 * SHIP_ROUND; t += 0.1) {
      const p = shipCrane.load(0, t);
      expect(length(sub(p, shipCrane.load(0, t + 0.1))), `${t}`).toBeLessThan(1);
      for (const c of corners(p)) expect(clearance(still, [c[0], c[1], c[2] + 0.05]), `${t} ${c.join()}`).toBeGreaterThan(-0.01);
    }
  });
});

describe('what moves in the port', () => {
  it('leaves the course free at any moment', () => {
    const line = courseLine(port).filter((_, i) => i % 3 === 0);
    for (let t = 0; t < 264; t += 1) for (const p of line) expect(nearestMover(port, p, t)?.d ?? 9, `${t} ${p.join()}`).toBeGreaterThan(1.5);
  }, 30_000);
  it('the ropes reach from the hook to the beam, in pieces', () => {
    for (const [id, hook, beam] of [['yard', yardCrane.hook, YARD + 16.4], ['ship', shipCrane.hook, 29.4]] as const)
      for (let t = 0; t < 60; t += 0.7) {
        const tops = port.movers!.filter((m) => m.id.startsWith(`${id}-rope`)).flatMap((m) => m.pose(t) ?? []).map((q) => q.p[2]);
        const top = hook(t)[2] + HIGH;
        expect(tops.length * 2.5, `${id} ${t}`).toBeGreaterThan(beam - top - 3.2);
        expect(Math.min(beam, ...tops), `${id} ${t}`).toBeLessThan(top + 3.2);
      }
  });
  it('the vehicles go to and fro on their lanes, clear of cranes and blocks', () => {
    for (const m of port.movers!.filter((x) => x.id.startsWith('cart')))
      for (let t = 0; t < 130; t += 0.5) {
        const { p } = m.pose(t)!;
        expect(length(sub(p, m.pose(t + 0.1)!.p))).toBeLessThan(0.5);
        for (const u of [-6.8, 0, 6.8]) for (const v of [-1.3, 1.3]) expect(clearance(still, [p[0] + u, p[1] + v, YARD + 3]), `${m.id} ${t}`).toBeGreaterThan(0.5);
      }
  });
});
