/**
 * A mountain as data and what follows from it (pure): height, snow, solid things, moving air. The way down runs along x; its
 * middle swings to the sides (`centre`), so a place on the mountain is x and the distance `u` from the middle. Everything is
 * an exact function of the place: physics asks it directly, the picture samples it.
 */
import { createRng, type Rng } from '@wp/game-core';
import { hash } from '@wp/scene3d/textures';
import { clamp, cross, curve, descent, lines, mix, smooth, unit, type Knot, type Vec3 } from './math';

export interface Kicker {
  /** The lip; the ramp lies `long` metres above it. */
  readonly x: number;
  readonly u: number;
  readonly wide: number;
  readonly long: number;
  readonly high: number;
}
/** A long back of snow and rock that parts the way in two. */
export interface Rib {
  readonly from: number;
  readonly to: number;
  readonly u: number;
  readonly half: number;
  readonly high: number;
}
export interface Patch {
  readonly x: number;
  readonly u: number;
  readonly long: number;
  readonly half: number;
}
/** A column of rising (or, negative, sinking) air. */
export interface Air {
  readonly x: number;
  readonly u: number;
  readonly r: number;
  readonly up: number;
  /** Height above the ground at which it ends. */
  readonly top: number;
}
export type SolidKind = 'tree' | 'rock' | 'crag' | 'bridge';
/** A round thing from a to b with its radius at both ends: what one sees is what one hits. */
export interface Solid {
  readonly kind: SolidKind;
  readonly a: Vec3;
  readonly b: Vec3;
  readonly ra: number;
  readonly rb: number;
  /** 0 … 1, for the look. */
  readonly vary: number;
}
/** Light at a point of the way; between two of them it changes evenly. Colours 0xrrggbb. */
export interface Light {
  readonly x: number;
  readonly horizon: number;
  readonly zenith: number;
  readonly sun: number;
  readonly power: number;
  readonly shade: number;
  readonly ambient: number;
  /** Direction towards the sun: across (left positive) and up. */
  readonly from: readonly [number, number, number];
}
/** What a scene builder may put down; heights come from the ground. */
export interface Builder {
  readonly rng: Rng;
  readonly half: (x: number) => number;
  readonly piste: (x: number) => number;
  tree(x: number, u: number, size?: number): void;
  rock(x: number, u: number, r: number): void;
  /** A broad jagged tooth of rock. */
  crag(x: number, u: number, r: number, high: number): void;
  /** Rock wedged between both walls, `high` above the middle: under it or over it. */
  bridge(x: number, high: number, r: number, skew: number): void;
}
export interface MountainDef {
  readonly id: string;
  /** Raised when the course changes, so that old best times are not compared. */
  readonly edition: number;
  /** Metres lost per metre of way. */
  readonly grade: readonly Knot[];
  readonly centre: readonly Knot[];
  /** Half width of the way, and of the groomed piste in it (0 = none). */
  readonly half: readonly Knot[];
  readonly piste: readonly Knot[];
  /** Height of the sides and how many metres they take to rise. */
  readonly wall: readonly Knot[];
  readonly bank: readonly Knot[];
  /** Distance from the middle of a good line, for the helping hand and computer figures. */
  readonly lane: readonly Knot[];
  readonly end: number;
  readonly launches: readonly number[];
  /** Where a glider should come down, from and to. */
  readonly fields: readonly (readonly [number, number])[];
  readonly lanterns: readonly number[];
  readonly kickers: readonly Kicker[];
  readonly ribs: readonly Rib[];
  readonly ice: readonly Patch[];
  readonly airs: readonly Air[];
  readonly light: readonly Light[];
  readonly place: (b: Builder) => void;
}
export interface Snow {
  /** Shares 0 … 1; what is left is powder. */
  readonly piste: number;
  readonly ice: number;
}
export interface Mountain {
  readonly def: MountainDef;
  readonly centre: (x: number) => number;
  readonly half: (x: number) => number;
  readonly piste: (x: number) => number;
  readonly lane: (x: number) => number;
  height(x: number, y: number): number;
  normal(x: number, y: number): Vec3;
  snow(x: number, y: number): Snow;
  /** Vertical speed of the air, m/s. */
  lift(p: Vec3): number;
  readonly solids: readonly Solid[];
  /** Solids that may be nearer than `reach` to a point at x. */
  near(x: number, reach: number): readonly Solid[];
}

