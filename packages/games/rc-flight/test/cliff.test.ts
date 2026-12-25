import { describe, expect, it } from 'vitest';
import { attitude, length, sub, type Vec3 } from '../src/math';
import { courseLine, flyTo } from '../src/pilot';
import { clearance, floorAt, nearestMover, overWater, wayFree, windAt, type PlaceDef } from '../src/place';
import { ARCH, BRIDGE, CLEFT, cleftAt, cliff, edgeAt, ground, LIGHT, NEEDLES, riseAt } from '../src/places/cliff';
import { planeOf, type PlaneId } from '../src/planes';
import { newFlight, step, type FlightState } from '../src/rules';
import { CRUISE } from './fly';

const still: PlaceDef = { ...cliff, movers: [] };
const XS = Array.from({ length: 50 }, (_, i) => -122 + i * 5);
const air = (plane: PlaneId, p: Vec3): FlightState => ({ ...newFlight({ seed: 5, place: 'cliff', plane, assist: 'steady' }), phase: 'flying', since: 9999, air: 9999, clock: 100, body: { p, v: [planeOf(plane).cruise, 0, 0], q: attitude(0, 0, 0), w: [0, 0, 0] } });

describe('the coast', () => {
  it('is meadow behind the edge, a steep face, and sea in front of it', () => {
    for (const x of XS) {
      if (Math.abs(x - cleftAt(edgeAt(x))) < 20) continue;
      expect(ground(x, edgeAt(x) + 2), `${x}`).toBeGreaterThan(16);
      expect(ground(x, edgeAt(x) - 10), `${x}`).toBeLessThan(2);
      expect(ground(x, edgeAt(x) - 40), `${x}`).toBeLessThan(-1);
    }
  });
  it('has a beach in the bay only', () => {
    expect(ground(16, edgeAt(16) - 12)).toBeGreaterThan(0.3);
    // Huts and boats stand on dry sand.
    for (const x of [8, 9, 14, 19, 30]) expect(ground(x, 6.5), `${x}`).toBeGreaterThan(0.3);
    expect(overWater(cliff, -40, edgeAt(-40) - 12)).toBe(true);
    expect(overWater(cliff, LIGHT.x, edgeAt(LIGHT.x) - 12)).toBe(true);
  });
  it('has a cleft one can fly through below the rope bridge, and one climbs out of at its end', () => {
    for (let y = CLEFT.from; y < 50; y += 2) expect(clearance(still, [cleftAt(y), y, floorAt(cliff, cleftAt(y), y) + 4.5]), `${y}`).toBeGreaterThan(3);
    const mid = cleftAt(BRIDGE.y);
    const deck = floorAt(cliff, mid, BRIDGE.y) + 1;
    expect(Array.from({ length: 300 }, (_, k) => deck + k / 10).some((z) => clearance(still, [mid, BRIDGE.y, z]) <= 0)).toBe(true);
    expect(ground(cleftAt(CLEFT.to), CLEFT.to)).toBeGreaterThan(20);
  });
  it('has room in the arch and between the needles', () => {
    expect(wayFree(still, [ARCH.x + 20, ARCH.y, 5], [-1, 0, 0], 40, 3)).toBe(true);
    const [a, b] = [NEEDLES[0], NEEDLES[1]];
    expect(clearance(still, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 10])).toBeGreaterThan(3.9);
    for (const [x, y, , high] of NEEDLES) expect(clearance(still, [x, y, high * 0.6])).toBeLessThan(0);
  });
});

describe('the rising air', () => {
  it('is strongest in front of the edge a little above it, and gone far out, high up and inland', () => {
    for (const x of [-30, 0, 50]) {
      const [edge, top] = [edgeAt(x), ground(x, edgeAt(x) + 1)];
      const best = riseAt([x, edge - 4, top + 4]);
      expect(best).toBeGreaterThan(2);
      for (const p of [[x, edge - 25, top + 4], [x, edge + 12, top + 4], [x, edge - 4, 2], [x, edge - 4, top + 24]] as const) expect(riseAt(p), p.join()).toBeLessThan(best * 0.4);
      for (const p of [[x, edge - 46, top], [x, edge + 31, top], [x, edge - 4, top + 31]] as const) expect(riseAt(p) + 0, p.join()).toBeCloseTo(0, 9);
      expect(riseAt([x, edge + 20, top + 4])).toBeLessThan(-0.2);
    }
  });
  it('is part of the wind there, and of no other place', () => {
    const p: Vec3 = [0, edgeAt(0) - 4, 26];
    expect(windAt(cliff, p, 9, 4)[2] - windAt({ ...cliff, rise: () => 0 }, p, 9, 4)[2]).toBeCloseTo(riseAt(p), 9);
  });
  it('carries the glider without its motor for minutes, but not above the open sea', () => {
    const glide = (line: (x: number) => number, seconds: number): FlightState => {
      let s = air('glider', [-40, line(-40), 34]);
      let east = true;
      for (let i = 0; i < seconds * 60 && s.phase === 'flying' && !s.ground; i++) {
        const [x, y] = s.body.p;
        if (east ? x > 42 : x < -42) east = !east;
        // Towards the sea in its bends, level otherwise.
        const to = x + (east ? 12 : -12);
        s = step(s, { ...CRUISE, ...flyTo(planeOf('glider'), s.body, [to, Math.min(line(to), y + 20), s.body.p[2]]), throttle: 0, pitch: 0 });
      }
      return s;
    };
    const soaring = glide((x) => edgeAt(x) - 6, 120);
    expect(soaring).toMatchObject({ phase: 'flying', ground: false, mishaps: 0 });
    expect(soaring.body.p[2]).toBeGreaterThan(28);
    const sinking = glide(() => -72, 60);
    expect(sinking.body.p[2]).toBeLessThan(34 - 10);
  });
});

describe('what moves at the coast', () => {
  it('never jumps and keeps off the course; the gulls cannot be hit', () => {
    for (const m of cliff.movers!) {
      if (m.id.startsWith('gull')) expect(m.things.every((t) => t.soft)).toBe(true);
      for (let t = 0; t < 300; t += 0.5) expect(length(sub(m.pose(t)!.p, m.pose(t + 0.1)!.p)), `${m.id} ${t}`).toBeLessThan(1);
    }
    for (let t = 0; t < 120; t += 1) for (const p of courseLine(cliff)) expect(nearestMover(cliff, p, t)?.d ?? 9).toBeGreaterThan(1.5);
  }, 30_000);
  it('gulls sail where the air rises, clear of the lighthouse', () => {
    for (const m of cliff.movers!.filter((g) => g.id.startsWith('gull')))
      for (let t = 0; t < 200; t += 2) {
        const { p } = m.pose(t)!;
        expect(riseAt(p), `${m.id} ${t}`).toBeGreaterThan(0.7);
        expect(clearance(still, p)).toBeGreaterThan(1.5);
      }
  });
  it('the basket hangs clear of ground, water and jetty and rests at both ends', () => {
    const basket = cliff.movers!.find((m) => m.id === 'basket')!;
    for (let t = 0; t < 50; t += 0.5) {
      const { p } = basket.pose(t)!;
      expect(p[2] - 2.3 - floorAt(cliff, p[0], p[1], p[2]), `${t}`).toBeGreaterThan(0.3);
    }
    for (const t of [0, 25, 50]) expect(length(sub(basket.pose(t)!.p, basket.pose(t + 2)!.p))).toBeLessThan(0.01);
  });
});
