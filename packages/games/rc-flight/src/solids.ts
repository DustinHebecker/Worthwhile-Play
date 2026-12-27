/**
 * Things an aircraft can hit, as data, with their signed distance (pure). Negative means inside. The same data is drawn, so
 * what one sees is what one hits.
 */
import { add, clamp, cross, dot, length, scale, sub, type Axes, type Vec3 } from './math';

export interface Box {
  readonly kind: 'box';
  readonly at: Vec3;
  /** Half sizes along its own x, y and z. */
  readonly half: Vec3;
  /** Turned about the vertical, rad. */
  readonly yaw?: number;
}
export interface Ball {
  readonly kind: 'ball';
  readonly at: Vec3;
  readonly r: number;
}
/** A round bar with round ends: poles, cables, girders. */
export interface Bar {
  readonly kind: 'bar';
  readonly a: Vec3;
  readonly b: Vec3;
  readonly r: number;
}
/** A wall across y with round-topped openings through it along x. */
export interface Arches {
  readonly kind: 'arches';
  readonly at: Vec3;
  readonly half: Vec3;
  /** Middle (y), radius and height of the centre of each opening's round top, as they lie before the wall is turned about its middle. */
  readonly openings: readonly { readonly y: number; readonly r: number; readonly z: number }[];
  readonly yaw?: number;
}
/** A roof: a prism with its ridge along its own x. `at` is the middle of its base, `half` = half length, half width, height. */
export interface Gable {
  readonly kind: 'gable';
  readonly at: Vec3;
  readonly half: Vec3;
  readonly yaw?: number;
}
/** A flat plate at any angle: panes of a curved roof, slopes. `u` and `v` lead from its middle to two of its edges, at right angles to each other. */
export interface Pane {
  readonly kind: 'pane';
  readonly at: Vec3;
  readonly u: Vec3;
  readonly v: Vec3;
  /** Half its thickness. */
  readonly thick: number;
}
export type Solid = Box | Ball | Bar | Arches | Gable | Pane;
/** Across a plate: a unit vector. */
export const acrossOf = (s: Pane): Vec3 => {
  const n = cross(s.u, s.v);
  return scale(n, 1 / length(n));
};

const boxDistance = (x: number, y: number, z: number, h: Vec3): number => {
  const [dx, dy, dz] = [Math.abs(x) - h[0], Math.abs(y) - h[1], Math.abs(z) - h[2]];
  const [ox, oy, oz] = [Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)];
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(dx, dy, dz), 0);
};

/** Distance from a point to a solid's surface, m. For `arches` and `gable` it is a lower bound near edges. */
export function distanceTo(s: Solid, p: Vec3): number {
  if (s.kind === 'ball') return length(sub(p, s.at)) - s.r;
  if (s.kind === 'bar') {
    const ab = sub(s.b, s.a);
    const ap = sub(p, s.a);
    const t = clamp(dot(ap, ab) / Math.max(1e-9, dot(ab, ab)), 0, 1);
    return length(sub(ap, scale(ab, t))) - s.r;
  }
  if (s.kind === 'pane') {
    const way = sub(p, s.at);
    const [lu, lv] = [length(s.u), length(s.v)];
    return boxDistance(dot(way, s.u) / lu, dot(way, s.v) / lv, dot(way, acrossOf(s)), [lu, lv, s.thick]);
  }
  const [x, y, z] = sub(p, s.at);
  if (s.kind === 'box') {
    const [c, n] = [Math.cos(s.yaw ?? 0), Math.sin(s.yaw ?? 0)];
    return boxDistance(x * c + y * n, y * c - x * n, z, s.half);
  }
  if (s.kind === 'gable') {
    const [c, n] = [Math.cos(s.yaw ?? 0), Math.sin(s.yaw ?? 0)];
    const [hx, hy, high] = s.half;
    const across = Math.abs(y * c - x * n);
    // The farthest of its planes: a lower bound of the distance beside edges, exact beside faces.
    return Math.max(Math.abs(x * c + y * n) - hx, (across * high + (z - high) * hy) / Math.sqrt(high * high + hy * hy), -z);
  }
  const [c, n] = [Math.cos(s.yaw ?? 0), Math.sin(s.yaw ?? 0)];
  const along = y * c - x * n;
  let d = boxDistance(x * c + y * n, along, z, s.half);
  for (const o of s.openings) {
    const [oy, oz] = [along + s.at[1] - o.y, Math.max(0, p[2] - o.z)];
    d = Math.max(d, o.r - Math.sqrt(oy * oy + oz * oz));
  }
  return d;
}

