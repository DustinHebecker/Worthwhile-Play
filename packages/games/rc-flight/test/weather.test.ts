import { describe, expect, it } from 'vitest';
import { atTime, moodOf } from '../src/gfx/mood';
import { length, type Vec3 } from '../src/math';
import { windAt } from '../src/place';
import { PLACE_IDS, isValidState, launch, newFlight, placeOf, step } from '../src/rules';
import { airAt, TIMES, WEATHERS } from '../src/weather';
import { hold } from './hoist';

const P: Vec3 = [20, 30, 25];
const most = (weather: (typeof WEATHERS)[number], id = 'bridges' as (typeof PLACE_IDS)[number], p = P) => Math.max(...Array.from({ length: 600 }, (_, i) => length(airAt(placeOf(id), weather, p, i / 5, 7))));

describe('weather', () => {
  it('only storm gusts change the wind', () => {
    for (const w of WEATHERS.filter((x) => x !== 'gusts')) expect(airAt(placeOf('bridges'), w, P, 12, 7)).toEqual(windAt(placeOf('bridges'), P, 12, 7));
    expect(most('gusts')).toBeGreaterThan(most('clear') * 1.6);
    for (const id of PLACE_IDS) expect(most('gusts', id, [0, 0, placeOf(id).ceiling - 8]), id).toBeLessThan(13);
  });
  it('the storm stays outside where walls keep the wind out', () => {
    const halls = placeOf('halls');
    const inside = [...Array(200 * 12).keys()].map((i): Vec3 => [-100 + (i % 200), -60 + 10 * Math.floor(i / 200), 3]).find((p) => (halls.shelter?.(p) ?? 1) === 0);
    expect(inside).toBeDefined();
    expect(length(airAt(halls, 'gusts', inside!, 30, 7))).toBeLessThan(0.3);
  });
  it('a helicopter with "Steady" keeps its place in the storm within a few metres', () => {
    const s = launch(newFlight({ seed: 3, plane: 'heli', weather: 'gusts', time: 'dusk' }), 1);
    const spot: Vec3 = [s.body.p[0], s.body.p[1], s.body.p[2] + 12];
    let q = hold(s, spot, 8);
    let off = 0;
    for (let i = 0; i < 600; i++) {
      q = step(q, { roll: 0, pitch: 0, yaw: 0, throttle: 0.45 });
      off = Math.max(off, Math.hypot(q.body.p[0] - spot[0], q.body.p[1] - spot[1]));
    }
    expect(off).toBeLessThan(6);
    expect(q).toMatchObject({ mishaps: 0, weather: 'gusts', time: 'dusk' });
    expect(isValidState(q)).toBe(true);
    expect(isValidState({ ...q, mode: 'timed' })).toBe(false);
    expect(isValidState({ ...q, weather: 'hail' })).toBe(false);
  });
});

describe('light', () => {
  const lum = (c: number) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255);
  it('dims from day to night, and clouds take the sun away but leave light enough', () => {
    const at = (t: (typeof TIMES)[number]) => moodOf(t, 'clear');
    expect(lum(at('day').haze)).toBeGreaterThan(lum(at('dusk').haze));
    expect(lum(at('dusk').haze)).toBeGreaterThan(lum(at('night').haze));
    for (const t of TIMES) for (const w of WEATHERS) {
      const m = moodOf(t, w);
      expect(m.power, `${t} ${w}`).toBeGreaterThan(0.05);
      expect(m.fill, `${t} ${w}`).toBeGreaterThan(0.5);
      expect(m.power).toBeLessThanOrEqual(at(t).power);
      expect(m.far).toBeGreaterThan(60);
      expect([m.veil >= 0, m.veil <= 1]).toEqual([true, true]);
    }
    expect(moodOf('day', 'fog').far).toBeLessThan(100);
  });
  it('recolours the sky of the day and leaves it alone by day', () => {
    const day = Uint8Array.from({ length: 64 * 32 * 4 }, (_, i) => [90, 140, 200, 255][i % 4]!);
    expect(atTime(day, 64, 'day')).toBe(day);
    const mean = (d: Uint8Array) => d.reduce((a, b, i) => a + (i % 4 < 3 ? b : 0), 0) / (d.length * 0.75);
    const [dusk, night] = [atTime(day, 64, 'dusk'), atTime(day, 64, 'night')];
    expect(mean(night)).toBeLessThan(mean(dusk) * 0.7);
    expect(night.length).toBe(day.length);
    expect(night.every((v, i) => i % 4 !== 3 || v === 255)).toBe(true);
  });
});
