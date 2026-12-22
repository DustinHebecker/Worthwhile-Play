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
      'night-rig/0': 6,
      'hoist/0': 5,
      'raise/0': 4,
      'wedge/0': 7,
      'late-wall/0': 5,
      'late-yard/0': 5,
      'late-lock/0': 6,
      'quarry-late/0': 5,
      'river-late/0': 5,
      'circle-late/0': 5,
      'spur/0': 7,
      'hydro/0': 3,
      'relay/0': 4,
      'far-garden/0': 8,
      'far-ring/0': 5,
      'far-heart/0': 8,
      'twin-lab/0': 3,
      'twin-tank/0': 8,
      'twin-doors/0': 7,
      'in-step/0': 9,
      'three-rings/0': 3,
      'splice/0': 7,
      'retune/0': 4,
      'last-run/0': 5
    });
    // The fewest distinct powers per room stage (P15 proves the declared needs; rooms from chapter 5 on need two or three, the splice all four; the tank one power twice).
    expect(r.metrics.minPowers).toMatchObject({ 'night-duct/0': 2, 'night-lab/0': 2, 'night-rig/0': 3, 'hoist/0': 2, 'raise/0': 2, 'wedge/0': 3, 'late-wall/0': 3, 'late-yard/0': 2, 'late-lock/0': 2, 'quarry-late/0': 2, 'river-late/0': 2, 'circle-late/0': 3, 'spur/0': 2, 'hydro/0': 2, 'relay/0': 3, 'far-garden/0': 2, 'far-ring/0': 2, 'far-heart/0': 3, 'twin-lab/0': 2, 'twin-tank/0': 1, 'twin-doors/0': 2, 'in-step/0': 2, 'three-rings/0': 2, 'splice/0': 4, 'retune/0': 2, 'last-run/0': 3 });
    // Ten story travels (station → Bronze Age → harbour → station → the calibration night → the founding → the harbour
    // decades later → the hill generations later → the station now, along her trail → the station far in the future → the station now, twice) on the shortest solution, one per
    // chapter turn: within the adventure's own limit (`maxEraTravels`, § 9.1).
    expect(r.metrics.eraTravels).toBe(10);
    expect(r.metrics.eraTravels).toBeLessThanOrEqual(ADVENTURE_B.maxEraTravels ?? 4);
    // Well within the checker's budget (chapters are one way and solved room scenes are off the map).
    // (≈ 15 400 states for chapters 1–7; ≈ 20 500 with chapter 8, mostly the slope's three-effect room and its seasons;
    // ≈ 31 800 with chapter 9, mostly the relay bay entered from several hub contexts; ≈ 54 100 with chapter 10, mostly
    // the heart and its four effects; ≈ 30 700 with chapters 11–13: chapter 1 now notes what Ilo would have told at its
    // turn, so two optional clues no longer multiply every later chapter.)
    expect(r.metrics.states).toBeLessThan(45_000);
    // Its own budget, and in the long job (no coverage): the whole adventure's exploration with P13, P15 and P16 grows with every chapter (≈ 13 s locally for chapters 1–7 since the checker speed-up, T1f, it was ≈ 55 s; ≈ 28 s for chapters 1–8 — the hill generations later is the second-earliest era, so P13 compares nearly all of its states against later facts cleared; ≈ 55 s for chapters 1–9; ≈ 23 s for chapters 1–10 since the second speed-up, T1g, ≈ 91 s before it; ≈ 20 s for the whole adventure).
    // The budget keeps a wide margin for the slower CI runner.
  }, 400_000);
});
