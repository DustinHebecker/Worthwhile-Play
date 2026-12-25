/** A course of gates through a place (pure): crossing them, and the smooth line that joins them. */
import { add, clamp, dot, length, scale, sub, wrapAngle, type Vec3 } from './math';

export interface Gate {
  readonly p: Vec3;
  /** Direction of flight through it, rad. */
  readonly h: number;
  /** Inner radius, m. */
  readonly r: number;
}
export const gateAxis = (g: Gate): Vec3 => [Math.cos(g.h), Math.sin(g.h), 0];

/** Did the way from `a` to `b` lead through the gate in its direction? */
export function crosses(g: Gate, a: Vec3, b: Vec3): boolean {
  const n = gateAxis(g);
  const [before, after] = [dot(sub(a, g.p), n), dot(sub(b, g.p), n)];
  if (before > 0 || after <= 0) return false;
  const at = add(a, sub(b, a), -before / (after - before));
  return length(sub(at, g.p)) <= g.r;
}

/** Steps of the line between two gates. */
export const LINE_STEPS = 24;

/** Smooth line through all gates in their directions (cubic Hermite), `LINE_STEPS` points from each gate to the next. */
export function lineOf(from: Pick<Gate, 'p' | 'h'>, gates: readonly Gate[]): Vec3[] {
  const all = [{ ...from, r: 0 }, ...gates];
  const out: Vec3[] = [all[0]!.p];
  // Rising and sinking runs through a gate instead of levelling out in it.
  const rise = (i: number): number => {
    const [a, b] = [all[i - 1], all[i + 1]];
    if (!a || !b) return 0;
    return clamp((b.p[2] - a.p[2]) / Math.max(1, length(sub(b.p, all[i]!.p)) + length(sub(all[i]!.p, a.p))), -0.35, 0.35);
  };
  for (let i = 1; i < all.length; i++) {
    const [a, b] = [all[i - 1]!, all[i]!];
    // With this length a bend between two gates is as round as a circle.
    const far = length(sub(b.p, a.p)) / Math.cos(Math.abs(wrapAngle(b.h - a.h)) / 4) ** 2;
    const [ta, tb] = [scale(add(gateAxis(a), [0, 0, rise(i - 1)]), far), scale(add(gateAxis(b), [0, 0, rise(i)]), far)];
    for (let k = 1; k <= LINE_STEPS; k++) {
      const t = k / LINE_STEPS;
      const [t2, t3] = [t * t, t * t * t];
      out.push(add(add(add(scale(a.p, 2 * t3 - 3 * t2 + 1), ta, t3 - 2 * t2 + t), b.p, 3 * t2 - 2 * t3), tb, t3 - t2));
    }
  }
  return out;
}
