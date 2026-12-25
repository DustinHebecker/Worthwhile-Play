import { createSave, interpretSave } from '@wp/persistence';
import { describe, expect, it } from 'vitest';
import { STANDARD_MODS } from '../src/garage';
import game from '../src/index';
import { NO_INPUT, type DriveInput } from '../src/physics';
import { COUNTDOWN_TICKS, newRace, startCountdown, STATE_VERSION, step, type RaceState } from '../src/rules';

const FULL: DriveInput = { ...NO_INPUT, throttle: 1 };

/** A race under way without boosters, as every version can describe it. */
function running(mode: 'time' | 'race'): RaceState {
  let s = startCountdown(newRace({ seed: 1, mode, pickups: 'off' }));
  for (let i = 0; i < COUNTDOWN_TICKS + 120; i++) s = step(s, FULL);
  return s;
}

/** The same race as version 3 (R3–R6) wrote it: no parts. */
function asV3(s: RaceState): Omit<RaceState, 'mods' | 'v'> & { v: 3 } {
  const { mods: _m, ...rest } = s;
  return { ...rest, v: 3 };
}

/** The same race as version 2 (R2) wrote it: no booster fields. */
function asV2(s: RaceState): unknown {
  const { pickups: _p, pads: _a, oil: _o, rockets: _r, rng: _g, cars, ...rest } = asV3(s);
  return { ...rest, v: 2, cars: cars.map(({ boost: _b, ...car }) => car) };
}

/** The same time trial as version 1 (R1) wrote it: one `player`, laps on the race. */
function asV1(s: RaceState): unknown {
  const { cars, mode: _m, difficulty: _d, ...rest } = asV2(s) as { cars: Record<string, unknown>[]; mode: unknown; difficulty: unknown };
  const { lapEnds, lane: _l, ...player } = cars[0] as Record<string, unknown>;
  // R1 knew only its own kids' room: on its start straight.
  return { ...rest, v: 1, track: 'kids-room-1', player: { ...player, x: 4, y: 1.05 }, lapEnds };
}

const stored = (state: unknown, stateVersion: number): unknown => JSON.parse(JSON.stringify({ ...createSave(game, 1, state as RaceState), stateVersion }));

// Through the host's own loading path: it migrates only if `metadata.stateVersion` says the save is older.
describe('stored races', () => {
  it('declare the version the rules write', () => {
    expect(game.metadata.stateVersion).toBe(STATE_VERSION);
    expect(newRace({ seed: 1 }).v).toBe(STATE_VERSION);
  });

  it('of this version load unchanged', () => {
    const s = running('race');
    expect(interpretSave(stored(s, STATE_VERSION), game)).toMatchObject({ status: 'ok', migrated: false, save: { state: s } });
  });

  it('of version 3 keep the boosters held, on the pads and on the track', () => {
    const race = newRace({ seed: 1, opponents: 1, pickups: 'random' });
    const cars = race.cars.map((c) => ({ ...c, boost: { ...c.boost, held: 'oil' as const } }));
    const old = asV3({ ...race, cars, pads: race.pads.map(() => 40), oil: [{ x: 4, y: 1, t: 90 }], rng: 123 });
    const r = interpretSave(stored(old, 3), game);
    expect(r.status === 'ok' && r.save.state).toEqual({ ...old, v: STATE_VERSION, mods: STANDARD_MODS });
  });

  it.each([
    ['version 4 race', () => ({ ...running('race'), v: 4 }), 4],
    ['version 3 race', () => asV3(running('race')), 3],
    ['version 2 race', () => asV2(running('race')), 2],
    ['version 2 time trial', () => asV2(running('time')), 2],
    ['version 1 time trial', () => asV1(running('time')), 1]
  ] as const)('of an older version load and continue: %s', (_, write, version) => {
    const old = write();
    const r = interpretSave(stored(old, version), game);
    expect(r).toMatchObject({ status: 'ok', migrated: true, save: { stateVersion: STATE_VERSION, state: { mods: STANDARD_MODS } } });
    if (r.status !== 'ok') return;
    expect(r.save.state.tick).toBe((old as { tick: number }).tick);
    expect(step(r.save.state, FULL).tick).toBe(r.save.state.tick + 1);
  });
});
