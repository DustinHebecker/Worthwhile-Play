import { describe, expect, it } from 'vitest';
import { AMBIENCE, SOUNDS, VOICES, VOLUME } from '../src/audio';
import { missionOf } from '../src/missions';
import { PLANE_IDS } from '../src/planes';
import { circle, COUNTDOWN, launch, newFlight, PLACE_IDS, placeOf, step, type FlightState } from '../src/rules';
import { fading, frameOf, SOUND_IDS, soundsBetween, type SoundId } from '../src/sound';
import { aloft, CRUISE } from './fly';

const ids = (a: FlightState, b: FlightState) => soundsBetween(a, b, 'aircraft').map((s) => s.id);
/** Everything heard while flying on for some seconds. */
function hear(s: FlightState, seconds: number, sticks = CRUISE): SoundId[] {
  const out: SoundId[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const b = step(s, sticks);
    // The train has its own test.
    out.push(...ids(s, b).filter((id) => id !== 'whistle'));
    s = b;
  }
  return out;
}

describe('what happened', () => {
  it('counts down, throws, and is quiet in calm flight', () => {
    expect(hear(launch(newFlight({ seed: 1 }), COUNTDOWN), 4)).toEqual(['count', 'count', 'count', 'throw']);
    expect(hear(aloft(), 3)).toEqual([]);
  });
  it('tells crashes apart and says when the wheels touch down', () => {
    expect(hear(aloft({ p: [-40, -52, 12], pitch: -1.2, assist: 'manual' }), 1)).toEqual(['ground']);
    expect(hear(aloft({ p: [-55, -52, 12], h: 0 }), 9, { ...CRUISE, throttle: 0 })).toEqual(['landed']);
  });
  it('marks gates, the last one, figures, the end of the show and the edge', () => {
    const s = { ...aloft(), mode: 'timed' as const };
    const { length } = placeOf('bridges').course;
    const gates = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
    expect(ids({ ...s, gates: gates(2) }, { ...s, gates: gates(3) })).toEqual(['gate']);
    expect(ids({ ...s, gates: gates(length - 1) }, { ...s, gates: gates(length), phase: 'finished' })).toEqual(['finish']);
    const show = { ...aloft(), mode: 'stunt' as const };
    expect(ids(show, { ...show, figures: [{ kind: 'loop', points: [['figure', 10]], at: 1 }] })).toEqual(['figure']);
    expect(ids(show, { ...show, phase: 'finished' })).toEqual(['finish']);
    expect(ids(s, { ...s, returning: true })).toEqual(['edge']);
  });
  it('a blast is heard once, when the button has been pressed, and softer from far away', () => {
    const s = newFlight({ seed: 1, mode: 'story', mission: 'charge' });
    const blast = missionOf('charge').steps[1]!;
    if (blast.do !== 'blast') throw new Error('blast');
    const at = (count: number, far: number, n = 1): FlightState => ({ ...s, phase: 'flying', story: { ...s.story!, step: n, count }, body: { ...s.body, p: [blast.at[0] + far, blast.at[1], blast.at[2]] } });
    const heard = (a: FlightState, b: FlightState, ears: 'aircraft' | 'pilot' = 'aircraft') => soundsBetween(a, b, ears).filter((x) => x.id === 'blast');
    expect(heard(at(0, 0), at(1, 0))).toEqual([{ id: 'blast', level: 1 }]);
    expect(heard(at(0, 50), at(0, 50))).toEqual([]);
    expect(heard(at(1, 50), at(2, 50))).toEqual([]);
    expect(heard(newFlight({ seed: 1 }), at(1, 50))).toEqual([]);
    // Another step that counts makes no blast, nor does a flight without a mission.
    expect(heard(at(0, 50, 0), at(1, 50, 0))).toEqual([]);
    expect(heard(newFlight({ seed: 1 }), newFlight({ seed: 1 }))).toEqual([]);
    const level = (far: number, ears: 'aircraft' | 'pilot' = 'aircraft') => heard(at(0, far), at(1, far), ears)[0]!.level;
    expect(level(50)).toBeLessThan(0.95);
    expect(level(50)).toBeGreaterThan(level(150));
    expect(level(150)).toBeGreaterThan(0.45);
    // The pilot stands where they stand, wherever the aircraft is.
    expect(level(50, 'pilot')).toBe(level(150, 'pilot'));
    expect(level(50, 'pilot')).toBeLessThan(1);
  });
  it('rockets go up when a battery has been lit, and at no other step', () => {
    const at = (mission: 'fireworks' | 'parcel', n: number): FlightState => {
      const s = newFlight({ seed: 1, mode: 'story', mission });
      return { ...s, phase: 'flying', story: { ...s.story!, step: n } };
    };
    const rockets = (a: FlightState, b: FlightState) => soundsBetween(a, b, 'aircraft').filter((x) => x.id === 'rocket');
    expect(rockets(at('fireworks', 0), at('fireworks', 1))).toEqual([{ id: 'rocket', level: 0.9 }]);
    expect(rockets(at('fireworks', 1), at('fireworks', 1))).toEqual([]);
    expect(rockets(at('parcel', 0), at('parcel', 1))).toEqual([]);
    expect(rockets(newFlight({ seed: 1 }), at('fireworks', 1))).toEqual([]);
  });
  it('hears the mishaps of others near by, not far away', () => {
    const s = newFlight({ seed: 1, mode: 'race', rivals: 1 });
    const r = s.rivals[0]!;
    const crash = { ...r, mishaps: 1, lastCrash: 'water' as const };
    expect(soundsBetween(s, { ...s, rivals: [crash] }, 'aircraft')[0]).toMatchObject({ id: 'water' });
    const far = { ...crash, body: { ...r.body, p: [100, 50, 20] as const } };
    expect(ids(s, { ...s, rivals: [far] })).toEqual([]);
  });
});

