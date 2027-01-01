import { describe, expect, it } from 'vitest';
import { attitude, length, sub, type Vec3 } from '../src/math';
import { courseLine, entryOf, flyTo, stranded } from '../src/pilot';
import { clearance, nearestMover, wayFree, windAt, type PlaceDef } from '../src/place';
import { canyon, COLS, ROWS, TARGET, trainAt } from '../src/places/canyon';
import { classOf, planeOf, planesAt, type PlaneId } from '../src/planes';
import { isValidState, launch, newFlight, offTarget, step, type FlightState } from '../src/rules';
import { CRUISE } from './fly';

const still: PlaceDef = { ...canyon, movers: [] };
const near = (plane: PlaneId, p: Vec3): FlightState => ({ ...newFlight({ seed: 5, place: 'canyon', plane, mode: 'stunt', assist: 'steady' }), phase: 'flying', since: 9999, air: 9999, clock: 100, body: { p, v: [planeOf(plane).cruise, 0, 0], q: attitude(0, 0, 0), w: [0, 0, 0] } });

describe('the town', () => {
  it('has streets free of houses, footbridges high above them', () => {
    for (const y of [0, 55]) expect(wayFree(still, [-118, y, 11], [1, 0, 0], 236, 3), `avenue ${y}`).toBe(true);
    expect(wayFree(still, [-118, -55, 13], [1, 0, 0], 236, 3)).toBe(true);
    for (const x of [-60, 0, 60]) expect(wayFree(still, [x, -100, 14], [0, 1, 0], 200, 3), `street ${x}`).toBe(true);
    // Below a footbridge there is room, it is solid itself.
    expect(clearance(still, [0, 20, 25])).toBeLessThan(0);
    expect(clearance(still, [0, 20, 15])).toBeGreaterThan(3.9);
  });
  it('can be flown through: the house over the street, the floors of the building site, the alley', () => {
    expect(wayFree(still, [60, 5, 32], [0, 1, 0], 45, 3)).toBe(true);
    expect(clearance(still, [60, 29, 50])).toBeLessThan(0);
    for (let k = 0; k < 4; k++) expect(wayFree(still, [8, -33, (k + 0.5) * 5.6], [1, 0, 0], 42, 1.8), `floor ${k}`).toBe(true);
    expect(wayFree(still, [-30, 8, 5.5], [0, 1, 0], 42, 1.5)).toBe(true);
  });
  it('has wind along the avenues and above the roofs, less in the streets across', () => {
    const at = (p: Vec3) => length(windAt(canyon, p, 9, 4));
    expect(at([0, 0, 20])).toBeGreaterThan(at([0, 29, 20]) * 2);
    expect(at([0, 29, 80])).toBeGreaterThan(at([0, 29, 20]) * 1.8);
  });
  it('has blocks between its streets', () => {
    expect([COLS.length, ROWS.length]).toEqual([4, 4]);
    for (const x of COLS) for (const s of [-60, 0, 60]) expect(x[1] <= s - 9 || x[0] >= s + 9).toBe(true);
  });
});

describe('what moves in town', () => {
  it('keeps clear of houses and of the course', () => {
    const line = courseLine(canyon);
    for (const m of canyon.movers!)
      for (let t = 0; t < 240; t += 0.5) {
        const at = m.pose(t);
        if (!at) continue;
        const q = m.pose(t + 0.1);
        // Never jumps, round corners neither.
        if (q) expect(length(sub(at.p, q.p)), `${m.id} ${t}`).toBeLessThan(1.4);
        if (m.id.startsWith('car')) for (const [u, v] of [[2, 0.9], [2, -0.9], [-2, 0.9], [-2, -0.9]] as const) expect(clearance(still, [at.p[0] + u * Math.cos(at.h) - v * Math.sin(at.h), at.p[1] + u * Math.sin(at.h) + v * Math.cos(at.h), 0.9]), `${m.id} ${t}`).toBeGreaterThan(0.4);
        if (m.id === 'airship') expect(clearance(still, at.p)).toBeGreaterThan(3.9);
      }
    for (let t = 0; t < 130; t += 1) for (const p of line) expect(nearestMover(canyon, p, t)?.d ?? 9).toBeGreaterThan(1.2);
  }, 30_000);
  it('the train runs both ways and vanishes in the stations', () => {
    const seen = [0, 1, 2, 3].map((n) => trainAt(n * 38 + 5)!.east);
    expect(seen).toEqual([true, false, true, false]);
    for (let t = 0; t < 160; t += 0.1) if (!trainAt(t) !== !trainAt(t + 0.1)) expect(Math.abs((trainAt(t) ?? trainAt(t + 0.1))!.x)).toBeGreaterThan(145);
  });
});

describe('the roof to land on', () => {
  it('can be landed on with "Steady" and every aircraft, over the square', () => {
    // Two glide far: they aim at the edge of the roof.
    for (const plane of planesAt('canyon').filter((p) => classOf(p) === 'wings')) {
      let s = near(plane, [TARGET[0] - 55, TARGET[1], TARGET[2] + 4.5]);
      for (let i = 0; i < 1500 && s.phase === 'flying' && !(s.ground && length(s.body.v) < 0.1); i++) s = step(s, { ...CRUISE, ...(s.ground ? {} : flyTo(planeOf(plane), s.body, [Math.max(TARGET[0] - (['wing', 'stealth'].includes(plane) ? 8 : 0), s.body.p[0] + 10), TARGET[1], TARGET[2]])), throttle: 0 });
      expect(s, plane).toMatchObject({ phase: 'flying', ground: true, landings: 1, mishaps: 0 });
      expect(s.body.p[2]).toBeCloseTo(TARGET[2] + 0.2, 1);
      expect(offTarget(s)).toBeLessThan(30);
      expect(s.figures.map((f) => f.kind)).toContain('deck');
    }
  });
});

describe('a computer pilot lost between the houses', () => {
  it('is set down on the way to its gate instead of going all the way back', () => {
    expect(canyon.course.map((_, i) => entryOf(canyon, i)).slice(0, 3)).toEqual([0, 0, 0]);
    const f = { phase: 'flying', gates: [100, 200, 300, 400, 500], since: 5000 };
    expect(stranded(canyon, f, 500 + 60 * 10)).toBe(false);
    expect(stranded(canyon, f, 500 + 60 * 12)).toBe(true);
    expect(stranded(canyon, { ...f, since: 100 }, 5000)).toBe(false);
    expect(stranded(canyon, { ...f, phase: 'tumble' }, 5000)).toBe(false);
    expect(stranded(canyon, { ...f, gates: [100] }, 5000)).toBe(false);
    expect(stranded(canyon, { ...f, gates: canyon.course.map((_, i) => i + 1) }, 5000)).toBe(false);
    let s = launch(newFlight({ seed: 2, place: 'canyon', mode: 'race', rivals: 1 }), 1);
    for (let i = 0; i < 3; i++) s = step(s, CRUISE);
    const lost = { ...s.rivals[0]!, gates: [100, 200, 300, 400, 500], since: 5000, body: { ...s.rivals[0]!.body, p: [80, 0, 70] as Vec3 } };
    s = step({ ...s, clock: 1300, rivals: [lost] }, CRUISE);
    expect(s.rivals[0]!.phase).toBe('held');
    // Half-way between its last gate and the next.
    expect(length(sub(s.rivals[0]!.body.p, [-30, 55, 17]))).toBeLessThan(3);
    expect(isValidState(s)).toBe(true);
  });
});
