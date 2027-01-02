import { describe, expect, it } from 'vitest';
import { PREFERENCE_MAX_LENGTH } from '@wp/game-core';
import { readPad } from '../src/gamepad';
import { PLANE_IDS, planesAt, RETIRED } from '../src/planes';
import { endFlight, newFlight, PLACE_IDS, placeOf, type FlightState } from '../src/rules';
import { assistOf, assistsFor, bestOf, bestShow, DEFAULT_SETUP, flownBy, optionsOf, readBest, readSetup, setupOf, withHelp, withShow, withTime } from '../src/setup';

describe('remembered choices', () => {
  it('are read back, and junk is replaced one by one', () => {
    const s = { place: 'bridges', mode: 'timed', plane: 'glider', assists: { glider: 'manual' }, stunt: 'manual', skill: 'hard', rivals: 1, time: 'dusk', weather: 'rain', mission: 'pizza', flyer: 'camdrone' };
    expect(readSetup(s)).toEqual(s);
    expect(readSetup({ ...s, plane: 'jet', mode: 3, rivals: 9 })).toEqual({ ...s, plane: 'trainer', mode: 'free', rivals: 3 });
    for (const junk of [null, 'x', [], undefined]) expect(readSetup(junk)).toEqual(DEFAULT_SETUP);
    expect(setupOf(newFlight({ seed: 1, mode: 'timed', plane: 'aerobat', assist: 'manual' }))).toEqual({ place: 'bridges', mode: 'timed', plane: 'aerobat', assists: { aerobat: 'manual' }, stunt: 'helped', skill: 'medium', rivals: 3, time: 'day', weather: 'clear', mission: 'parcel', flyer: 'trainer' });
    expect(setupOf(newFlight({ seed: 1, time: 'night', weather: 'fog' }))).toMatchObject({ time: 'night', weather: 'fog' });
    // Other modes know nothing of it and leave the choice alone.
    expect(setupOf(newFlight({ seed: 1, mode: 'race' }), { ...DEFAULT_SETUP, weather: 'rain' })).toMatchObject({ weather: 'rain' });
    expect(readSetup({ time: 'noon', weather: 7 })).toMatchObject({ time: 'day', weather: 'clear' });
    expect(setupOf(newFlight({ seed: 1, mode: 'race', rivals: 2, skill: 'easy' }))).toMatchObject({ mode: 'race', skill: 'easy', rivals: 2 });
  });
});

describe('help', () => {
  const free = { ...DEFAULT_SETUP, stunt: 'helped' as const };
  const stunt = { ...free, mode: 'stunt' as const };
  it('is remembered on its own for stunt flying, where it never forbids figures', () => {
    expect(assistsFor('stunt')).toEqual(['helped', 'manual']);
    expect(assistsFor('race')).toEqual(['steady', 'helped', 'manual']);
    expect([assistOf(free), assistOf(stunt)]).toEqual(['steady', 'helped']);
    expect(withHelp(free, 'manual')).toEqual({ ...free, assists: { trainer: 'manual' } });
    expect(withHelp(stunt, 'manual')).toEqual({ ...stunt, stunt: 'manual' });
    expect(withHelp(stunt, 'steady')).toEqual(stunt);
    expect(optionsOf(stunt)).toEqual({ place: 'bridges', mode: 'stunt', plane: 'trainer', assist: 'helped', skill: 'medium', rivals: 3, time: 'day', weather: 'clear', mission: 'parcel' });
    // A stunt flight tells nothing about the help of the other modes.
    expect(setupOf(newFlight({ seed: 1, mode: 'stunt', assist: 'manual' }), free)).toMatchObject({ assists: {}, stunt: 'manual' });
  });
  it('comes with the aircraft until the player chooses, for each on its own', () => {
    expect(PLANE_IDS.map((plane) => [plane, assistOf({ ...free, plane })])).toEqual([['trainer', 'steady'], ['aerobat', 'helped'], ['glider', 'steady'], ['biplane', 'helped'], ['wing', 'helped'], ['seaplane', 'steady'], ['stealth', 'helped'], ['twinjet', 'steady'], ['jumbo', 'steady'], ['hauler', 'steady'], ['freighter', 'steady'], ['scooper', 'steady'], ['flyingboat', 'steady'], ['liftjet', 'helped'], ['tiltrotor', 'steady'], ['tailsitter', 'helped'], ['gyro', 'steady'], ['heli', 'steady'], ['coax', 'steady'], ['tandem', 'steady'], ['synchro', 'steady'], ['seacopter', 'steady'], ['firecopter', 'steady'], ['crane', 'steady'], ['camdrone', 'steady'], ['racedrone', 'helped']]);
    const chosen = withHelp({ ...free, plane: 'wing' }, 'steady');
    expect(assistOf(chosen)).toBe('steady');
    expect(assistOf({ ...chosen, plane: 'aerobat' })).toBe('helped');
    // Back to the aircraft's own help: nothing to remember.
    expect(withHelp(chosen, 'helped').assists).toEqual({});
  });
  it('goes with the aircraft that flies: passenger aircraft are not offered in the canyon', () => {
    const jumbo = { ...free, plane: 'jumbo' as const };
    expect(planesAt('canyon')).toEqual(PLANE_IDS.filter((p) => p !== 'jumbo' && p !== 'twinjet' && p !== 'hauler' && p !== 'freighter'));
    expect(planesAt('bridges')).toEqual(PLANE_IDS);
    expect(flownBy(jumbo)).toBe(jumbo);
    expect(optionsOf({ ...jumbo, place: 'canyon' })).toMatchObject({ place: 'canyon', plane: 'trainer', assist: 'steady' });
    // The choice comes back at the next place.
    expect(optionsOf({ ...{ ...jumbo, place: 'canyon' }, place: 'halls' })).toMatchObject({ plane: 'jumbo' });
  });
  it('chosen before it belonged to an aircraft still counts', () => {
    expect(readSetup({ assist: 'manual' }).assists).toEqual(Object.fromEntries(PLANE_IDS.map((p) => [p, 'manual'])));
    expect(readSetup({ assist: 'steady' }).assists).toEqual({});
    expect(readSetup({ assist: 'manual', assists: { wing: 'steady', trainer: 'x', jet: 'manual' } }).assists).toEqual({ wing: 'steady' });
  });
});

