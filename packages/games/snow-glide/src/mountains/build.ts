/** What several mountains use (pure). */
import type { Knot } from '../math';
import type { Builder } from '../mountain';

/** Gradient over an edge: a short lip, then `deep` metres down within a few steps of way, then `after`. */
export function edge(x: number, deep: number, after: number): Knot[] {
  const steep = (deep - 23) / 5.6;
  return [[x, 0.1], [x + 0.5, 1], [x + 4, 5.6], [x + 4 + steep, 5.6], [x + 8 + steep, after]];
}
/** Trees on both sides of the way, from `inside` its edge outwards. */
export function wood(b: Builder, from: number, to: number, step: number, inside: number, side: readonly number[] = [-1, 1]): void {
  for (let x = from; x < to; x += step * (0.6 + b.rng.next() * 0.8))
    for (const s of side) {
      const u = b.half(x, s) - inside + b.rng.next() ** 1.4 * 52;
      if (u > b.piste(x) + 3.2) b.tree(x, s * u, 0.75 + b.rng.next() * 0.75);
    }
}
/** Rows of numbers x, u, … as calls. */
export const each = <T extends readonly number[]>(list: readonly T[], put: (...v: T) => void): void => list.forEach((v) => put(...v));
