import { readFileSync } from 'node:fs';
import { createSave, interpretSave } from '@wp/persistence';
import { describe, expect, it } from 'vitest';
import game from '../src/index';
import { length, sub } from '../src/math';
import { aimOf, flyTo, steer } from '../src/pilot';
import { nearest } from '../src/place';
import { planeOf } from '../src/planes';
import { hasFinished, isValidState, newFlight, placeOf, STATE_VERSION, step, type FlightState } from '../src/rules';
import { run, thrown } from './fly';

// Through the host's own loading path.
describe('stored flights', () => {
  it('declare the version the rules write', () => {
    expect(game.metadata.stateVersion).toBe(STATE_VERSION);
    expect(newFlight({ seed: 1 }).v).toBe(STATE_VERSION);
  });
  /** Version 4 brought what hovers and the tank, version 5 the landing gear. */
  const device = { on: false, tilt: 0, load: 0 };
  const legs = { gear: true, wheels: 1 };
  const without = (s: FlightState): Record<string, unknown> => {
    const { on: _on, tilt: _t, load: _l, gear: _g, self: _s, wheels: _w, time: _a, weather: _b, items: _c, hoist: _d, heat: _e, ...rest } = s;
    return rest;
  };
  /** A flight as version 2 wrote it: one aircraft, no figures. */
  const asV2 = (s: FlightState): Record<string, unknown> => {
    const { stumbles: _s, skill: _k, rivals: _r, figures: _f, trace: _t, ...rest } = without(s) as unknown as FlightState;
    return { ...rest, v: 2 };
  };
  const stored = (state: unknown, stateVersion: number): unknown => JSON.parse(JSON.stringify({ ...createSave(game, 1, state as FlightState), stateVersion }));
  const calm = { time: 'day', weather: 'clear', items: [], heat: [] };
  const added = { v: 6, ...calm, ...device, ...legs, self: true, stumbles: 0, skill: 'medium', rivals: [], figures: [] };
  it('of version 1 (free flight only) go on as free flights', () => {
    const s = run(thrown(), 3);
    const { clock: _c, gates: _g, ...rest } = asV2(s);
    expect(interpretSave(stored({ ...rest, v: 1 }, 1), game)).toMatchObject({ status: 'ok', migrated: true, save: { state: { body: s.body, tick: s.tick, clock: s.tick, gates: [], ...added } } });
    expect(interpretSave(stored({ v: 1 }, 1), game).status).toBe('corrupt');
  });
  it('of version 2 go on with their gates', () => {
    const s: FlightState = { ...run(thrown(), 3), mode: 'timed', gates: [70, 100] };
    expect(interpretSave(stored(asV2(s), 2), game)).toMatchObject({ status: 'ok', migrated: true, save: { state: { body: s.body, mode: 'timed', gates: [70, 100], ...added } } });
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
  it('written by the published timed flight (version 2) can be flown to the end', () => {
    // Made by the code of #193 through `createSave`. Never regenerate it.
    const file = JSON.parse(readFileSync(new URL('./save-v2.json', import.meta.url), 'utf8')) as { stateVersion: number; state: FlightState };
    expect(file.stateVersion).toBe(2);
    const read = interpretSave(file, game);
    expect(read).toMatchObject({ status: 'ok', migrated: true, save: { state: { phase: 'flying', mode: 'timed', plane: 'glider', gates: file.state.gates, clock: file.state.clock, body: file.state.body } } });
    if (read.status !== 'ok') return;
    let s = read.save.state;
    for (let i = 0; i < 90 * 60 && s.phase !== 'finished'; i++) s = step(s, flyTo(planeOf(s.plane), s.body, aimOf(placeOf(s.place), s.body, s.gates.length)));
    expect(hasFinished(s)).toBe(true);
  });
  it('of a race go on where a house stands now', () => {
    // Made by the published code of #196 (version 3) through `createSave`, at a spot that was a meadow then. Never regenerate it.
    const file = JSON.parse(readFileSync(new URL('./save-v3.json', import.meta.url), 'utf8')) as { stateVersion: number; state: FlightState };
    expect(file.stateVersion).toBe(3);
    const read = interpretSave(file, game);
    expect(read).toMatchObject({ status: 'ok', migrated: true, save: { state: { ...file.state, v: 6, ...calm, ...device, ...legs, rivals: file.state.rivals.map((r) => ({ ...r, ...device, ...legs, self: true })) } } });
    if (read.status !== 'ok') return;
    let s = read.save.state;
    expect(nearest(placeOf('bridges'), s.body.p)!.d).toBeLessThan(0);
    for (let i = 0; i < 180 * 60 && s.phase !== 'finished'; i++) {
      s = step(s, steer(placeOf(s.place), planeOf(s.plane), s, s.clock));
      if (i % 120 === 0) expect(isValidState(s)).toBe(true);
    }
    expect(hasFinished(s)).toBe(true);
  });
  it('of a race with the carrier jet (version 4) go on with the hover jet, wheels up in the air', () => {
    // Made by the published code of #213 through `createSave`; that aircraft is no longer offered. Never regenerate it.
    const file = JSON.parse(readFileSync(new URL('./save-v4.json', import.meta.url), 'utf8')) as { stateVersion: number; state: FlightState };
    expect([file.stateVersion, file.state.plane, file.state.phase]).toEqual([4, 'deckjet', 'flying']);
    const read = interpretSave(file, game);
    const up = { gear: false, wheels: 0 };
    expect(read).toMatchObject({ status: 'ok', migrated: true, save: { state: { ...file.state, v: 6, ...calm, plane: 'liftjet', ...up, self: false, rivals: file.state.rivals.map((r) => ({ ...r, ...up, self: true })) } } });
    if (read.status !== 'ok') return;
    let s: FlightState = { ...read.save.state, assist: 'steady' };
    for (let i = 0; i < 200 * 60 && s.phase !== 'finished'; i++) {
      s = step(s, steer(placeOf(s.place), planeOf(s.plane), s, s.clock));
      if (i % 120 === 0) expect(isValidState(s)).toBe(true);
    }
    expect(hasFinished(s)).toBe(true);
    expect(s.rivals.every((r) => r.gates.length === s.gates.length)).toBe(true);
  });
  it('of version 4 on the ground or in the hand have their wheels down', () => {
    const s = newFlight({ seed: 4, plane: 'jumbo', mode: 'race' });
    const { gear: _g, self: _s, wheels: _w, time: _a, weather: _b, items: _c, hoist: _d, heat: _e, ...rest } = s;
    const old = { ...rest, v: 4, rivals: s.rivals.map(({ gear: _a, self: _b, wheels: _c, ...r }) => r) };
    expect(interpretSave(stored(old, 4), game)).toMatchObject({ status: 'ok', save: { state: { ...legs, self: true, plane: 'jumbo', rivals: s.rivals.map(() => ({ ...legs, self: true })) } } });
    expect(interpretSave(stored({ ...old, plane: 'zeppelin' }, 4), game).status).toBe('corrupt');
  });
  it('written before there were loads and weather (version 5) go on by day without any', () => {
    // Made by the code of #250 through `createSave`. Never regenerate it.
    const file = JSON.parse(readFileSync(new URL('./save-v5.json', import.meta.url), 'utf8')) as Record<'race' | 'free', { stateVersion: number; state: FlightState }>;
    for (const old of [file.race, file.free]) {
      expect(old.stateVersion).toBe(5);
      const read = interpretSave(old, game);
      expect(read).toMatchObject({ status: 'ok', migrated: true, save: { state: { ...old.state, v: 6, ...calm } } });
      if (read.status !== 'ok') return;
      let s = read.save.state;
      for (let i = 0; i < 200 * 60 && s.phase !== 'finished' && i < (s.mode === 'race' ? Infinity : 600); i++) s = step(s, s.mode === 'race' ? steer(placeOf(s.place), planeOf(s.plane), s, s.clock) : undefined);
      expect(isValidState(s)).toBe(true);
      expect(s.mishaps - old.state.mishaps).toBeLessThan(2);
      if (s.mode === 'race') expect(hasFinished(s)).toBe(true);
    }
  });
  it('go on exactly where they were', () => {
    const s = run(thrown(), 3, { roll: 0.4 });
    const read = interpretSave(JSON.parse(JSON.stringify(createSave(game, 1, s))), game);
    expect(read).toMatchObject({ status: 'ok', save: { state: s } });
    if (read.status === 'ok') expect(run(read.save.state, 2)).toEqual(run(s, 2));
  });
});
