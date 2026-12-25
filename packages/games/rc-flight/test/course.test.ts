import { describe, expect, it } from 'vitest';
import { crosses, lineOf, LINE_STEPS, type Gate } from '../src/course';
import { add, length, sub, wrapAngle, type Vec3 } from '../src/math';
import { aimOf, courseLine, flyTo } from '../src/pilot';
import { clearance } from '../src/place';
import { planeOf } from '../src/planes';
import { circle, hasFinished, homeward, nextGate, overField, PLACE_IDS, placeOf, step, launch, newFlight, timeOf, type FlightState } from '../src/rules';

const gate: Gate = { p: [10, 0, 5], h: 0, r: 2 };

describe('gates', () => {
  it('count when flown through in their direction, inside the ring', () => {
    expect(crosses(gate, [9, 0, 5], [11, 0, 5])).toBe(true);
    expect(crosses(gate, [9, 1.9, 5], [11, 1.9, 5])).toBe(true);
    expect(crosses(gate, [9, 2.1, 5], [11, 2.1, 5])).toBe(false);
    expect(crosses(gate, [9, 0, 7.1], [11, 0, 7.1])).toBe(false);
    expect(crosses(gate, [11, 0, 5], [9, 0, 5])).toBe(false);
    expect(crosses(gate, [8, 0, 5], [9.9, 0, 5])).toBe(false);
    // Slanted: only where it meets the ring's plane matters.
    expect(crosses(gate, [9, -3, 5], [11, 3, 5])).toBe(true);
  });
  it('do not count twice when a step ends exactly on them', () => {
    const [a, b, c]: Vec3[] = [[9, 0, 5], [10, 0, 5], [11, 0, 5]];
    expect([crosses(gate, a!, b!), crosses(gate, b!, c!)]).toEqual([false, true]);
  });
  it('are joined by a line through each of them', () => {
    const second: Gate = { p: [30, 20, 9], h: Math.PI / 2, r: 2 };
    const line = lineOf({ p: [0, 0, 5], h: 0 }, [gate, second]);
    expect(line).toHaveLength(2 * LINE_STEPS + 1);
    expect(length(sub(line[LINE_STEPS]!, gate.p))).toBeCloseTo(0, 9);
    expect(length(sub(line[2 * LINE_STEPS]!, second.p))).toBeCloseTo(0, 9);
    const d = sub(line[2 * LINE_STEPS]!, line[2 * LINE_STEPS - 1]!);
    expect(Math.atan2(d[1], d[0])).toBeCloseTo(Math.PI / 2, 1);
  });
});

/** Flies the whole course by computer. */
export function fly(s: FlightState, limit = 120): FlightState {
  s = launch(s, 1);
  for (let i = 0; i < limit * 60 && s.phase !== 'finished'; i++) s = step(s, flyTo(planeOf(s.plane), s.body, aimOf(placeOf(s.place), s.body, s.gates.length)));
  return s;
}

describe('every course', () => {
  it('has a line with room for an aircraft', () => {
    for (const id of PLACE_IDS) {
      const place = placeOf(id);
      courseLine(place).forEach((p, i) => expect(clearance(place, p), `${id} ${(i / LINE_STEPS).toFixed(2)} ${p.map((c) => c.toFixed(1)).join()}`).toBeGreaterThan(1.1));
    }
  });
  it('has no bend tighter than an aircraft can fly', () => {
    for (const id of PLACE_IDS) {
      const line = courseLine(placeOf(id));
      for (let i = 2; i + 2 < line.length; i++) {
        const [a, b, c] = [line[i - 2]!, line[i]!, line[i + 2]!];
        const turn = Math.abs(wrapAngle(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])));
        expect(length(sub(c, a)) / 2 / Math.max(turn, 1e-6), `${id} ${(i / LINE_STEPS).toFixed(2)}`).toBeGreaterThan(9);
      }
    }
  });
  it('has rings that touch nothing solid', () => {
    for (const id of PLACE_IDS)
      for (const g of placeOf(id).course)
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * 2 * Math.PI;
          expect(clearance(placeOf(id), add(g.p, [-Math.sin(g.h) * Math.cos(a) * g.r, Math.cos(g.h) * Math.cos(a) * g.r, Math.sin(a) * g.r])), `${id} ${g.p.join()}`).toBeGreaterThan(0.15);
        }
  });
  // With every aircraft: in the slow check of each place.
  it.each(PLACE_IDS)('can be flown by the computer pilot without a mishap: %s', (place) => {
        for (const plane of ['glider', 'aerobat'] as const) {
          const s = fly(newFlight({ seed: 9, place, plane, mode: 'timed' }));
          expect(`${plane} ${s.phase} ${s.mishaps} ${s.gates.length}`).toBe(`${plane} finished 0 ${placeOf(place).course.length}`);
          expect(hasFinished(s)).toBe(true);
          expect(timeOf(s)).toBe(s.clock);
          expect(nextGate(s)).toBeUndefined();
        }
  });
  it('is followed by a calm circle over the field', () => {
    let s = fly(newFlight({ seed: 2, mode: 'timed' }));
    for (let i = 0; i < 30 * 60; i++) s = circle(s);
    expect(s.mishaps).toBe(0);
    expect(length(sub(s.body.p, placeOf('bridges').start.p))).toBeLessThan(45);
  });
  it('leads straight out of the last gate first, for whoever comes through it', () => {
    const def = placeOf('port');
    const g = def.course[def.course.length - 1]!;
    // The gate stands in the shed, its axis points east.
    const at = (x: number, y = 0, v: readonly [number, number, number] = [11, 0, 0]) => homeward(def, { p: [g.p[0] + x, g.p[1] + y, g.p[2]], v });
    for (const x of [-0.5, 0, 10, 23]) at(x, 2).forEach((c, i) => expect(c, `${x}`).toBeCloseTo([g.p[0] + x + 12, g.p[1], g.p[2]][i]!, 9));
    // Too far on, not yet there, beside it, or on the way somewhere else: round the field.
    for (const [x, y, v] of [[25, 0, [11, 0, 0]], [-2, 0, [11, 0, 0]], [5, g.r + 1.1, [11, 0, 0]], [5, 0, [-11, 0, 0]], [5, 0, [7, 8, 0]]] as const) expect(at(x, y, v), `${x} ${y} ${v.join()}`).toEqual(overField(def, [g.p[0] + x, g.p[1] + y, g.p[2]]));
  });
  it('that circle has a radius of 24 m, 12 m above the start or the place\'s own middle, and is flown to the left', () => {
    for (const id of PLACE_IDS) {
      const { start, round } = placeOf(id);
      const [x, y, z] = round ?? start.p;
      for (const [u, v] of [[50, 0], [0, 30], [-10, -10], [3, -40]] as const) {
        const aim = overField(placeOf(id), [x + u, y + v, 20]);
        expect(Math.hypot(aim[0] - x, aim[1] - y)).toBeCloseTo(24, 9);
        expect(aim[2]).toBe(z + 12);
        expect(wrapAngle(Math.atan2(aim[1] - y, aim[0] - x) - Math.atan2(v, u))).toBeCloseTo(0.7, 9);
      }
    }
  });
});
