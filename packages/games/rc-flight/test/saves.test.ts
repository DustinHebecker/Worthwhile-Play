import { createSave, interpretSave } from '@wp/persistence';
import { describe, expect, it } from 'vitest';
import game from '../src/index';
import { newFlight, STATE_VERSION } from '../src/rules';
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
  it('go on exactly where they were', () => {
    const s = run(thrown(), 3, { roll: 0.4 });
    const read = interpretSave(JSON.parse(JSON.stringify(createSave(game, 1, s))), game);
    expect(read).toMatchObject({ status: 'ok', save: { state: s } });
    if (read.status === 'ok') expect(run(read.save.state, 2)).toEqual(run(s, 2));
  });
});
