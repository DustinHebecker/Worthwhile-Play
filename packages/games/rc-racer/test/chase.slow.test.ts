import { describe, expect, it } from 'vitest';
import { curvatureAt, SKILLS } from '../src/ai';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, newRace, playerPlace, progress, RACE_TRACK_IDS, startCountdown, step, trackById, type RaceState } from '../src/rules';
import { nearestSample, windowOf } from '../src/track';
import { reference } from './drive';

const BEHIND = [3, 6] as const;
const SEEDS = [31, 62, 93];
/** A race counts for so long: five laps of a wide place take up to five minutes, and there the place after four counts. */
const TICKS = 60 * 240;

/** From tick `from` of the race on: a driver as quick as the computer cars that uses its boosters soon and sensibly. Does it gain a place? */
function gainsFrom(start: RaceState, from: number): boolean {
  const t = trackById(start.track);
  let r = start;
  for (let k = from; k < TICKS && r.phase === 'running'; k++) {
    const c = r.cars[0]!;
    let boost = false;
    if (k > from && c.boost.held && !c.boost.z) {
      const i = nearestSample(t, c.x, c.y, windowOf(t, c.nextGate));
      let bend = 0;
      for (let j = 1; j <= 40; j++) bend = Math.max(bend, curvatureAt(t, (i + j) % t.centre.length));
      const mine = progress(r, 0);
      if (c.boost.held === 'turbo' || c.boost.held === 'spring') boost = bend < 0.1;
      else if (c.boost.held === 'rocket') boost = [1, 2, 3].map((n) => progress(r, n)).some((p) => p > mine && p < mine + 8);
      else boost = true;
    }
    r = step(r, { ...reference(r, SKILLS.medium), boost });
  }
  return playerPlace(r) < 4;
}

/**
 * Owner, 2026-12-25: "Wenn man einmal einen Rückstand hat ist aufholen sehr schwer". A driver exactly as quick as the computer cars waits
 * after the first lap until it is each of `BEHIND` seconds behind the last of them. Does it gain a place in 5 laps, or in `TICKS`? The first
 * lap and the waiting are the same race for both, so they are driven only once.
 */
function gains(track: string, seed: number): boolean[] {
  let r: RaceState = startCountdown(newRace({ seed, track, laps: 5, pickups: 'random', difficulty: 'medium' }));
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  const last: number[] = [];
  const found: boolean[] = [];
  let waits = false;
  for (let k = 0; k < TICKS && r.phase === 'running' && found.length < BEHIND.length; k++) {
    const c = r.cars[0]!;
    last.push(Math.min(...[1, 2, 3].map((i) => progress(r, i))));
    waits ||= c.lap >= 2 && !c.way;
    while (waits && found.length < BEHIND.length && (last[k - BEHIND[found.length]! * 60] ?? -9) >= progress(r, 0)) found.push(gainsFrom(r, k));
    r = step(r, waits ? { ...NO_INPUT, brake: Math.hypot(c.vx, c.vy) > 0.3 ? 1 : 0 } : { ...reference(r, SKILLS.medium), boost: false });
  }
  return found;
}

describe('catching up', () => {
  const driven = new Map<string, boolean[][]>();
  const races = (track: string) => {
    const known = driven.get(track) ?? SEEDS.map((seed) => gains(track, seed));
    driven.set(track, known);
    return known;
  };

  // A test for each track, as a busy machine needs minutes for all of them together.
  it.each(RACE_TRACK_IDS)('%s: a driver that waits falls that far behind in every race', (track) => {
    for (const found of races(track)) expect(found).toHaveLength(BEHIND.length);
  }, 300_000);

  it('somebody 3 s behind still gains a place in most races, 6 s behind in many', () => {
    const all = RACE_TRACK_IDS.flatMap(races);
    const share = (n: number) => all.filter((found) => found[n]).length / all.length;
    // Measured 0.75 and 0.5; the numbers before R24 are in the design notes.
    expect(share(0)).toBeGreaterThan(0.5);
    expect(share(1)).toBeGreaterThan(0.25);
  }, 600_000);
});
