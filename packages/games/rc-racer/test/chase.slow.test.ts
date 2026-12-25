import { describe, expect, it } from 'vitest';
import { curvatureAt, SKILLS } from '../src/ai';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, newRace, playerPlace, progress, RACE_TRACK_IDS, startCountdown, step, trackById, type RaceState } from '../src/rules';
import { nearestSample, windowOf } from '../src/track';
import { reference } from './drive';

/**
 * Owner, 2026-12-25: "Wenn man einmal einen Rückstand hat ist aufholen sehr schwer". A driver exactly as quick as the computer cars is
 * `behind` seconds behind the last of them after the first lap and uses its boosters soon and sensibly. Does it gain a place in 5 laps?
 */
function gains(track: string, seed: number, behind: number, pickups: 'random' | 'off' = 'random'): boolean {
  const t = trackById(track);
  let r: RaceState = startCountdown(newRace({ seed, track, laps: 5, pickups, difficulty: 'medium' }));
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  const last: number[] = [];
  let waits = 0;
  let from = 0;
  for (let k = 0; k < 60 * 240 && r.phase === 'running'; k++) {
    const c = r.cars[0]!;
    const mine = progress(r, 0);
    const others = [1, 2, 3].map((i) => progress(r, i));
    last.push(Math.min(...others));
    if (!waits && c.lap >= 2 && !c.way) waits = 1;
    if (waits === 1 && (last[k - behind * 60] ?? -9) >= mine) [waits, from] = [2, k];
    if (waits === 1) {
      r = step(r, { ...NO_INPUT, brake: Math.hypot(c.vx, c.vy) > 0.3 ? 1 : 0 });
      continue;
    }
    let boost = false;
    if (waits === 2 && k > from && c.boost.held && !c.boost.z) {
      const i = nearestSample(t, c.x, c.y, windowOf(t, c.nextGate));
      let bend = 0;
      for (let j = 1; j <= 40; j++) bend = Math.max(bend, curvatureAt(t, (i + j) % t.centre.length));
      if (c.boost.held === 'turbo' || c.boost.held === 'spring') boost = bend < 0.1;
      else if (c.boost.held === 'rocket') boost = others.some((p) => p > mine && p < mine + 8);
      else boost = true;
    }
    r = step(r, { ...reference(r, SKILLS.medium), boost });
  }
  return playerPlace(r) < 4;
}

describe('catching up', () => {
  it('somebody 3 s behind still gains a place in most races, 6 s behind in many', () => {
    const share = (behind: number) => {
      const all = RACE_TRACK_IDS.flatMap((track) => [31, 62, 93].map((seed) => gains(track, seed, behind)));
      return all.filter(Boolean).length / all.length;
    };
    const [near, far] = [share(3), share(6)];
    // Measured 0.75 and 0.5; the numbers before R24 are in the design notes.
    expect(near).toBeGreaterThan(0.5);
    expect(far).toBeGreaterThan(0.25);
  }, 600_000);
});
