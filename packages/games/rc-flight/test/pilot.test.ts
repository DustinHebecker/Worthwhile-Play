import { entryOf } from '../src/pilot';
import { describe, expect, it } from 'vitest';
import { gateAxis } from '../src/course';
import { add, dot, length, sub, type Vec3 } from '../src/math';
import { aimOf, approachOf, flyTo, homeIn, LOST, steer } from '../src/pilot';
import { clearance } from '../src/place';
import { planeOf } from '../src/planes';
import { PLACE_IDS, placeOf } from '../src/rules';
import { aloft } from './fly';

const place = placeOf('bridges');
const trainer = planeOf('trainer');

describe('approach to a missed gate', () => {
  it('is a circle that is free, inside the area, and leads into the axis of its gate', () => {
    for (const id of PLACE_IDS) {
      const at = placeOf(id);
      at.course.forEach((_, n) => {
        // A gate in a hall is reached through the door before it.
        const i = entryOf(at, n);
        const g = at.course[i]!;
        const c = approachOf(at, i);
        expect(c.open, `${id} ${n + 1}`).toBe(true);
        expect(approachOf(at, i)).toBe(c);
        const from = add(g.p, gateAxis(g), -c.run);
        const r = Math.hypot(from[0] - c.at[0], from[1] - c.at[1]);
        // At the point of the circle before the gate the way round is the gate's direction.
        const round: Vec3 = [(-(from[1] - c.at[1]) / r) * c.turn, ((from[0] - c.at[0]) / r) * c.turn, 0];
        expect(dot(round, gateAxis(g)), `${id} ${i + 1}`).toBeCloseTo(1, 6);
        for (let k = 0; k < 24; k++) {
          const p: Vec3 = [c.at[0] + Math.cos((k / 12) * Math.PI) * r, c.at[1] + Math.sin((k / 12) * Math.PI) * r, c.z];
          expect(clearance(at, p), `${id} ${i + 1}`).toBeGreaterThanOrEqual(2.5);
          expect(Math.abs(p[0])).toBeLessThan(at.half[0]);
          expect(Math.abs(p[1])).toBeLessThan(at.half[1]);
        }
        expect(c.z - g.p[2]).toBeLessThan(c.run * 0.55);
      });
    }
  });
  it('goes straight through when the gate lies ahead, else round the circle', () => {
    const g = place.course[11]!;
    const axis = gateAxis(g);
    const before = aloft({ p: add(g.p, axis, -15), h: g.h }).body;
    expect(length(sub(homeIn(place, before, 11), add(g.p, axis, 3)))).toBeCloseTo(0, 6);
    // Same place, flying the other way; and beyond the gate.
    for (const b of [aloft({ p: add(g.p, axis, -15), h: g.h + Math.PI }).body, aloft({ p: add(g.p, axis, 6), h: g.h }).body]) expect(length(sub(homeIn(place, b, 11), b.p))).toBeCloseTo(10, 0);
  });
  it('turns towards the circle from outside and away from its middle from inside', () => {
    const c = approachOf(place, 11);
    const far = aloft({ p: [c.at[0] + 45, c.at[1], c.z], h: 0 }).body;
    expect(homeIn(place, far, 11)[0]).toBeLessThan(far.p[0]);
    const inside = aloft({ p: [c.at[0] + 2, c.at[1], c.z], h: 0, speed: 1 }).body;
    expect(homeIn(place, inside, 11)[0]).toBeGreaterThan(inside.p[0]);
  });
});

describe('steering', () => {
  const body = aloft({ p: [0, 60, 22], h: 1 }).body;
  const line = flyTo(trainer, body, aimOf(place, body, 11, 0.5));
  const home = flyTo(trainer, body, homeIn(place, body, 11));
  const gates = Array.from({ length: 11 }, (_, i) => 100 + i);
  it('follows the line at first and approaches anew once lost', () => {
    expect(line).not.toEqual(home);
    expect(steer(place, trainer, { body, gates, since: 9999 }, 110 + LOST, 0.5)).toEqual(line);
    expect(steer(place, trainer, { body, gates, since: 9999 }, 111 + LOST, 0.5)).toEqual(home);
    expect(steer(place, trainer, { body, gates: [], since: 9999 }, LOST, 0)).toEqual(flyTo(trainer, body, aimOf(place, body, 0)));
  });
  it('starts on the line again after a throw', () => {
    expect(steer(place, trainer, { body, gates, since: LOST }, 99999, 0.5)).toEqual(line);
  });
});
