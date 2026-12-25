import { describe, expect, it } from 'vitest';
import { readPad } from '../src/gamepad';
import { endFlight, newFlight, placeOf, type FlightState } from '../src/rules';
import { assistOf, assistsFor, bestOf, bestShow, DEFAULT_SETUP, optionsOf, readBest, readSetup, setupOf, withHelp, withShow, withTime } from '../src/setup';

describe('remembered choices', () => {
  it('are read back, and junk is replaced one by one', () => {
    const s = { place: 'bridges', mode: 'timed', plane: 'glider', assist: 'manual', stunt: 'manual', skill: 'hard', rivals: 1 };
    expect(readSetup(s)).toEqual(s);
    expect(readSetup({ ...s, plane: 'jet', mode: 3, rivals: 9 })).toEqual({ ...s, plane: 'trainer', mode: 'free', rivals: 3 });
    for (const junk of [null, 'x', [], undefined]) expect(readSetup(junk)).toEqual(DEFAULT_SETUP);
    expect(setupOf(newFlight({ seed: 1, mode: 'timed', plane: 'aerobat', assist: 'helped' }))).toEqual({ place: 'bridges', mode: 'timed', plane: 'aerobat', assist: 'helped', stunt: 'helped', skill: 'medium', rivals: 3 });
    expect(setupOf(newFlight({ seed: 1, mode: 'race', rivals: 2, skill: 'easy' }))).toMatchObject({ mode: 'race', skill: 'easy', rivals: 2 });
  });
});

describe('help', () => {
  const free = { ...DEFAULT_SETUP, assist: 'steady' as const, stunt: 'helped' as const };
  const stunt = { ...free, mode: 'stunt' as const };
  it('is remembered on its own for stunt flying, where it never forbids figures', () => {
    expect(assistsFor('stunt')).toEqual(['helped', 'manual']);
    expect(assistsFor('race')).toEqual(['steady', 'helped', 'manual']);
    expect([assistOf(free), assistOf(stunt)]).toEqual(['steady', 'helped']);
    expect(withHelp(free, 'manual')).toEqual({ ...free, assist: 'manual' });
    expect(withHelp(stunt, 'manual')).toEqual({ ...stunt, stunt: 'manual' });
    expect(withHelp(stunt, 'steady')).toEqual(stunt);
    expect(optionsOf(stunt)).toEqual({ place: 'bridges', mode: 'stunt', plane: 'trainer', assist: 'helped', skill: 'medium', rivals: 3 });
    // A stunt flight tells nothing about the help of the other modes.
    expect(setupOf(newFlight({ seed: 1, mode: 'stunt', assist: 'manual' }), free)).toMatchObject({ assist: 'steady', stunt: 'manual' });
  });
});

describe('best times', () => {
  const flown = (time: number): FlightState => ({ ...newFlight({ seed: 1, mode: 'timed' }), phase: 'finished', clock: time, gates: placeOf('bridges').course.map((_, i, all) => time - all.length + 1 + i) });
  it('keep the quickest whole flight per place and aircraft', () => {
    const one = withTime({}, flown(3000));
    expect(one).toEqual({ 'bridges@2/trainer': 3000 });
    expect(withTime(one, flown(3000))).toBe(one);
    expect(withTime(one, flown(3100))).toBe(one);
    expect(withTime(one, flown(2900))).toEqual({ 'bridges@2/trainer': 2900 });
    expect(bestOf(one, { place: 'bridges', plane: 'trainer' })).toBe(3000);
    expect(bestOf(one, { place: 'bridges', plane: 'glider' })).toBeNull();
  });
  it('leave out flights that ended early and free flights', () => {
    const s = flown(3000);
    expect(withTime({}, { ...s, gates: s.gates.slice(1) })).toEqual({});
    expect(withTime({}, endFlight(newFlight({ seed: 1 })))).toEqual({});
  });
  it('keep the best stunt flight per place', () => {
    const s: FlightState = { ...newFlight({ seed: 1, mode: 'stunt' }), figures: [{ kind: 'loop', points: [['figure', 10]], at: 5 }] };
    const one = withShow({}, s);
    expect(one).toEqual({ 'bridges/stunt': 10 });
    expect(bestShow(one, 'bridges')).toBe(10);
    expect(withShow(one, s)).toBe(one);
    expect(withShow({}, { ...s, figures: [] })).toEqual({});
    expect(withShow({}, { ...s, mode: 'free' })).toEqual({});
    expect(readBest(one)).toEqual(one);
    expect(readBest({ 'bridges/stunt': 0 })).toEqual({});
  });
  it('read only what they can be', () => {
    expect(readBest({ 'bridges@2/trainer': 12, 'bridges@2/glider': -1, 'bridges@2/aerobat': '5', 'moon/jet': 4 })).toEqual({ 'bridges@2/trainer': 12 });
    expect(readBest([1])).toEqual({});
    // Flown before the first gate moved.
    expect(readBest({ 'bridges/trainer': 3000 })).toEqual({});
  });
});

describe('gamepad', () => {
  const pad = (axes: number[], pressed: number[] = [], connected = true) => ({ axes, connected, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) })) });
  it('flies with the right stick, throttle and rudder on the left', () => {
    expect(readPad([null, pad([-1, -1, 1, -1])], false)).toEqual({ roll: 1, pitch: 1, yaw: -1, lever: 1, view: false });
    expect(readPad([pad([0, 0, 0, -1], [3])], true)).toEqual({ roll: 0, pitch: -1, yaw: 0, lever: 0, view: true });
  });
  it('ignores a trembling middle, missing sticks and pads that left', () => {
    expect(readPad([pad([0.05, -0.05, 0.08, NaN])], false)).toEqual({ roll: 0, pitch: 0, yaw: 0, lever: 0, view: false });
    expect(readPad([pad([1, 1]), pad([1, 1, 1, 1], [], false)], false)).toBeNull();
    expect(readPad([], false)).toBeNull();
  });
});
