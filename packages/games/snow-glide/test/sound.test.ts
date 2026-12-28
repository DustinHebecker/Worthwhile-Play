import { describe, expect, it } from 'vitest';
import { AMBIENCE, noteOf, SOUND_LEVELS, SOUNDS, VOLUME } from '../src/audio';
import { mountainOf } from '../src/mountains';
import { endRun, IDLE, newRun, start, step, type Press, type RunState } from '../src/rules';
import { frameOf, SILENCE, SOUND_IDS, soundsBetween, WARN, type SoundId } from '../src/sound';
import { THEME_IDS } from '../src/themes';
import { at, away } from './run';

/** Everything heard while the run goes on. */
function hear(s: RunState, seconds: number, press: (i: number) => Press = () => IDLE): SoundId[] {
  const out: SoundId[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const b = step(s, press(i));
    out.push(...soundsBetween(s, b).map((x) => x.id));
    s = b;
  }
  return out;
}
const free = (o: Parameters<typeof away>[0] = {}) => away({ help: 'free', ...o });
const m = mountainOf('lights');
const [edge] = m.def.launches as [number];

describe('what happened', () => {
  it('counts three, goes, and is quiet on an even stretch', () => {
    expect(hear(start(newRun({ seed: 1 })), 4)).toEqual(['count', 'count', 'count', 'go']);
    expect(hear(at(free(), 40, 0, { v: [12, 0, -3] }), 1)).toEqual([]);
  });
  it('hears a jump and the landing after it, not every small hop', () => {
    expect(hear(at(free(), 40, 0, { v: [12, 0, -3] }), 2, (i) => ({ ...IDLE, act: i === 5 }))).toEqual(['jump', 'land']);
  });
  it('warns of the edge once, then opens, packs and touches down', () => {
    const s = at(free(), edge - WARN - 3, 3, { v: [18, 0, -4] });
    expect(hear(s, 1)).toEqual(['edge']);
    const up = { ...at(free(), 700, 0), body: { ...at(free(), 700, 0).body, ground: false, p: [700, m.centre(700), m.height(700, m.centre(700)) + 40] as const, v: [15, 0, 0] as const } };
    expect(hear(up, 0.9, (i) => ({ ...IDLE, act: i === 0 || i === 48 }))).toEqual(['open', 'pack']);
    const low = { ...up, body: { ...up.body, wing: true, p: [1060, m.centre(1060), m.height(1060, m.centre(1060)) + 1.5] as const, v: [14, 0, -2.5] as const, since: 100 } };
    expect(hear(low, 2).filter((id) => id !== 'lantern')).toEqual(['land']);
  });
  it('lands louder the harder', () => {
    const level = (vz: number) => {
      const a = at(free(), 60, 0);
      const air = { ...a, body: { ...a.body, ground: false, since: 40, v: [12, 0, vz] as const } };
      return soundsBetween(air, { ...a, body: { ...a.body, v: [12, 0, -3] } })[0]!.level;
    };
    expect(level(-9)).toBeGreaterThan(level(-4) + 0.3);
    expect(level(-30)).toBe(1);
  });
  it('tells mishaps, speed won with the legs, lanterns by their number, and the end', () => {
    const s = free();
    const ids = (b: RunState) => soundsBetween(s, b);
    expect(ids({ ...s, mishaps: 1, phase: 'tumble' })).toEqual([{ id: 'bump', level: 1 }]);
    const low = { ...s, body: { ...s.body, legs: 0.05 } };
    expect(soundsBetween(low, { ...s, body: { ...s.body, legs: 0, swing: 1.2 } })).toEqual([{ id: 'swing', level: 0.6 }]);
    expect(soundsBetween(low, { ...s, body: { ...s.body, legs: 0, swing: 0.3 } })).toEqual([]);
    expect(ids({ ...s, lit: [5, 9] })).toEqual([{ id: 'lantern', level: 1, step: 1 }]);
    expect(ids({ ...s, lit: m.def.lanterns.map(() => 9), phase: 'finished' })).toEqual([{ id: 'finish', level: 1 }]);
    expect(ids(endRun(s))).toEqual([]);
  });
});

describe('what lasts', () => {
  const on = (x: number, u: number, v: number, lean = 0) => at(free(), x, u, { v: [v, 0, 0], lean });
  it('is silent before the start, after the end and in a pause of the run', () => {
    for (const s of [newRun({ seed: 1 }), start(newRun({ seed: 1 })), endRun(free())]) expect(frameOf(s, 1, 1)).toEqual(SILENCE);
  });
  it('rushes with speed and tells the kinds of ground apart', () => {
    expect(frameOf(on(60, 0, 24), 0, 0).wind.level).toBeGreaterThan(frameOf(on(60, 0, 10), 0, 0).wind.level * 4);
    expect(frameOf(on(60, 0, 10), 0, 0).run).toEqual({ level: 0.5, loose: 0, slick: 0 });
    expect(frameOf(on(60, 13, 10), 0, 0).run.loose).toBe(1);
    const ice = m.def.ice[0]!;
    expect(frameOf(on(ice.x, ice.u, 10), 0, 0).run.slick).toBe(1);
  });
  it('lets edges bite in bends and when braking, not at a standstill', () => {
    expect(frameOf(on(60, 0, 14), 0, 0).edge).toBe(0);
    expect(frameOf(on(60, 0, 14, 0.5), 0, 0).edge).toBeCloseTo(0.4);
    expect(frameOf(on(60, 0, 14), 0, -1).edge).toBeCloseTo(0.9);
    expect(frameOf(on(60, 0, 0, 1), 0, -1).edge).toBe(0);
  });
  it('flutters under the open glider and tells of climbing', () => {
    const base = on(700, 0, 14);
    const up = (vz: number, high = 40) => ({ ...base, body: { ...base.body, ground: false, wing: true, p: [700, m.centre(700), m.height(700, m.centre(700)) + high] as const, v: [14, 0, vz] as const } });
    const calm = frameOf(up(-2), 0, 0);
    expect(calm).toMatchObject({ climb: 0, edge: 0, run: { level: 0 } });
    expect(calm.cloth).toBeGreaterThan(0.25);
    expect(frameOf(up(-2), 1, -1).cloth).toBeGreaterThan(calm.cloth + 0.3);
    expect(frameOf(up(3), 0, 0).climb).toBe(3);
    expect(frameOf(up(-2, 2), 0, 0).wind.level).toBeGreaterThan(calm.wind.level * 1.2);
    expect(frameOf(base, 1, -1).cloth).toBe(0);
  });
});

describe('the voices', () => {
  it('exist for every sound and place, and get louder step by step', () => {
    expect(Object.keys(SOUNDS).sort()).toEqual([...SOUND_IDS].sort());
    expect(Object.keys(AMBIENCE).sort()).toEqual([...THEME_IDS].sort());
    expect(SOUND_LEVELS.map((l) => VOLUME[l])).toEqual([...SOUND_LEVELS.map((l) => VOLUME[l])].sort((a, b) => a - b));
    expect(VOLUME.off).toBe(0);
  });
  it('lanterns ring a rising tune that stays within three octaves', () => {
    expect(noteOf(0)).toBe(1);
    expect(noteOf(5)).toBe(2);
    for (let i = 1; i < 15; i++) expect(noteOf(i)).toBeGreaterThan(noteOf(i - 1));
    for (let i = 0; i < 40; i++) expect(noteOf(i)).toBeLessThan(8);
  });
});
