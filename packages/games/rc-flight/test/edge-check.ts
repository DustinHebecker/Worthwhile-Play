import { expect } from 'vitest';
import { attitude, length } from '../src/math';
import { BELT, borderOf, floorAt, nearest } from '../src/place';
import { planeOf, type PlaneId } from '../src/planes';
import { isValidState, newFlight, placeOf, step, type FlightState, type PlaceId } from '../src/rules';
import { CRUISE } from './fly';

/** Farthest anything flies beyond the area, m, and longest time until it is back inside, s. */
const BEYOND = 50;
const BACK = 16;
/** Side at which it leaves, and heading. */
export const WAYS = [[[1, 0], 0], [[-1, 0], Math.PI], [[0, 1], Math.PI / 2], [[0, -1], -Math.PI / 2], [[0.8, 1], 0.7]] as const;

/** Whichever way an aircraft leaves the area, slow or fast, and whatever the stick does: it comes back, and could be stored at any moment. */
export function checkEdge(place: PlaceId, planes: readonly PlaneId[], ways: readonly (typeof WAYS)[number][] = WAYS): void {
  const def = placeOf(place);
  for (const plane of planes)
    for (const [side, h] of ways)
      for (const throttle of [CRUISE.throttle, 1]) {
        // As fast as a dive with full throttle makes it.
        const v = planeOf(plane).cruise * (throttle === 1 ? 2.1 : 1);
        const before = throttle === 1 ? 30 : 2;
        const z = Math.min(def.ceiling - 12, 72);
        let s: FlightState = { ...newFlight({ seed: 900, place, plane }), phase: 'flying', since: 9999, air: 9999, body: { p: [side[0] * (def.half[0] - before), side[1] * (def.half[1] - before), z], v: [v * Math.cos(h), v * Math.sin(h), 0], q: attitude(h, 0, 0), w: [0, 0, 0] } };
        let [out, beyond, longest] = [0, 0, 0];
        for (let i = 0; i < 22 * 60; i++) {
          s = step(s, { ...CRUISE, throttle, roll: i % 400 < 200 ? 0 : 0.6 });
          out = s.returning ? out + 1 : 0;
          longest = Math.max(longest, out);
          beyond = Math.max(beyond, Math.abs(s.body.p[0]) - def.half[0], Math.abs(s.body.p[1]) - def.half[1]);
          if (i % 30 === 0) expect(isValidState(s), `${plane} ${h}`).toBe(true);
        }
        expect(beyond, `${plane} ${h} ${throttle}`).toBeLessThan(BEYOND);
        expect(longest / 60, `${plane} ${h} ${throttle}`).toBeLessThan(BACK);
      }
}

/** The strip along the edge, inside and as wide again outside, holds nothing one could hit. */
export function checkBelt(place: PlaceId): void {
  const def = placeOf(place);
  const still = { ...def, movers: [] };
  const [X, Y] = def.half;
  const hit: string[] = [];
  for (let x = -X - BELT; x <= X + BELT; x += 5)
    for (let y = -Y - BELT; y <= Y + BELT; y += 5) {
      if (Math.abs(x) < X - BELT && Math.abs(y) < Y - BELT) continue;
      const floor = floorAt(def, x, y);
      for (const over of [2, 6, 11, 18, 27]) if ((nearest(still, [x, y, floor + over])?.d ?? 9) <= 1) hit.push(`${x} ${y} +${over}`);
    }
  expect(hit, place).toEqual([]);
}
/** Whoever reaches the edge, low or higher, straight or slanting, is brought back without touching anything, and has room when the sticks are free again. */
export function checkReturn(place: PlaceId, planes: readonly PlaneId[]): void {
  const def = placeOf(place);
  borderOf(def).forEach(([x, y], k) => {
    const plane = planes[k % planes.length]!;
    const out = Math.abs(x) >= def.half[0] ? (x > 0 ? 0 : Math.PI) : y > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const [slant, over] of [[0, 5], [k % 2 ? 0.9 : -0.9, 5], [k % 2 ? -0.5 : 0.5, 16]] as const) {
      const h = out + slant;
      const v = planeOf(plane).cruise;
      const p = [x - Math.cos(h) * 4, y - Math.sin(h) * 4] as const;
      let s: FlightState = { ...newFlight({ seed: 900 + k, place, plane, assist: 'steady' }), phase: 'flying', since: 9999, air: 9999, clock: k * 97, body: { p: [p[0], p[1], floorAt(def, p[0], p[1]) + over], v: [v * Math.cos(h), v * Math.sin(h), 0], q: attitude(h, 0, 0), w: [0, 0, 0] } };
      let gone = false;
      let free = 0;
      for (let i = 0; i < 30 * 60 && free < 90; i++) {
        s = step(s, CRUISE);
        gone ||= s.returning;
        if (gone && !s.returning) free++;
        expect(s.mishaps, `${place} ${plane} ${x.toFixed(0)},${y.toFixed(0)} ${h.toFixed(1)} +${over}: ${s.lastCrash} at ${s.body.p.map((c) => c.toFixed(0))}`).toBe(0);
      }
      expect(free, `${place} ${plane} ${x.toFixed(0)},${y.toFixed(0)}`).toBe(90);
      // Helicopters stop and stand where they were let go; what hangs on a wing flies on.
      if (!planeOf(plane).rotor) expect(length(s.body.v)).toBeGreaterThan(4);
    }
  });
}
