import { describe, expect, it } from 'vitest';
import { length, sub, type Vec3 } from '../src/math';
import { courseLine } from '../src/pilot';
import { clearance, nearestMover, overWater, wayFree, windAt, type PlaceDef } from '../src/place';
import { bare, BASIN, BELT, beltAt, FRAME, ground, LAKE, LORRY_PACE, offPit, PIT, quarry, RISE, SITE, TOOTH, WALLS } from '../src/places/quarry';

const still: PlaceDef = { ...quarry, movers: [] };

describe('the pit', () => {
  it('goes up in four steps of the same height, each of them level to stand on', () => {
    WALLS.forEach((w, k) => {
      // To the north-west, where the hill is higher than every step.
      const at = (r: number): number => ground(PIT.x - 0.8 * r * PIT.long, PIT.y + 0.6 * r);
      if (k < 3) expect(at(w + 10)).toBeCloseTo(RISE * (k + 1), 6);
      expect(at(w - 1)).toBeCloseTo(RISE * k, 6);
      if (k < 3) expect(at(w + 6)).toBeCloseTo(at(w + 16), 6);
    });
  });
  it('is open to the east, level all the way from the plain to the crusher', () => {
    for (let x = -10; x <= 160; x += 2) for (const y of [-10, 0, 10]) expect(ground(x, y), `${x} ${y}`).toBeCloseTo(0, 6);
    expect(ground(30, 30)).toBeGreaterThan(-0.01);
    expect(ground(-150, 0)).toBeGreaterThan(30);
  });
  it('has a lake at its bottom, and nowhere else', () => {
    expect(overWater(quarry, LAKE.x, LAKE.y)).toBe(true);
    for (let x = -190; x <= 190; x += 10) for (let y = -150; y <= 150; y += 10) if (Math.hypot(x - LAKE.x, y - LAKE.y) > LAKE.r + 2) expect(overWater(quarry, x, y), `${x} ${y}`).toBe(false);
  });
  it('is bare rock inside, and wood and grass begin at its edge', () => {
    expect(bare(PIT.x, 20)).toBeGreaterThan(0.9);
    expect(bare(SITE.x, SITE.y)).toBe(1);
    expect(bare(-170, 0)).toBe(0);
    expect(bare(120, -20)).toBe(0);
    for (const t of quarry.things.filter((o) => o.look === 'foliage')) if (t.solid.kind === 'ball') expect(quarry.green!(t.solid.at[0], t.solid.at[1])).toBe(true);
    expect(offPit(PIT.x, 30)).toBe(30);
    expect(offPit(PIT.x + 50, 0)).toBe(40);
  });
  it('is calmer than the hill above it', () => {
    const blows = (p: Vec3) => length(windAt({ ...quarry, gust: 0 }, p, 7, 3));
    expect(blows([0, 20, 10])).toBeLessThan(0.6 * blows([0, 20, 40]));
  });
});

describe('what stands there', () => {
  it('leaves the ways free: below the belt between its legs, through the frame of the hall', () => {
    expect(beltAt(BELT.to[0])).toBeCloseTo(BELT.to[1], 9);
    for (const y of [3]) expect(wayFree(still, [BELT.x + 8, y, 4.8], [-1, 0, 0], 16, 3.4), `${y}`).toBe(true);
    expect(wayFree(still, [FRAME.x[0] - 4, 44, 5.2], [1, 0, 0], FRAME.x[1] - FRAME.x[0] + 8, 3.9)).toBe(true);
    expect(clearance(still, [BELT.x, 3, beltAt(3)])).toBeLessThan(0.3);
    expect(clearance(still, [112, 44, FRAME.high + 0.2])).toBeLessThan(0.2);
    expect(clearance(still, [TOOTH.x, TOOTH.y, 12])).toBeLessThan(0);
  });
  it('the ring for blasting is open inside and closed by blocks, but for its way in', () => {
    expect(clearance(still, [BASIN.x, BASIN.y, ground(BASIN.x, BASIN.y) + 1])).toBeGreaterThan(0.9);
    const shut = Array.from({ length: 28 }, (_, k) => (k / 28) * 2 * Math.PI).filter((a) => clearance(still, [BASIN.x + BASIN.r * Math.cos(a), BASIN.y + BASIN.r * Math.sin(a), ground(BASIN.x, BASIN.y) + 0.8]) < 0.6).length;
    expect(shut).toBeGreaterThan(22);
    expect(shut).toBeLessThan(28);
  });
  it('the lorry goes round at walking pace, stays on the floor of the pit, and leaves the course free', () => {
    const { pose } = quarry.movers![0]!;
    const line = courseLine(quarry).filter((_, i) => i % 3 === 0);
    for (let t = 0; t < 70; t += 0.25) {
      const [a, b] = [pose(t)!, pose(t + 0.1)!];
      expect(length(sub(b.p, a.p)) / 0.1).toBeLessThan(LORRY_PACE * 1.05);
      const turn = Math.abs(Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h)));
      expect(turn, `${t}`).toBeLessThan(0.35);
      expect(Math.abs(a.p[2])).toBeLessThan(0.3);
      for (const [u, v] of [[3, 0], [-3, 0], [0, 1.4], [0, -1.4]] as const) expect(clearance(still, [a.p[0] + u * Math.cos(a.h) - v * Math.sin(a.h), a.p[1] + u * Math.sin(a.h) + v * Math.cos(a.h), 1.5]), `${t}`).toBeGreaterThan(0.4);
      for (const p of line) expect(nearestMover(quarry, p, t)?.d ?? 9, `${t} ${p.join()}`).toBeGreaterThan(1.8);
    }
  });
});
