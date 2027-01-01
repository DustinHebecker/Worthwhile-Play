/** Time of day and weather (pure). Gusts change the flight; time, rain, clouds and fog only the picture. */
import { add, length, scale, type Vec3 } from './math';
import { windAt, type PlaceDef } from './place';

export const TIMES = ['day', 'dusk', 'night'] as const;
export type Time = (typeof TIMES)[number];
export const WEATHERS = ['clear', 'cloudy', 'rain', 'fog', 'gusts'] as const;
export type Weather = (typeof WEATHERS)[number];

/** Storm gusts: how much stronger the wind blows, and what is added however calm the place is, m/s. */
const STRONGER = 1.5;
const ADDED = 2.4;
/** Wind at a point in this weather. Where walls and rock keep the wind out they keep the storm out as well. */
export function airAt(place: PlaceDef, weather: Weather, p: Vec3, seconds: number, seed: number): Vec3 {
  const w = windAt(place, p, seconds, seed);
  if (weather !== 'gusts') return w;
  const a = (seed % 1009) * 0.61;
  const mean = length(place.wind);
  const way: Vec3 = mean > 0.1 ? scale(place.wind, 1 / mean) : [0.8, 0.6, 0];
  // Two gusts of their own rhythm: a long swell and a short shove, now and then both at once.
  const g = 0.5 + 0.5 * Math.sin(seconds * 0.47 + a) + 0.45 * Math.max(0, Math.sin(seconds * 1.31 + a * 1.9)) ** 3;
  const side = 0.5 * Math.sin(seconds * 0.83 + a * 2.7);
  const open = place.shelter?.(p) ?? 1;
  const blow = ADDED * g * open;
  return add([w[0] * STRONGER, w[1] * STRONGER, w[2]], [way[0] * blow - way[1] * blow * side, way[1] * blow + way[0] * blow * side, 0.35 * blow * side]);
}
