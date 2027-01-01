/** Light and sky for a time of day and a weather (pure numbers), and the sky's picture recoloured for dusk and night. */
import { clamp } from '../math';
import type { Time, Weather } from '../weather';

export interface Mood {
  /** Colour and strength of sun or moon, and where it stands (x right, y up, z towards the south). */
  readonly sun: number;
  readonly power: number;
  readonly from: readonly [number, number, number];
  /** Light from the sky and from the ground, and its strength. */
  readonly above: number;
  readonly below: number;
  readonly fill: number;
  /** Colour in which far things fade, from where to where, m. */
  readonly haze: number;
  readonly near: number;
  readonly far: number;
  /** How much of the sky is hidden behind cloud, 0 … 1. */
  readonly veil: number;
  readonly exposure: number;
  /** Share of daylight in the water's colour. */
  readonly water: number;
}
const TIMES: Readonly<Record<Time, Omit<Mood, 'near' | 'far' | 'veil'>>> = {
  day: { sun: 0xfff0d6, power: 1, from: [0.55, 0.75, 0.4], above: 0xdcebff, below: 0x7d8455, fill: 1, haze: 0xc9dcea, exposure: 1.05, water: 1 },
  dusk: { sun: 0xffa05a, power: 0.85, from: [0.82, 0.33, 0.45], above: 0xa9a3c9, below: 0x6e5a50, fill: 0.8, haze: 0xdfab8c, exposure: 1.06, water: 0.75 },
  // Blue, never black: it has to stay flyable on a phone in a bright room.
  night: { sun: 0xa9c2f2, power: 0.34, from: [-0.4, 0.8, 0.45], above: 0x5f7cb8, below: 0x2c3a52, fill: 0.75, haze: 0x24344f, exposure: 1.3, water: 0.35 }
};
const mix = (a: number, b: number, k: number): number => [16, 8, 0].reduce((c, s) => c | (Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s), 0);
const GREY: Readonly<Record<Time, number>> = { day: 0xb4bec6, dusk: 0x9a8a88, night: 0x202b3e };

export function moodOf(time: Time, weather: Weather): Mood {
  const t = TIMES[time];
  const cloud = { clear: 0, cloudy: 0.62, rain: 0.82, fog: 0.96, gusts: 0.3 }[weather];
  const [near, far] = ({ clear: [90, 270], cloudy: [90, 270], rain: [40, 190], fog: [6, 74], gusts: [90, 270] } as const)[weather];
  return { ...t, power: t.power * (1 - 0.75 * cloud), fill: t.fill * (1 + 0.22 * cloud), haze: mix(t.haze, GREY[time], cloud), near, far, veil: cloud, water: t.water * (1 - 0.35 * cloud) };
}

/** Colours low and high in the sky, and of its clouds. */
const SKIES: Readonly<Record<Exclude<Time, 'day'>, readonly [readonly number[], readonly number[], readonly number[]]>> = {
  dusk: [[240, 168, 120], [72, 78, 132], [250, 178, 150]],
  night: [[40, 56, 84], [10, 16, 38], [58, 72, 104]]
};
/** The day's picture (equirectangular, RGBA, lower edge first) for another time: its clouds stay where they are, and at night stars come out between them. */
export function atTime(day: Uint8Array, w: number, time: Time): Uint8Array {
  if (time === 'day') return day;
  const [low, high, clouds] = SKIES[time];
  const h = w / 2;
  const out = new Uint8Array(day.length);
  for (let j = 0; j < h; j++) {
    const up = ((j + 0.5) / h) * 2 - 1;
    const t = Math.max(0, up) ** 0.55;
    const blue = 201 * (1 - t) + 72 * t;
    for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4;
      const cloud = up < 0 ? 0 : clamp((day[k]! - blue) / (252 - blue), 0, 1);
      const star = time === 'night' && up > 0.08 && cloud < 0.15 && Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5453) % 1 > 0.9985 ? 150 : 0;
      for (let c = 0; c < 3; c++) {
        const base = low[c]! * (1 - t) + high[c]! * t;
        out[k + c] = clamp(Math.round((up < 0 ? low[c]! * (0.55 + 0.45 * (1 + up)) : base + (clouds[c]! - base) * cloud * 0.8) + star), 0, 255);
      }
      out[k + 3] = 255;
    }
  }
  return out;
}