describe('what lasts', () => {
  it('turns the propeller faster with more throttle and stops it without', () => {
    const at = (t: number) => frameOf(aloft(), t, 'aircraft').propellers[0]!;
    expect(at(1).rev).toBeGreaterThan(at(0.3).rev);
    expect(at(1)).toMatchObject({ load: 1, level: 1, pan: 0, shift: 1 });
    expect(at(0)).toMatchObject({ rev: 0, load: 0, level: 0 });
    expect(frameOf(newFlight({ seed: 1 }), 0.5, 'aircraft').propellers[0]!.level).toBe(0);
  });
  it('rushes louder with speed and beside a wall, shudders in a stall', () => {
    const air = (o: Parameters<typeof aloft>[0]) => frameOf(aloft(o), 0.5, 'aircraft').air.level;
    expect(air({ speed: 16 })).toBeGreaterThan(air({ speed: 9 }) * 1.8);
    const p = placeOf('bridges').passages[4]!.p;
    expect(air({ p: [p[0], p[1], 12.2], h: Math.PI / 2 })).toBeGreaterThan(air({ h: Math.PI / 2 }) * 1.2);
    expect(frameOf(aloft(), 0.5, 'aircraft').shake).toBe(0);
    const stall = aloft({ assist: 'manual' });
    expect(frameOf({ ...stall, body: { ...stall.body, v: [6, 0, -5] } }, 0.5, 'aircraft').shake).toBeGreaterThan(0.9);
  });
  it('places others by side, distance and whether they come or go', () => {
    const s = { ...newFlight({ seed: 1, mode: 'race', rivals: 1 }), ...aloft({ h: 0 }), mode: 'race' as const };
    const r = newFlight({ seed: 1, mode: 'race', rivals: 1 }).rivals[0]!;
    const other = (dx: number, dy: number, vx: number) => frameOf({ ...s, rivals: [{ ...r, phase: 'flying', body: { ...s.body, p: [-20 + dx, dy, 30], v: [vx, 0, 0] } }] }, 0.5, 'aircraft').propellers[1]!;
    // Flying east, south is on the right.
    expect(other(0, -8, 11).pan).toBeGreaterThan(0.5);
    expect(other(0, 8, 11).pan).toBeLessThan(-0.5);
    expect(other(5, 0, 11).level).toBeGreaterThan(other(20, 0, 11).level * 4);
    expect(other(20, 0, -11).shift).toBeGreaterThan(1.05);
    expect(other(20, 0, 30).shift).toBeLessThan(0.96);
  });
  it('is quieter from the ground the farther the aircraft is, but never lost', () => {
    const at = (x: number) => frameOf(aloft({ p: [x, -40, 20] }), 0.5, 'pilot').propellers[0]!.level;
    expect(at(-46)).toBeGreaterThan(at(60) * 3);
    expect(at(100)).toBeGreaterThan(0.02);
    expect(fading(0, 7)).toBe(1);
    expect(fading(7, 7)).toBe(0.5);
  });
  it('is made of finite numbers in every phase', () => {
    let s = launch(newFlight({ seed: 3, mode: 'race' }), 5);
    for (let i = 0; i < 500; i++) {
      s = i < 400 ? step(s, { roll: 1, pitch: -1, yaw: 0, throttle: 1 }) : circle(s);
      for (const ears of ['aircraft', 'pilot'] as const) {
        const f = frameOf(s, 0.7, ears);
        for (const v of [f.shake, f.air.level, f.air.bright, ...f.propellers.flatMap((p) => [p.rev, p.load, p.level])]) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});

describe('the voices', () => {
  it('exist for every sound, aircraft and place', () => {
    expect(Object.keys(SOUNDS).sort()).toEqual([...SOUND_IDS].sort());
    expect(Object.keys(VOICES).sort()).toEqual([...PLANE_IDS].sort());
    expect(Object.keys(AMBIENCE).sort()).toEqual([...PLACE_IDS].sort());
    expect([VOLUME.off, VOLUME.quiet < VOLUME.normal, VOLUME.normal < VOLUME.loud]).toEqual([0, true, true]);
  });
  it('are mostly chopped or rushing air, not steady tones', () => {
    for (const v of Object.values(VOICES)) expect(v.chop + v.air).toBeGreaterThan(2.5 * (v.hum + v.rough));
  });
});