/** Smooth hills and hollows, −1 … 1. */
export function bumps(x: number, y: number, size: number, seed: number): number {
  const [u, v] = [x / size, y / size];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const f = (t: number) => t * t * (3 - 2 * t);
  const [a, b] = [f(u - i), f(v - j)];
  return mix(mix(hash(i, j, seed), hash(i + 1, j, seed), a), mix(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), a), b) * 2 - 1;
}

/** Distance from p to the surface of a solid (negative inside) and the way out of it. */
export function distance(s: Solid, p: Vec3): { readonly d: number; readonly out: Vec3 } {
  const [ax, ay, az] = s.a;
  const [dx, dy, dz] = [s.b[0] - ax, s.b[1] - ay, s.b[2] - az];
  const [px, py, pz] = [p[0] - ax, p[1] - ay, p[2] - az];
  const t = clamp((px * dx + py * dy + pz * dz) / Math.max(1e-9, dx * dx + dy * dy + dz * dz), 0, 1);
  const [ox, oy, oz] = [px - dx * t, py - dy * t, pz - dz * t];
  const l = Math.sqrt(ox * ox + oy * oy + oz * oz);
  return { d: l - mix(s.ra, s.rb, t), out: l > 1e-6 ? [ox / l, oy / l, oz / l] : [0, 0, 1] };
}

const BUCKET = 8;
/** How far beyond the way the mountain is worked out. */
export const FAR = 260;