describe('best times', () => {
  const flown = (time: number): FlightState => ({ ...newFlight({ seed: 1, mode: 'timed' }), phase: 'finished', clock: time, gates: placeOf('bridges').course.map((_, i, all) => time - all.length + 1 + i) });
  it('keep the quickest whole flight per place and aircraft', () => {
    const one = withTime({}, flown(3000));
    expect(one).toEqual({ 'bridges@3/trainer': 3000 });
    expect(withTime(one, flown(3000))).toBe(one);
    expect(withTime(one, flown(3100))).toBe(one);
    expect(withTime(one, flown(2900))).toEqual({ 'bridges@3/trainer': 2900 });
    expect(bestOf(one, { place: 'bridges', plane: 'trainer' })).toBe(3000);
    expect(bestOf(one, { place: 'bridges', plane: 'glider' })).toBeNull();
  });
  it('leave out flights that ended early and free flights', () => {
    const s = flown(3000);
    expect(withTime({}, { ...s, gates: s.gates.slice(1) })).toEqual({});
    expect(withTime({}, endFlight(newFlight({ seed: 1 })))).toEqual({});
  });
  it('keep the best stunt flight per place, aeroplanes and helicopters apart', () => {
    const s: FlightState = { ...newFlight({ seed: 1, mode: 'stunt' }), figures: [{ kind: 'loop', points: [['figure', 10]], at: 5 }] };
    const one = withShow({}, s);
    expect(one).toEqual({ 'bridges/stunt': 10 });
    expect(bestShow(one, s)).toBe(10);
    // A helicopter neither beats it nor is beaten by it; all helicopters and drones share one.
    const heli = { ...s, plane: 'heli' as const, figures: [{ kind: 'low', points: [['figure', 3]], at: 5 }] } satisfies FlightState;
    expect(bestShow(one, heli)).toBeNull();
    const two = withShow(one, heli);
    expect(two).toEqual({ 'bridges/stunt': 10, 'bridges/stunt-rotors': 3 });
    expect([bestShow(two, s), bestShow(two, { ...heli, plane: 'racedrone' }), bestShow(two, { ...s, plane: 'gyro' })]).toEqual([10, 3, 10]);
    expect(readBest({ ...two, 'bridges/stunt-boats': 7, 'cave/stunt-rotors': 0.5 })).toEqual(two);
    expect(withShow(one, s)).toBe(one);
    expect(withShow({}, { ...s, figures: [] })).toEqual({});
    expect(withShow({}, { ...s, mode: 'free' })).toEqual({});
    expect(readBest(one)).toEqual(one);
    expect(readBest({ 'bridges/stunt': 0 })).toEqual({});
  });
  it('read only what they can be', () => {
    expect(readBest({ 'bridges@3/trainer': 12, 'bridges@3/glider': -1, 'bridges@3/aerobat': '5', 'moon/jet': 4 })).toEqual({ 'bridges@3/trainer': 12 });
    expect(readBest([1])).toEqual({});
    // Flown before the first gate moved.
    expect(readBest({ 'bridges/trainer': 3000 })).toEqual({});
  });
});

