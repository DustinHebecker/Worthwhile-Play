import { readFileSync } from 'node:fs';
import { createSave, interpretSave } from '@wp/persistence';
import { describe, expect, it } from 'vitest';
import game from '../src/index';
import { length, sub } from '../src/math';
import { isValidState, newFlight, STATE_VERSION, type FlightState } from '../src/rules';
import { run, thrown } from './fly';

// Through the host's own loading path.
describe('stored flights', () => {
  it('declare the version the rules write', () => {
    expect(game.metadata.stateVersion).toBe(STATE_VERSION);
    expect(newFlight({ seed: 1 }).v).toBe(STATE_VERSION);
  });
  it('of the first prototype go on as free flights', () => {
    const { clock: _c, gates: _g, ...s } = run(thrown(), 3);
    const old = { ...createSave(game, 1, { ...s, v: 1 } as never), stateVersion: 1 };
    expect(interpretSave(JSON.parse(JSON.stringify(old)), game)).toMatchObject({ status: 'ok', migrated: true, save: { state: { ...s, v: 2, clock: s.tick, gates: [] } } });
    expect(interpretSave({ ...JSON.parse(JSON.stringify(old)), state: { v: 1 } }, game).status).toBe('corrupt');
  });
  it('written by the published prototype (version 1) go on in the same place', () => {
    // Made by the code of #192 through `createSave`, not by hand. Never regenerate it.
    const file = JSON.parse(readFileSync(new URL('./save-v1.json', import.meta.url), 'utf8')) as { stateVersion: number; state: FlightState };
    expect(file.stateVersion).toBe(1);
    const read = interpretSave(file, game);
    expect(read).toMatchObject({ status: 'ok', migrated: true, save: { state: { phase: 'flying', mode: 'free', plane: 'trainer', assist: 'helped', body: file.state.body } } });
    if (read.status !== 'ok') return;
    // It was saved in a steep roll just above the slope, so it may touch down hard; either way the flight goes on.
    expect(length(sub(run(read.save.state, 0.5).body.p, file.state.body.p))).toBeLessThan(12);
    const later = run(read.save.state, 8);
    expect(later).toMatchObject({ phase: 'flying', gates: [] });
    expect(isValidState(later)).toBe(true);
  });
  it('go on exactly where they were', () => {
    const s = run(thrown(), 3, { roll: 0.4 });
    const read = interpretSave(JSON.parse(JSON.stringify(createSave(game, 1, s))), game);
    expect(read).toMatchObject({ status: 'ok', save: { state: s } });
    if (read.status === 'ok') expect(run(read.save.state, 2)).toEqual(run(s, 2));
  });
});
