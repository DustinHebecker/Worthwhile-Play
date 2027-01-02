import { describe, expect, it } from 'vitest';
import { length, sub } from '../src/math';
import { courseLine } from '../src/pilot';
import { clearance, floorAt, nearestMover, overWater, wayFree, windAt, type PlaceDef } from '../src/place';
import { BALCONIES, CART_PACE, CHURCH, FIELD, green, ground, HALL, PAD, POND, STORE, town, TUBE } from '../src/places/town';

const still: PlaceDef = { ...town, movers: [] };

describe('the town', () => {
  it('is level, with a pond in the park and hills far out', () => {
    for (let x = -130; x <= 130; x += 10) for (let y = -110; y <= 110; y += 10) if (Math.hypot(x - POND.x, y - POND.y) > POND.r + 3) expect(ground(x, y), `${x} ${y}`).toBeCloseTo(0, 6);
    expect(overWater(town, POND.x, POND.y)).toBe(true);
    expect(overWater(town, 0, 0)).toBe(false);
    expect(ground(-330, 0)).toBeGreaterThan(8);
  });
  it('the arch of the town hall and the way below the glass bridge are free', () => {
    expect(wayFree(still, [0, HALL.y[0] - 6, 4.2], [0, 1, 0], HALL.y[1] - HALL.y[0] + 12, 3.2)).toBe(true);
    expect(clearance(still, [HALL.arch + 1.5, HALL.y[0] + 4, 4])).toBeLessThan(0.1);
    expect(wayFree(still, [TUBE.x - 16, (TUBE.y[0] + TUBE.y[1]) / 2, 4.2], [1, 0, 0], 32, 3.4)).toBe(true);
    expect(clearance(still, [TUBE.x, TUBE.y[0] + 4, TUBE.z + 1])).toBeLessThan(0.1);
  });
  it('one can stand on the pad, the warehouse and the balconies, with open sky above', () => {
    for (const [x, y, z] of [PAD, [(STORE.x[0] + STORE.x[1]) / 2, (STORE.y[0] + STORE.y[1]) / 2, STORE.high] as const, ...BALCONIES]) {
      expect(floorAt(town, x, y, z + 0.5), `${x} ${y}`).toBeCloseTo(z, 1);
      for (let up = 3; up < 24; up += 3) expect(clearance(still, [x, y, z + up]), `${x} ${y} ${up}`).toBeGreaterThan(1.1);
    }
  });
  it('the field of the stadium is open: nothing stands on it but the goals', () => {
    for (let a = 0; a < 6.28; a += 0.3) expect(clearance(still, [FIELD.x + 18 * Math.cos(a), FIELD.y + 15 * Math.sin(a), 3])).toBeGreaterThan(1.5);
    expect(clearance(still, [CHURCH.x, CHURCH.y, 5])).toBeLessThan(0);
  });
  it('no tree stands on paving', () => {
    for (const t of town.things) if (t.look === 'foliage' && t.solid.kind === 'ball') expect(green(t.solid.at[0], t.solid.at[1])).toBe(true);
  });
  it('is calmer between the houses than above them', () => {
    const blows = (z: number) => length(windAt({ ...town, gust: 0 }, [0, -10, z], 7, 3));
    expect(blows(5)).toBeLessThan(0.7 * blows(30));
  });
  it('three carts go round at walking pace, one behind the other, and leave houses and course free', () => {
    const line = courseLine(town).filter((_, i) => i % 3 === 0);
    for (const { id, pose } of town.movers!)
      for (let t = 0; t < 200; t += 0.5) {
        const [a, b] = [pose(t)!, pose(t + 0.1)!];
        expect(length(sub(b.p, a.p)) / 0.1, `${id} ${t}`).toBeLessThan(CART_PACE * 1.05);
        expect(Math.abs(Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h))), `${id} ${t}`).toBeLessThan(0.35);
        for (const u of [-2, 0, 2]) expect(clearance(still, [a.p[0] + u * Math.cos(a.h), a.p[1] + u * Math.sin(a.h), 1.5]), `${id} ${t}`).toBeGreaterThan(1.1);
      }
    for (let t = 0; t < 180; t += 1) {
      const [a, b, c] = town.movers!.map((m) => m.pose(t)!.p);
      expect(Math.min(length(sub(a!, b!)), length(sub(b!, c!)))).toBeGreaterThan(5);
      for (const p of line) expect(nearestMover(town, p, t)?.d ?? 9, `${t} ${p.join()}`).toBeGreaterThan(1.8);
    }
  });
});
