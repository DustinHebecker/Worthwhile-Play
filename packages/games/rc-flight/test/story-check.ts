/** Every mission at a place can be fulfilled with every aircraft it offers, by the sticks and buttons of a player. */
import { describe, expect, it, vi } from 'vitest';
import { MISSION_IDS, missionOf } from '../src/missions';
import { HZ } from '../src/physics';
import type * as Rules from '../src/rules';
import { isValidState, type PlaceId } from '../src/rules';
import { fulfilled, limitOf, wanted } from '../src/story';
import { fulfil } from './story-pilot';

/** What the flight told on its way: loads said to lie beside a ring although nobody dropped them, and loads carried by somebody they do not belong to. */
const told = vi.hoisted(() => ({ dropped: new Set<number>(), never: 0, others: 0 }));
vi.mock('../src/rules', async (load) => {
  const rules = await load<typeof Rules>();
  return {
    ...rules,
    step: (...a: Parameters<typeof rules.step>) => {
      const s = rules.step(...a);
      if (!s.story) return s;
      s.items.forEach((i, k) => i.at !== 'rest' && i.at !== 'hung' && told.dropped.add(k));
      if (s.story.astray > 0 && !told.dropped.has(wanted(s.story, s.items))) told.never++;
      // From here to the step that needs it nobody else takes over.
      const { steps } = missionOf(s.story.id);
      const needed = steps.findIndex((x, k) => k >= s.story!.step && ((x.do === 'bring' && x.items.includes(s.hoist.held)) || (x.do === 'take' && x.item === s.hoist.held)));
      if (s.hoist.held >= 0 && steps.slice(s.story.step + 1, needed + 1).some((x) => x.by && !x.by.handed)) told.others++;
      return s;
    }
  };
});

export function checkMissions(place: PlaceId): void {
  const here = MISSION_IDS.filter((id) => missionOf(id).place.id === place);
  describe(`missions at ${place}`, () => {
    it('are there', () => expect(here.length).toBeGreaterThan(0));
    for (const id of here)
      for (const plane of missionOf(id).planes)
        it(`${id} with ${plane}`, () => {
          told.dropped.clear();
          told.never = told.others = 0;
          const s = fulfil(id, plane);
          expect(fulfilled(s.story!), `${s.phase} at step ${s.story!.step}`).toBe(true);
          expect(isValidState(s)).toBe(true);
          expect(s.mishaps).toBeLessThan(3);
          expect(told).toMatchObject({ never: 0, others: 0 });
          // Somebody who knows the way needs half a minute to four; with a limit half of it is enough.
          const limit = limitOf(s.story!);
          expect(s.clock / HZ).toBeGreaterThan(30);
          expect(s.clock / HZ).toBeLessThan(240);
          if (limit !== null) expect(s.clock / limit).toBeLessThan(0.65);
        }, 30_000);
  });
}