export function compile(def: MountainDef): Mountain {
  const drop = descent(def.grade);
  const centre = curve(def.centre);
  const half = curve(def.half);
  const piste = lines(def.piste);
  const wall = curve(def.wall);
  const bank = curve(def.bank);
  const lane = curve(def.lane);
  const base = drop(def.end);

  const height = (x: number, y: number): number => {
    const u = y - centre(x);
    const w = half(x);
    const tall = wall(x);
    // High walls stand in buttresses, one before the other.
    const steep = smooth(30, 80, tall);
    const out = Math.max(0, Math.abs(u) - w - steep * (3.5 + 5.5 * bumps(x, Math.sign(u) * 40, 19, 23)));
    let z = base - drop(x) + Math.min(1, (u / w) ** 2) * 0.7;
    if (out > 0) {
      const rise = 1 - Math.exp((-out * out) / (bank(x) * (out + 4)));
      z += tall * rise * (1 + 0.22 * bumps(x, y, 46, 3)) + smooth(0, 60, out) * 7 * bumps(x, y, 31, 5) + smooth(40, FAR, out) * 34 * bumps(x, y, 95, 7);
    }
    const groomed = piste(x);
    const wild = groomed > 0 ? smooth(groomed - 1, groomed + 4, Math.abs(u)) : 1;
    z += wild * (0.34 * bumps(x, y, 11, 11) + 0.12 * bumps(x, y, 4.5, 13)) + (1 - wild) * 0.1 * bumps(x, y, 24, 17);
    // A soft bank of pushed snow marks the edge of the piste, also in grey.
    if (groomed > 0) z += 0.32 * Math.exp(-(((Math.abs(u) - groomed - 0.8) / 0.9) ** 2));
    for (const r of def.ribs) {
      if (x < r.from || x > r.to) continue;
      const side = clamp(1 - Math.abs(u - r.u) / r.half, 0, 1);
      z += r.high * smooth(r.from, r.from + 22, x) * (1 - smooth(r.to - 22, r.to, x)) * smooth(0, 1, side) * (1 + 0.25 * bumps(x, y, 8, 19));
    }
    for (const k of def.kickers) {
      if (x < k.x - k.long || x > k.x + 0.5) continue;
      const up = x <= k.x ? ((x - k.x + k.long) / k.long) ** 2 : 1 - (x - k.x) / 0.5;
      z += k.high * up * (1 - smooth(k.wide / 2 - 0.6, k.wide / 2 + 0.6, Math.abs(u - k.u)));
    }
    return z;
  };
  const normal = (x: number, y: number): Vec3 => {
    const e = 0.35;
    return unit([(height(x - e, y) - height(x + e, y)) / (2 * e), (height(x, y - e) - height(x, y + e)) / (2 * e), 1]);
  };
  const snow = (x: number, y: number): Snow => {
    const u = y - centre(x);
    const groomed = piste(x);
    let ice = 0;
    for (const p of def.ice) ice = Math.max(ice, 1 - smooth(0.75, 1.05, Math.sqrt(((x - p.x) / (p.long / 2)) ** 2 + ((u - p.u) / p.half) ** 2)));
    return { ice, piste: groomed > 0 ? (1 - smooth(groomed - 0.6, groomed + 0.6, Math.abs(u))) * (1 - ice) : 0 };
  };

  const solids: Solid[] = [];
  const rng = createRng(0x5e11);
  const ground = (x: number, u: number): Vec3 => {
    const y = centre(x) + u;
    return [x, y, height(x, y)];
  };
  def.place({
    rng,
    half,
    piste,
    tree(x, u, size = 1) {
      const [px, py, z] = ground(x, u);
      const high = size * (6.2 + rng.next() * 2.6);
      solids.push({ kind: 'tree', a: [px, py, z + 0.6 * size], b: [px, py, z + high], ra: 0.95 * size, rb: 0.1, vary: rng.next() });
    },
    rock(x, u, r) {
      const [px, py, z] = ground(x, u);
      solids.push({ kind: 'rock', a: [px, py, z - r * 0.25], b: [px + r * 0.3, py, z + r * 0.35], ra: r, rb: r * 0.8, vary: rng.next() });
    },
    crag(x, u, r, high) {
      const [px, py, z] = ground(x, u);
      const lean = () => (rng.next() - 0.5) * r * 0.7;
      solids.push({ kind: 'crag', a: [px, py, z - 1], b: [px + lean(), py + lean(), z + high], ra: r, rb: r * 0.08, vary: rng.next() });
    },
    bridge(x, high, r, skew) {
      const wide = half(x) + 24;
      const z = height(x, centre(x)) + high;
      const n = 8;
      const at = (i: number): Vec3 => {
        const t = (i / n) * 2 - 1;
        return [x + t * skew, centre(x) + t * wide, z + (Math.abs(t) - 0.4) * 5 + (hash(i, Math.round(x), 3) - 0.5) * 2];
      };
      for (let i = 0; i < n; i++) solids.push({ kind: 'bridge', a: at(i), b: at(i + 1), ra: r * (0.75 + 0.5 * Math.abs((i / n) * 2 - 1)), rb: r * (0.75 + 0.5 * Math.abs(((i + 1) / n) * 2 - 1)), vary: rng.next() });
    }
  });
  const buckets = new Map<number, Solid[]>();
  for (const s of solids) {
    const r = Math.max(s.ra, s.rb);
    for (let i = Math.floor((Math.min(s.a[0], s.b[0]) - r) / BUCKET); i <= Math.floor((Math.max(s.a[0], s.b[0]) + r) / BUCKET); i++) buckets.set(i, [...(buckets.get(i) ?? []), s]);
  }
  const near = (x: number, reach: number): readonly Solid[] => {
    const [i, j] = [Math.floor((x - reach) / BUCKET), Math.floor((x + reach) / BUCKET)];
    if (i === j) return buckets.get(i) ?? [];
    const all = new Set<Solid>();
    for (let k = i; k <= j; k++) for (const s of buckets.get(k) ?? []) all.add(s);
    return [...all];
  };
  const lift = (p: Vec3): number => {
    let up = 0;
    for (const a of def.airs) {
      const [dx, dy] = [p[0] - a.x, p[1] - centre(a.x) - a.u];
      const far = (dx * dx + dy * dy) / (a.r * a.r);
      if (far < 4) up += a.up * Math.exp(-far * 1.6) * (1 - smooth(a.top - 12, a.top, p[2] - height(a.x, centre(a.x) + a.u)));
    }
    return up;
  };
  return { def, centre, half, piste, lane, height, normal, snow, lift, solids, near };
}

/** Unit vectors on the snow for a heading: forward and left. */
export function onSlope(n: Vec3, h: number): { readonly f: Vec3; readonly l: Vec3 } {
  const [c, s] = [Math.cos(h), Math.sin(h)];
  const f = unit([c, s, -(n[0] * c + n[1] * s) / n[2]]);
  return { f, l: cross(n, f) };
}
