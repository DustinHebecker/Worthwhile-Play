/**
 * Hollow rock (pure): a hill with caves in it. Two surfaces over the plan, the hill's top and the roof of the caves, in squares of a fixed size;
 * between them is rock. The same squares are drawn, so what one sees is what one hits.
 */
import { clamp, type Vec3 } from './math';

/** Side of a square, m. */
export const SQUARE = 2;
export interface Rock {
  /** Corners along x and y, and where the first one lies. */
  readonly size: readonly [number, number];
  readonly from: readonly [number, number];
  /** Heights at the corners: roof of the caves (0 or less = no cave here) and top of the hill (0 = no hill). */
  readonly under: Float32Array;
  readonly over: Float32Array;
}
/** Works the heights out once, over an area from −half to half. */
export function rockOf(half: readonly [number, number], under: (x: number, y: number) => number, over: (x: number, y: number) => number): Rock {
  const size = half.map((h) => 2 * Math.ceil(h / SQUARE) + 1) as [number, number];
  const from = size.map((n) => (-(n - 1) / 2) * SQUARE) as [number, number];
  const rock = { size, from, under: new Float32Array(size[0] * size[1]), over: new Float32Array(size[0] * size[1]) };
  for (let j = 0; j < size[1]; j++)
    for (let i = 0; i < size[0]; i++) {
      const [x, y] = [from[0] + i * SQUARE, from[1] + j * SQUARE];
      rock.under[j * size[0] + i] = under(x, y);
      rock.over[j * size[0] + i] = over(x, y);
    }
  return rock;
}

/** Height of a surface at a point, how it rises along x and y, and the lowest corner of its square. Null beyond the squares. */
export function heightAt(r: Rock, of: 'under' | 'over', x: number, y: number): readonly [height: number, alongX: number, alongY: number, lowest: number] | null {
  const [u, v] = [(x - r.from[0]) / SQUARE, (y - r.from[1]) / SQUARE];
  if (u < 0 || v < 0 || u > r.size[0] - 1 || v > r.size[1] - 1) return null;
  const [i, j] = [Math.min(Math.floor(u), r.size[0] - 2), Math.min(Math.floor(v), r.size[1] - 2)];
  const [s, t] = [u - i, v - j];
  const k = j * r.size[0] + i;
  const h = r[of];
  const [a, b, c, d] = [h[k]!, h[k + 1]!, h[k + r.size[0]]!, h[k + r.size[0] + 1]!];
  // Two triangles, as drawn.
  const [dx, dy] = s + t <= 1 ? [b - a, c - a] : [d - c, d - b];
  return [s + t <= 1 ? a + dx * s + dy * t : d - dx * (1 - s) - dy * (1 - t), dx / SQUARE, dy / SQUARE, Math.min(a, b, c, d)];
}

export interface RockNear {
  readonly d: number;
  readonly normal: Vec3;
  /** The hill's top from above: one can land on it. */
  readonly top: boolean;
}
/** Distance to the rock, from its slope at this point: exact on its surface, near enough close to it. Null where there is none about. */
export function nearRock(r: Rock, [x, y, z]: Vec3): RockNear | null {
  const [o, u] = [heightAt(r, 'over', x, y), heightAt(r, 'under', x, y)];
  if (!o || !u) return null;
  if (o[0] <= 0.05 && !o[1] && !o[2]) return null;
  const [up, down] = [Math.hypot(o[1], o[2], 1), Math.hypot(u[1], u[2], 1)];
  const above = (z - o[0]) / up;
  // Without a cave the rock goes on down into the ground.
  // Where a steep shaft begins high above, its walls are not near.
  const below = u[0] <= 0 && z >= 0 ? -Infinity : Math.max((u[0] - z) / down, u[3] - z);
  if (above >= below) return { d: above, normal: [-o[1] / up, -o[2] / up, 1 / up], top: true };
  return { d: below, normal: [u[1] / down, u[2] / down, -1 / down], top: false };
}
/** Is there rock over this point? */
export function underRock(r: Rock, [x, y, z]: Vec3): boolean {
  const [o, u] = [heightAt(r, 'over', x, y), heightAt(r, 'under', x, y)];
  return o !== null && u !== null && z < o[0] && u[0] < o[0] - 0.3;
}

/** A lamp in the dark, or daylight that falls in: the colour of its light and how far it reaches, m. */
export interface Lamp {
  readonly p: Vec3;
  readonly reach: number;
  readonly colour: number;
  /** Brightness close to it; 1 as in daylight. */
  readonly power: number;
}
/** What is left where no lamp reaches: enough to see the walls. */
export const GLOOM: Vec3 = [0.22, 0.23, 0.27];
/** Share of red, green and blue that a point under the rock gets. */
export function lightAt(lamps: readonly Lamp[], [x, y, z]: Vec3): Vec3 {
  const out: [number, number, number] = [...GLOOM];
  for (const l of lamps) {
    const far = Math.hypot(x - l.p[0], y - l.p[1], z - l.p[2]) / l.reach;
    if (far >= 1) continue;
    const k = l.power * (1 - far) ** 2;
    [16, 8, 0].forEach((s, i) => (out[i]! += (((l.colour >> s) & 255) / 255) * k));
  }
  return out.map((c) => clamp(c, 0, 1.2)) as unknown as Vec3;
}