/** Direction away from the surface, from differences of the distance. */
export function normalAt(s: Solid, p: Vec3): Vec3 {
  const e = 0.002;
  const g: Vec3 = [
    distanceTo(s, add(p, [e, 0, 0])) - distanceTo(s, add(p, [-e, 0, 0])),
    distanceTo(s, add(p, [0, e, 0])) - distanceTo(s, add(p, [0, -e, 0])),
    distanceTo(s, add(p, [0, 0, e])) - distanceTo(s, add(p, [0, 0, -e]))
  ];
  const n = length(g);
  return n > 1e-9 ? scale(g, 1 / n) : [0, 0, 1];
}

/** A ball around the whole solid, to leave out what is far away. */
export function boundOf(s: Solid): { readonly at: Vec3; readonly r: number } {
  if (s.kind === 'ball') return s;
  if (s.kind === 'bar') return { at: scale(add(s.a, s.b), 0.5), r: length(sub(s.a, s.b)) / 2 + s.r };
  if (s.kind === 'pane') return { at: s.at, r: Math.hypot(length(s.u), length(s.v), s.thick) };
  return { at: s.at, r: length(s.half) };
}

/** The same solid elsewhere: turned by `h` about the upright axis and moved by `p`. */
export function moved(s: Solid, p: Vec3, h: number): Solid {
  const [c, n] = [Math.cos(h), Math.sin(h)];
  const at = (q: Vec3): Vec3 => [p[0] + q[0] * c - q[1] * n, p[1] + q[0] * n + q[1] * c, p[2] + q[2]];
  if (s.kind === 'bar') return { ...s, a: at(s.a), b: at(s.b) };
  if (s.kind === 'pane') {
    const turn = (q: Vec3): Vec3 => sub(at(q), p);
    return { ...s, at: at(s.at), u: turn(s.u), v: turn(s.v) };
  }
  if (s.kind === 'ball') return { ...s, at: at(s.at) };
  const there = { at: at(s.at), yaw: (s.yaw ?? 0) + h };
  return s.kind === 'arches' ? { ...s, ...there, openings: s.openings.map((o) => ({ ...o, y: o.y + there.at[1] - s.at[1], z: o.z + p[2] })) } : { ...s, ...there };
}

/** The same solid as part of something that leans: the axes are those of the whole. A box becomes a plate; roofs and arches stay upright. */
export function leaned(s: Solid, p: Vec3, { f, l, u }: Axes): Solid {
  const turn = (q: Vec3): Vec3 => add(add(scale(f, q[0]), l, q[1]), u, q[2]);
  const at = (q: Vec3): Vec3 => add(p, turn(q));
  if (s.kind === 'bar') return { ...s, a: at(s.a), b: at(s.b) };
  if (s.kind === 'pane') return { ...s, at: at(s.at), u: turn(s.u), v: turn(s.v) };
  if (s.kind !== 'box') return { ...s, at: at(s.at) };
  const [c, n] = [Math.cos(s.yaw ?? 0), Math.sin(s.yaw ?? 0)];
  return { kind: 'pane', at: at(s.at), u: turn([s.half[0] * c, s.half[0] * n, 0]), v: turn([-s.half[1] * n, s.half[1] * c, 0]), thick: s.half[2] };
}

/** Its extent along x, y and z: [from, to] each. Turned boxes and roofs get the extent of their corners. */
export function extentOf(s: Solid): readonly [readonly [number, number], readonly [number, number], readonly [number, number]] {
  if (s.kind === 'bar') {
    const side = (i: 0 | 1 | 2) => [Math.min(s.a[i], s.b[i]) - s.r, Math.max(s.a[i], s.b[i]) + s.r] as const;
    return [side(0), side(1), side(2)];
  }
  const [x, y, z] = s.at;
  if (s.kind === 'ball') return [[x - s.r, x + s.r], [y - s.r, y + s.r], [z - s.r, z + s.r]];
  if (s.kind === 'pane') {
    const n = acrossOf(s);
    const side = (i: 0 | 1 | 2) => {
      const far = Math.abs(s.u[i]) + Math.abs(s.v[i]) + Math.abs(n[i]) * s.thick;
      return [s.at[i] - far, s.at[i] + far] as const;
    };
    return [side(0), side(1), side(2)];
  }
  const [c, n] = [Math.abs(Math.cos(s.yaw ?? 0)), Math.abs(Math.sin(s.yaw ?? 0))];
  const [hx, hy, hz] = s.half;
  const [ex, ey] = [hx * c + hy * n, hx * n + hy * c];
  return [[x - ex, x + ex], [y - ey, y + ey], s.kind === 'gable' ? [z, z + hz] : [z - hz, z + hz]];
}
