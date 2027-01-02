import { describe, expect, it } from 'vitest';
import { carryOf, ITEMS, liftOfPlane } from '../src/cargo';
import { crewOf, MISSION_IDS, missionOf, near, numberOf } from '../src/missions';
import { clearance, floorAt, overWater } from '../src/place';
import { planeOf, planesAt } from '../src/planes';
import { PLACES, type PlaceId } from '../src/rules';
import { goalAt } from '../src/story';
import { spotAt } from '../src/yard';

describe.each(MISSION_IDS)('mission %s', (id) => {
  const m = missionOf(id);
  const { place } = m;
  it('is at a known place, with aircraft that fly there and can do the work', () => {
    expect(Object.keys(PLACES)).toContain(place.id);
    expect(missionOf(id)).toBe(m);
    expect(m.planes.length).toBeGreaterThan(0);
    for (const p of m.planes) {
      expect(planesAt(place.id as PlaceId)).toContain(p);
      m.steps.forEach((s, k) => {
        // Whoever flies this step can do it.
        const crew = crewOf(m, k);
        const spec = planeOf(crew?.plane ?? p);
        for (const i of s.do === 'bring' ? s.items : s.do === 'take' ? [s.item] : []) {
          expect(carryOf(spec)).not.toBe('none');
          expect(liftOfPlane(spec)).toBeGreaterThanOrEqual(ITEMS[m.items[i]!.kind].weight);
        }
        if (s.do === 'fill') expect(spec.tank ?? m.items[(crew ? crew.pod : m.pod) ?? -1]?.kind === 'tank').toBe(true);
        // Filming needs to stand still, fetching as well.
        if (s.do === 'film' || s.do === 'follow' || s.do === 'take') expect(spec.rotor).toBeDefined();
      });
    }
  });
  it('has goals inside the place, on something, with room around the aircraft', () => {
    for (const s of m.steps) {
      if ('zone' in s) {
        const [x, y, z] = s.zone.p;
        expect(Math.abs(x)).toBeLessThan(place.half[0] - 30);
        expect(Math.abs(y)).toBeLessThan(place.half[1] - 30);
        expect(Math.abs(floorAt(place, x, y, z + 0.5) - z)).toBeLessThan(0.3);
        // What is set down or dropped has open sky above it.
        if (s.do === 'bring') expect(clearance(place, [x, y, z + 6])).toBeGreaterThan(0.7);
      }
      // Whoever takes over starts in free air, with an aircraft that flies there.
      if (s.by) {
        expect(clearance(place, s.by.p)).toBeGreaterThan(1);
        expect(planesAt(place.id as PlaceId)).toContain(s.by.plane);
      }
      if (s.do === 'fly') expect(place.course.length).toBeGreaterThan(5);
      if (s.do === 'film' || s.do === 'follow') expect(goalAt(place, s.goal, 0) ?? goalAt(place, s.goal, 900)).not.toBeNull();
      if (s.do === 'take') expect(m.items[s.item]).toBeDefined();
      if (s.do === 'bring') for (const i of s.items) expect(m.items[i]).toBeDefined();
      if (s.do === 'pour') for (const i of s.fires) expect(m.fires[i]).toBeDefined();
    }
  });
  it('starts away from its first goal', () => {
    const first = m.steps[0]!;
    const from = m.start?.p ?? place.start.p;
    if ('zone' in first) expect(Math.hypot(first.zone.p[0] - from[0], first.zone.p[1] - from[1])).toBeGreaterThan(first.zone.r + 10);
  });
});
it('the missions are counted from 1 in the order in which they open', () => {
  expect(numberOf(MISSION_IDS[0])).toBe(1);
  expect(MISSION_IDS.map(numberOf)).toEqual(MISSION_IDS.map((_, i) => i + 1));
});
it('the first ones teach one thing each: drop, set down, pick up, film', () => {
  const kinds = MISSION_IDS.slice(0, 4).map((id) => missionOf(id).steps.map((s) => s.do));
  expect(kinds).toEqual([['reach', 'reach', 'bring'], ['bring', 'bring'], ['take', 'bring'], ['film', 'film']]);
  for (const id of MISSION_IDS.slice(0, 4)) expect(missionOf(id).limit).toBeUndefined();
});
it('every mission is flown by the test pilot at its place', () => {
  const places = [...new Set(MISSION_IDS.map((id) => missionOf(id).place.id))].sort();
  expect(places).toEqual(Object.keys(import.meta.glob('./story-*.slow.test.ts')).map((f) => /story-(\w+)/.exec(f)![1]).sort());
});
describe('a free spot near a point', () => {
  const place = missionOf('parcel').place;
  it('is the point itself where it is level, dry and open', () => {
    const [x, y, z] = near(place, 20, 96, 7);
    expect(near(place, x, y, 7)).toEqual([x, y, z]);
  });
  it('is the nearest one else, never in the water', () => {
    // In the middle of the river.
    const [wx, wy] = [0, 1, 2, 3, 4, 5].map((k) => [-20 + k * 8, 0] as const).find(([x, y]) => overWater(place, x, y, 999))!;
    const p = near(place, wx, wy, 2);
    expect(overWater(place, p[0], p[1], 999)).toBe(false);
    const far = Math.hypot(p[0] - wx, p[1] - wy);
    expect(far).toBeGreaterThan(1);
    expect(far).toBeLessThanOrEqual(40);
    // Nothing nearer: all around it at less than this distance there is no such spot.
    for (let r = 0; r < far - 1.5; r += 1.5) for (let k = 0; k < 12; k++) expect(spotAt(place, wx + r * Math.cos(k), wy + r * Math.sin(k), 999, 2)).toBeNull();
  });
  it('is the point on its floor if there is none for forty metres', () => {
    expect(near(missionOf('buoy').place, 300, 300, 3)).toEqual([300, 300, floorAt(missionOf('buoy').place, 300, 300, 999)]);
  });
});
