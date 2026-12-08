import { beforeAll, describe, expect, it } from 'vitest';
import type { Catalogue } from '@wp/adventure-engine';
import { checkAdventure } from '@wp/adventure-engine/check';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { CONTENT_LOADERS } from '../src/content';
import { ADVENTURE_B } from '../src/structure';
import { WALKTHROUGH } from './walkthrough';

/**
 * The whole-adventure checker run. It lives in a slow suite (the CI long job, without coverage) because its cost grows
 * with every chapter; the fast suite keeps the per-room and per-chapter tests (content.test.ts).
 */
const texts: Record<string, Catalogue> = {};
beforeAll(async () => {
  for (const l of SUPPORTED_LOCALES) texts[l] = await CONTENT_LOADERS[l]();
});

describe('Adventure B: the content checker over the whole adventure (slow)', () => {
  it('passes the content checker in all 16 locales: completable, no dead ends, full coverage, complete texts, short rooms', () => {
    const r = checkAdventure(ADVENTURE_B, { texts });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    // The golden walkthrough also asks Ilo and the elder every question once; the shortest solution skips those.
    expect(r.metrics.shortestSolution).toBeLessThan(WALKTHROUGH.length);
    // Every time room stays well under the 60-beat cap on its shortest solution.
    expect(r.metrics.rooms).toEqual({
      'duct/0': 8,
      'lab/0': 5,
      'quarry/0': 4,
      'river/0': 4,
      'circle/0': 4,
      'yard/0': 4,
      'lock/0': 8,
      'wall/0': 3,
      'stores/0': 6,
      'lift/0': 3,
      'shear/0': 6,
      'night-duct/0': 7,
      'night-lab/0': 5,
      'night-rig/0': 6
    });
    // The fewest distinct powers per room stage (P15 proves the declared needs; chapter-5 rooms need two or three).
    expect(r.metrics.minPowers).toMatchObject({ 'night-duct/0': 2, 'night-lab/0': 2, 'night-rig/0': 3 });
    // Four story travels (station → Bronze Age → harbour → station → the calibration night) on the shortest solution:
    // the checker's limit (§ 9.1, more than 4 is an error) is reached — chapter 6 needs it raised (engine wish).
    expect(r.metrics.eraTravels).toBe(4);
    // Well within the checker's budget (chapters are one way and solved room scenes are off the map).
    expect(r.metrics.states).toBeLessThan(20_000);
    // Its own budget, and in the long job (no coverage): the whole adventure's exploration with P13, P15 and P16 grows with every chapter (≈ 35 s locally for chapters 1–5).
  }, 180_000);
});