describe('gamepad', () => {
  const pad = (axes: number[], pressed: number[] = [], connected = true) => ({ axes, connected, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) })) });
  it('flies with the right stick, throttle and rudder on the left', () => {
    expect(readPad([null, pad([-1, -1, 1, -1])], false)).toEqual({ roll: 1, pitch: 1, yaw: -1, lever: 1, view: false, device: false, gear: false, grab: false, rope: false });
    expect(readPad([pad([0, 0, 0, -1], [3])], true)).toEqual({ roll: 0, pitch: -1, yaw: 0, lever: 0, view: true, device: false, gear: false, grab: false, rope: false });
    expect(readPad([pad([0, 0, 0, 0], [0])], true)).toEqual({ roll: 0, pitch: 0, yaw: 0, lever: 0, view: false, device: true, gear: false, grab: false, rope: false });
    // A pad with no buttons at all.
    expect(readPad([{ axes: [0, 0, 0, 0], connected: true, buttons: [] }], false)).toMatchObject({ view: false, device: false, gear: false });
  });
  it('has its left button for the landing gear', () => {
    expect(readPad([pad([0, 0, 0, 0], [2])], true)).toMatchObject({ gear: true, device: false, view: false });
    expect(readPad([pad([0, 0, 0, 0], [5])], true)).toMatchObject({ grab: true, rope: false, gear: false });
    expect(readPad([pad([0, 0, 0, 0], [4])], true)).toMatchObject({ grab: false, rope: true, gear: false });
  });
  it('ignores a trembling middle, missing sticks and pads that left', () => {
    expect(readPad([pad([0.05, -0.05, 0.08, NaN])], false)).toEqual({ roll: 0, pitch: 0, yaw: 0, lever: 0, view: false, device: false, gear: false, grab: false, rope: false });
    expect(readPad([pad([1, 1]), pad([1, 1, 1, 1], [], false)], false)).toBeNull();
    expect(readPad([], false)).toBeNull();
  });
});

describe('an aircraft that is no longer offered', () => {
  it('hands its choices on, and its times are kept but not shown', () => {
    expect(readSetup({ plane: 'deckjet', assists: { deckjet: 'manual', trainer: 'helped' } })).toMatchObject({ plane: 'liftjet', assists: { liftjet: 'manual', trainer: 'helped' } });
    expect(readSetup({ plane: 'trainer', assists: { deckjet: 'manual', liftjet: 'steady' } }).assists).toEqual({ liftjet: 'steady' });
    const key = `carrier@${placeOf('carrier').edition}/deckjet`;
    const best = readBest({ [key]: 1234, 'carrier@1/nothing': 5 });
    expect(best).toEqual({ [key]: 1234 });
    expect(bestOf(best, { place: 'carrier', plane: 'liftjet' })).toBeNull();
    expect(PLANE_IDS).not.toContain('deckjet');
  });
});

it('best results of every place and aircraft fit into the one value they are kept in', () => {
  const all = Object.fromEntries(PLACE_IDS.flatMap((place) => [
    ...[...PLANE_IDS, ...Object.keys(RETIRED)].map((plane) => [`${place}@${placeOf(place).edition}/${plane}`, 123_456]),
    [`${place}/stunt`, 12_345], [`${place}/stunt-rotors`, 12_345]
  ]));
  // Nothing of it is junk, and there is room for two more places.
  expect(Object.keys(readBest(all))).toHaveLength(Object.keys(all).length);
  expect(JSON.stringify(all).length * ((PLACE_IDS.length + 2) / PLACE_IDS.length)).toBeLessThan(PREFERENCE_MAX_LENGTH);
});
describe('choices for the story', () => {
  const story = { ...DEFAULT_SETUP, place: 'cave', plane: 'glider', mode: 'story', mission: 'medicine', flyer: 'gyro' } as const;
  it('bring place and aircraft of the mission and leave those of the other modes alone', () => {
    expect(flownBy(story)).toMatchObject({ place: 'cliff', plane: 'gyro' });
    expect(flownBy({ ...story, flyer: 'jumbo' }).plane).toBe('trainer');
    expect(flownBy({ ...story, mode: 'free' })).toMatchObject({ place: 'cave', plane: 'glider' });
    expect(optionsOf(story)).toMatchObject({ mission: 'medicine', plane: 'gyro', place: 'cliff' });
    const flown = setupOf(newFlight({ seed: 1, ...optionsOf(story) }), { ...DEFAULT_SETUP, place: 'cave', plane: 'glider' });
    expect(flown).toMatchObject({ mode: 'story', mission: 'medicine', flyer: 'gyro', place: 'cave', plane: 'glider' });
  });
  it('keep the help of the aircraft that flies', () => {
    const by = withHelp(story, 'manual');
    expect(by.assists).toEqual({ gyro: 'manual' });
    expect(assistOf(by)).toBe('manual');
    expect(assistOf({ ...by, mode: 'free' })).not.toBe('manual');
  });
  it('are read back, and junk is replaced', () => {
    expect(readSetup({ ...story })).toEqual(story);
    expect(readSetup({ ...story, mission: 'moon', flyer: 3 })).toMatchObject({ mission: 'parcel', flyer: 'trainer' });
  });
});
