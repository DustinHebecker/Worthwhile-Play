/** Every mission at a place can be fulfilled with every aircraft it offers, by the sticks and buttons of a player. */
import { describe, expect, it } from 'vitest';
import { MISSION_IDS, missionOf } from '../src/missions';
import { HZ } from '../src/physics';
import { isValidState, type PlaceId } from '../src/rules';
import { fulfilled, limitOf } from '../src/story';
import { fulfil } from './story-pilot';

export function checkMissions(place: PlaceId): void {
  const here = MISSION_IDS.filter((id) => missionOf(id).place.id === place);
  describe(`missions at ${place}`, () => {
    it('are there', () => expect(here.length).toBeGreaterThan(0));
    for (const id of here)
      for (const plane of missionOf(id).planes)
        it(`${id} with ${plane}`, () => {
          const s = fulfil(id, plane);
          expect(fulfilled(s.story!), `${s.phase} at step ${s.story!.step}`).toBe(true);
          expect(isValidState(s)).toBe(true);
          expect(s.mishaps).toBeLessThan(3);
          // Somebody who knows the way needs half a minute to four; with a limit half of it is enough.
          const limit = limitOf(s.story!);
          expect(s.clock / HZ).toBeGreaterThan(30);
          expect(s.clock / HZ).toBeLessThan(240);
          if (limit !== null) expect(s.clock / limit).toBeLessThan(0.65);
        }, 30_000);
  });
}
