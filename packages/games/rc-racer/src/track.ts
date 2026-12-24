/**
 * Track format (data) and its compilation into geometry the simulation uses: a closed centreline (control points,
 * Catmull-Rom spline) with a width; walls are the offset polylines, checkpoint gates are segments across the road.
 * Pure arithmetic only (no trigonometry), so a compiled track is identical on every engine.
 */
import type { PadDef } from './boosters';

export type Vec2 = readonly [number, number];

export interface TrackDef {
  readonly id: string;
  /** Closed centreline control points (x, y) in metres, driven in this order. */
  readonly points: readonly Vec2[];
  /** Road width in metres (wall to wall). */
  readonly width: number;
  /** Number of checkpoint gates per lap, evenly spread; gate 0 is the start/finish line. */
  readonly gates: number;
  /** Spline samples per control-point span. */
  readonly samplesPerSpan?: number;
  /** Surface patches (axis-aligned rectangles [x0, y0, x1, y1]); later entries win. Elsewhere `base`. */
  readonly surfaces?: readonly { readonly surface: SurfaceId; readonly rect: readonly [number, number, number, number] }[];
  /** Surface outside every patch. Default `floor`. */
  readonly base?: SurfaceId;
  /** Booster pads (race mode with boosters). */
  readonly pads?: readonly PadDef[];
  /** Narrowings: tapered blocks that reach from a barrier into the road. */
  readonly narrows?: readonly NarrowDef[];
  /** Ramps across the whole road; a car that leaves the top edge fast enough takes off. */
  readonly ramps?: readonly RampDef[];
  /** Conveyor belts: the ground itself moves there. */
  readonly belts?: readonly BeltDef[];
  /** Height of the road along the centreline as (sample, metres), straight in between; two entries a sample apart make a step down. */
  readonly profile?: readonly (readonly [number, number])[];
  /** Solid things on the road to drive around. */
  readonly obstacles?: readonly ObstacleDef[];
  /** Stretches without a barrier (from … to in samples; `side` 1 left, −1 right, 0 both): a car can leave the road there. */
  readonly open?: readonly { readonly from: number; readonly to: number; readonly side: 1 | -1 | 0 }[];
  /** Stretches without a road: to be jumped over. A car that comes down in one is set back to the run-up. */
  readonly pits?: readonly Stretch[];
  /** Banked stretches: how steeply the road rises towards the left (positive) or right (negative) edge, metres per metre. */
  readonly banks?: readonly (Stretch & { readonly tan: number })[];
  /** Ground by stretch (wins over the patches); needed where one part of the road runs above another. */
  readonly floors?: readonly (Stretch & { readonly surface: SurfaceId })[];
  /** The road crosses over itself: everything looks only at the part of the road a car is on (by its next gate). */
  readonly layered?: boolean;
  /** Share of the cars' top speed driven here (makeshift tracks are for steering, not for racing flat out). Default 1. */
  readonly pace?: number;
  /**
   * Kept only so that saves made with an earlier layout of the same track resume exactly (same gates); never offered
   * for new races.
   */
  readonly legacy?: boolean;
}

/** A narrowing at a centreline sample: `side` 1 = left barrier, −1 = right; `depth` into the road, `length` of its inner edge, m. */
export interface NarrowDef {
  readonly sample: number;
  readonly side: 1 | -1;
  readonly depth: number;
  readonly length: number;
}

/** A ramp whose top edge lies at a centreline sample; it rises over `length` to `height`, m. */
export interface RampDef {
  readonly sample: number;
  readonly length: number;
  readonly height: number;
}

/** Part of the road between two centreline samples (`to` not included; may run over the start line). */
export interface Stretch {
  readonly from: number;
  readonly to: number;
}

/** Something to drive around: a round footprint beside a centreline sample (`offset` to the left), m. */
export interface ObstacleDef {
  readonly sample: number;
  readonly offset: number;
  readonly radius: number;
}

/** A conveyor belt: a rectangle [x0, y0, x1, y1] whose surface moves with velocity `v`, m/s. */
export interface BeltDef {
  readonly rect: readonly [number, number, number, number];
  readonly v: Vec2;
}

/** Surface kinds (data). Their driving effect lives in `SURFACES`. */
export type SurfaceId = 'floor' | 'carpet' | 'grass' | 'gravel' | 'tiles' | 'water' | 'sand' | 'leaves' | 'dust' | 'earth' | 'mud';

export interface SurfaceSpec {
  /** Multiplies the car's lateral grip. */
  readonly grip: number;
  /** Rolling resistance while coasting, 1/s. */
  readonly drag: number;
  /** Multiplies the car's top speed. */
  readonly speed: number;
  /** How much it shakes the car about (0 smooth … 1): bumps push the nose to and fro with speed. */
  readonly rough: number;
}

/**
 * Surfaces at toy scale. Floor (parquet, paving): the reference. Carpet and bath mat: slower, a little more grip.
 * Grass: slow and a little slippery. Gravel: slides. Tiles: fast but slippery. Water (a puddle): very slippery and slow.
 * Sand: heavy going, the slowest. Wet leaves: slippery. Dust: a little slippery, hardly slower.
 * Earth (a dry field path): nearly as good as a floor. Mud: slippery and slow.
 */
export const SURFACES: Readonly<Record<SurfaceId, SurfaceSpec>> = {
  floor: { grip: 1, drag: 0.4, speed: 1, rough: 0 },
  carpet: { grip: 1.1, drag: 1.6, speed: 0.8, rough: 0 },
  grass: { grip: 0.8, drag: 1.8, speed: 0.78, rough: 0.25 },
  gravel: { grip: 0.55, drag: 1.4, speed: 0.86, rough: 0.7 },
  tiles: { grip: 0.72, drag: 0.3, speed: 1, rough: 0 },
  water: { grip: 0.4, drag: 2.4, speed: 0.72, rough: 0.1 },
  sand: { grip: 0.72, drag: 2.8, speed: 0.68, rough: 0.3 },
  leaves: { grip: 0.46, drag: 1, speed: 0.92, rough: 0.1 },
  dust: { grip: 0.66, drag: 0.6, speed: 0.96, rough: 0 },
  earth: { grip: 0.88, drag: 0.9, speed: 0.93, rough: 0.2 },
  mud: { grip: 0.42, drag: 2.6, speed: 0.72, rough: 0.4 }
};

export interface Segment {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
  /** Part of something round on the road: a car glances off it instead of being turned along the track. */
  readonly round?: true;
  /** Centreline sample it belongs to. */
  readonly at?: number;
}

/** A run of samples to look at: the first one and how many. */
export type Window = readonly [number, number];

export interface CompiledTrack {
  readonly id: string;
  readonly width: number;
  /** Centreline samples. */
  readonly centre: readonly Vec2[];
  /** Unit tangents per sample (driving direction). */
  readonly tangent: readonly Vec2[];
  readonly left: readonly Vec2[];
  readonly right: readonly Vec2[];
  /** All wall segments (left polyline, right polyline, then the faces of the narrowings). */
  readonly walls: readonly Segment[];
  /** Gate segments from left to right wall; gate 0 is the start/finish line. */
  readonly gates: readonly Segment[];
  /** Centreline sample index of each gate. */
  readonly gateSample: readonly number[];
  /** Start position (behind gate 0) and heading as a unit vector. */
  readonly start: { readonly x: number; readonly y: number; readonly dx: number; readonly dy: number };
  readonly base: SurfaceId;
  readonly pads: readonly PadDef[];
  readonly surfaces: readonly { readonly surface: SurfaceId; readonly rect: readonly [number, number, number, number] }[];
  /** Outline of each narrowing: foot at the barrier, inner edge (two points), foot at the barrier. */
  readonly narrows: readonly (readonly [Vec2, Vec2, Vec2, Vec2])[];
  /** Ramps with the segment of their top edge (left → right, like a gate) and the driving direction there. */
  readonly ramps: readonly (RampDef & { readonly edge: Segment; readonly dir: Vec2 })[];
  readonly belts: readonly BeltDef[];
  /** Height of the road at each centreline sample, m (all 0 on a flat track). */
  readonly height: readonly number[];
  readonly hilly: boolean;
  readonly obstacles: readonly { readonly x: number; readonly y: number; readonly radius: number; readonly sample: number }[];
  /** The line computer drivers follow, per sample: the centreline, or on a makeshift track a smooth way round the obstacles. */
  readonly path: readonly Vec2[];
  readonly pace: number;
  /** Rise towards the left edge per sample, m per m (0 = level across). */
  readonly tilt: readonly number[];
  /** Per sample: is the left / right side open, and is there a road at all? */
  readonly openLeft: readonly boolean[];
  readonly openRight: readonly boolean[];
  readonly pit: readonly boolean[];
  /** Has the track any place where a car can come off it? */
  readonly risky: boolean;
  readonly floors: readonly (Stretch & { readonly surface: SurfaceId })[];
  /** By next gate: the part of a layered track a car can be on, and the walls there. Undefined: look everywhere. */
  readonly windows?: readonly { readonly samples: Window; readonly walls: readonly Segment[] }[];
  /** Axis-aligned bounds of the walls. */
  readonly bounds: { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number };
}

const catmull = (p0: number, p1: number, p2: number, p3: number, t: number): number => {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};

const at = <T>(list: readonly T[], i: number): T => list[((i % list.length) + list.length) % list.length] as T;

/** Corners of a regular octagon on the unit circle, counter-clockwise. */
const DIAGONAL = Math.SQRT1_2;
const OCTAGON: readonly Vec2[] = [[1, 0], [DIAGONAL, DIAGONAL], [0, 1], [-DIAGONAL, DIAGONAL], [-1, 0], [-DIAGONAL, -DIAGONAL], [0, -1], [DIAGONAL, -DIAGONAL]];

/** Room the driving line keeps to barriers and to obstacles, m (half a car, a computer driver's lane and a little air). */
const LINE_MARGIN = 0.4;
const OBSTACLE_MARGIN = 0.3;

/** Marks the samples of stretches. */
const inside = (stretches: readonly Stretch[], m: number): boolean[] => {
  const out = Array.from({ length: m }, () => false);
  for (const s of stretches) for (let i = s.from; i < s.to; i++) out[((i % m) + m) % m] = true;
  return out;
};

/** Bank per sample, each stretch easing in and out over a metre. */
const EASE = 10;
function tilts(banks: TrackDef['banks'], m: number): number[] {
  const out = Array.from({ length: m }, () => 0);
  for (const b of banks ?? [])
    for (let i = b.from; i < b.to; i++) {
      const t = Math.min(1, (i - b.from + 1) / EASE, (b.to - i) / EASE);
      out[((i % m) + m) % m] = b.tan * t * t * (3 - 2 * t);
    }
  return out;
}

/** Heights per sample from the profile's corner points (closed: the last one leads on to the first). */
function heights(profile: TrackDef['profile'], m: number): number[] {
  const out = Array.from({ length: m }, () => 0);
  profile?.forEach(([from, z], k) => {
    const [next, z1] = at(profile, k + 1);
    const long = (((next - from) % m) + m) % m || m;
    for (let i = 0; i < long; i++) out[(from + i) % m] = z + ((z1 - z) * i) / long;
  });
  return out;
}

/**
 * A driving line with gentle bends inside the road and past the obstacles on their wider side: sideways offsets are moved,
 * coarse steps first, to where the line bends least, and kept within their limits. The rounds are few on purpose: of the
 * schedules measured, this one gave the quickest laps (fully relaxed lines swing out too far).
 */
function drivingLine(centre: readonly Vec2[], tangent: readonly Vec2[], half: number, obstacles: readonly ObstacleDef[]): Vec2[] {
  const m = centre.length;
  const lo = centre.map(() => -(half - LINE_MARGIN));
  const hi = centre.map(() => half - LINE_MARGIN);
  for (const o of obstacles) {
    const keep = o.radius + OBSTACLE_MARGIN;
    centre.forEach((c, i) => {
      const [tx, ty] = tangent[i] as Vec2;
      const [cx, cy] = at(centre, o.sample);
      const [ox, oy] = at(tangent, o.sample);
      const dx = cx - oy * o.offset - c[0];
      const dy = cy + ox * o.offset - c[1];
      if (Math.abs(dx * tx + dy * ty) > keep || Math.abs(-dx * ty + dy * tx) > half) return;
      // Left of something that lies to the right, and the other way round.
      if (o.offset <= 0) lo[i] = Math.max(lo[i] as number, -dx * ty + dy * tx + keep);
      else hi[i] = Math.min(hi[i] as number, -dx * ty + dy * tx - keep);
    });
  }
  const off = centre.map((_, i) => Math.min(hi[i] as number, Math.max(lo[i] as number, 0)));
  const point = (i: number): Vec2 => {
    const k = ((i % m) + m) % m;
    const [c, t, o] = [centre[k] as Vec2, tangent[k] as Vec2, off[k] as number];
    return [c[0] - t[1] * o, c[1] + t[0] * o];
  };
  for (const [step, rounds] of [[12, 60], [6, 80], [3, 120], [1, 60]] as const)
    for (let r = 0; r < rounds; r++)
      for (let i = 0; i < m; i++) {
        const [a, b, c, d, p] = [point(i - 2 * step), point(i - step), point(i + step), point(i + 2 * step), point(i)];
        const [tx, ty] = tangent[i] as Vec2;
        const dx = (4 * (b[0] + c[0]) - a[0] - d[0]) / 6 - p[0];
        const dy = (4 * (b[1] + c[1]) - a[1] - d[1]) / 6 - p[1];
        off[i] = Math.min(hi[i] as number, Math.max(lo[i] as number, (off[i] as number) + 0.8 * (-dx * ty + dy * tx)));
      }
  return centre.map((_, i) => point(i));
}

export function compileTrack(def: TrackDef): CompiledTrack {
  const per = def.samplesPerSpan ?? 8;
  const n = def.points.length;
  const centre: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = at(def.points, i - 1);
    const p1 = at(def.points, i);
    const p2 = at(def.points, i + 1);
    const p3 = at(def.points, i + 2);
    for (let s = 0; s < per; s++) {
      const t = s / per;
      centre.push([catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)]);
    }
  }
  const m = centre.length;
  const half = def.width / 2;
  const tangent: Vec2[] = [];
  const left: Vec2[] = [];
  const right: Vec2[] = [];
  for (let i = 0; i < m; i++) {
    const a = at(centre, i - 1);
    const b = at(centre, i + 1);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    tangent.push([tx, ty]);
    const c = at(centre, i);
    // Left normal of the driving direction is (-ty, tx).
    left.push([c[0] - ty * half, c[1] + tx * half]);
    right.push([c[0] + ty * half, c[1] - tx * half]);
  }
  const openLeft = inside((def.open ?? []).filter((o) => o.side >= 0), m);
  const openRight = inside((def.open ?? []).filter((o) => o.side <= 0), m);
  const pit = inside(def.pits ?? [], m);
  const walls: Segment[] = [];
  for (const side of [left, right]) {
    const gone = side === left ? openLeft : openRight;
    for (let i = 0; i < m; i++) {
      if (gone[i]) continue;
      const a = at(side, i);
      const b = at(side, i + 1);
      walls.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], ...(def.layered ? { at: i } : {}) });
    }
  }
  // Narrowings taper at 45°, so a car that touches one slides along it instead of stopping dead.
  const narrows = (def.narrows ?? []).map((o) => {
    const c = at(centre, o.sample);
    const [tx, ty] = at(tangent, o.sample);
    const point = (along: number, off: number): Vec2 => [c[0] + tx * along - ty * off * o.side, c[1] + ty * along + tx * off * o.side];
    const a = o.length / 2;
    return [point(-a - o.depth, half), point(-a, half - o.depth), point(a, half - o.depth), point(a + o.depth, half)] as const;
  });
  for (const n4 of narrows) {
    for (let i = 0; i < 3; i++) {
      const a = n4[i] as Vec2;
      const b = n4[i + 1] as Vec2;
      walls.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1] });
    }
  }
  const ramps = (def.ramps ?? []).map((r) => {
    const l = at(left, r.sample);
    const e = at(right, r.sample);
    return { ...r, edge: { ax: l[0], ay: l[1], bx: e[0], by: e[1] }, dir: at(tangent, r.sample) };
  });
  const obstacles = (def.obstacles ?? []).map((o) => {
    const c = at(centre, o.sample);
    const [tx, ty] = at(tangent, o.sample);
    return { x: c[0] - ty * o.offset, y: c[1] + tx * o.offset, radius: o.radius, sample: o.sample };
  });
  for (const o of obstacles)
    OCTAGON.forEach((p, i) => {
      const q = at(OCTAGON, i + 1);
      walls.push({ ax: o.x + p[0] * o.radius, ay: o.y + p[1] * o.radius, bx: o.x + q[0] * o.radius, by: o.y + q[1] * o.radius, round: true, ...(def.layered ? { at: o.sample } : {}) });
    });
  const gateSample: number[] = [];
  const gates: Segment[] = [];
  for (let g = 0; g < def.gates; g++) {
    const i = Math.floor((g * m) / def.gates);
    gateSample.push(i);
    const l = at(left, i);
    const r = at(right, i);
    gates.push({ ax: l[0], ay: l[1], bx: r[0], by: r[1] });
  }
  // Around the stretch before the next gate: three gates back (room to be set back), one gate on.
  const windows = def.layered
    ? gateSample.map((_, g) => {
        const from = at(gateSample, g - 3);
        const count = (((at(gateSample, g + 1) - from) % m) + m) % m;
        return { samples: [from, count] as const, walls: walls.filter((w) => w.at === undefined || (((w.at - from) % m) + m) % m < count) };
      })
    : undefined;
  const c0 = at(centre, 0);
  const t0 = at(tangent, 0);
  const back = Math.min(0.5, half);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of [...left, ...right]) {
    minX = Math.min(minX, p[0]);
    minY = Math.min(minY, p[1]);
    maxX = Math.max(maxX, p[0]);
    maxY = Math.max(maxY, p[1]);
  }
  return {
    id: def.id,
    width: def.width,
    centre,
    tangent,
    left,
    right,
    walls,
    gates,
    gateSample,
    base: def.base ?? 'floor',
    pads: def.pads ?? [],
    surfaces: def.surfaces ?? [],
    narrows,
    ramps,
    belts: def.belts ?? [],
    height: heights(def.profile, m),
    hilly: def.profile !== undefined || (def.banks?.length ?? 0) > 0,
    obstacles,
    path: def.pace === undefined ? centre : drivingLine(centre, tangent, half, def.obstacles ?? []),
    pace: def.pace ?? 1,
    tilt: tilts(def.banks, m),
    openLeft,
    openRight,
    pit,
    risky: (def.open?.length ?? 0) + (def.pits?.length ?? 0) > 0,
    floors: def.floors ?? [],
    ...(windows ? { windows } : {}),
    start: { x: c0[0] - t0[0] * back, y: c0[1] - t0[1] * back, dx: t0[0], dy: t0[1] },
    bounds: { minX, minY, maxX, maxY }
  };
}

/** The part of the track a car can be on, by its next gate (undefined on a track without layers: all of it). */
export const windowOf = (track: CompiledTrack, nextGate: number): Window | undefined => track.windows?.[nextGate]?.samples;

/** The part of a layered track around a sample, for things that lie or fly there. */
export const windowAround = (track: CompiledTrack, sample: number | undefined): Window | undefined => (track.windows && sample !== undefined ? [sample - 40, 80] : undefined);

/** Index of the centreline sample nearest to (x, y), in the whole track or a part of it. */
export function nearestSample(track: CompiledTrack, x: number, y: number, part?: Window): number {
  let best = 0;
  let bestD = Infinity;
  if (part) {
    const m = track.centre.length;
    for (let k = 0; k < part[1]; k++) {
      const i = (((part[0] + k) % m) + m) % m;
      const c = track.centre[i] as Vec2;
      const d = (c[0] - x) ** 2 + (c[1] - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }
  track.centre.forEach((c, i) => {
    const d = (c[0] - x) ** 2 + (c[1] - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** The surface under (x, y): that of the stretch, else the last patch containing the point, else the track's base surface. */
export function surfaceAt(track: CompiledTrack, x: number, y: number, part?: Window): SurfaceId {
  if (track.floors?.length) {
    const i = nearestSample(track, x, y, part);
    const m = track.centre.length;
    const f = track.floors.find((s) => (i >= s.from && i < s.to) || i + m < s.to);
    if (f) return f.surface;
  }
  for (let i = track.surfaces.length - 1; i >= 0; i--) {
    const p = track.surfaces[i];
    if (p && x >= p.rect[0] && x <= p.rect[2] && y >= p.rect[1] && y <= p.rect[3]) return p.surface;
  }
  return track.base;
}

/** Where (x, y) lies along the centreline: between sample `i` and the next one, `f` of the way (0 … 1). */
function along(track: CompiledTrack, x: number, y: number, part?: Window): { readonly i: number; readonly f: number } {
  const past = (i: number): number => {
    const c = at(track.centre, i);
    const t = at(track.tangent, i);
    return (x - c[0]) * t[0] + (y - c[1]) * t[1];
  };
  const m = track.centre.length;
  const near = nearestSample(track, x, y, part);
  const i = past(near) < 0 ? (near + m - 1) % m : near;
  const u = Math.max(0, past(i));
  const v = Math.max(0, -past(i + 1));
  return { i, f: u + v > 0 ? u / (u + v) : 0 };
}

/** How far (x, y) lies to the left of the centreline, m, and the sample beside it. */
export function besideAt(track: CompiledTrack, x: number, y: number, part?: Window): { readonly i: number; readonly off: number } {
  const i = nearestSample(track, x, y, part);
  const [c, t] = [track.centre[i] as Vec2, track.tangent[i] as Vec2];
  return { i, off: -(x - c[0]) * t[1] + (y - c[1]) * t[0] };
}

/** What a bank adds to the road's height `off` metres left of the centreline: nothing at the lower edge. */
const bankAt = (tan: number, off: number, half: number): number => (tan === 0 ? 0 : Math.abs(tan) * (half + Math.max(-half, Math.min(half, off)) * Math.sign(tan)));

/** Height of the road at a sample, `off` metres left of the centreline. */
export const levelAt = (track: CompiledTrack, sample: number, off: number): number => at(track.height, sample) + bankAt(at(track.tilt, sample), off, track.width / 2);

/** Height of the road at (x, y), m: the profile between the two nearest cross-sections (jump ramps not included). */
export function heightAt(track: CompiledTrack, x: number, y: number, part?: Window): number {
  if (!track.hilly) return 0;
  const { i, f } = along(track, x, y, part);
  const a = at(track.height, i);
  const level = a + (at(track.height, i + 1) - a) * f;
  const tan = at(track.tilt, i) + (at(track.tilt, i + 1) - at(track.tilt, i)) * f;
  return tan === 0 ? level : level + bankAt(tan, besideAt(track, x, y, part).off, track.width / 2);
}

/** How steeply the road rises in the driving direction at (x, y) (0.2 = 20 cm per metre), and that direction. */
export function slopeAt(track: CompiledTrack, x: number, y: number, part?: Window): { readonly rise: number; readonly dir: Vec2; readonly tilt: number } {
  if (!track.hilly) return { rise: 0, dir: [0, 0], tilt: 0 };
  const { i } = along(track, x, y, part);
  const [a, b] = [at(track.centre, i), at(track.centre, i + 1)];
  return { rise: (at(track.height, i + 1) - at(track.height, i)) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1), dir: at(track.tangent, i), tilt: at(track.tilt, i) };
}

/** Height of a ramp at (x, y): it it rises evenly towards the top edge, elsewhere 0 (drawing only). */
export function groundHeight(track: CompiledTrack, x: number, y: number): number {
  for (const r of track.ramps) {
    const ex = (r.edge.ax + r.edge.bx) / 2;
    const ey = (r.edge.ay + r.edge.by) / 2;
    const along = (x - ex) * r.dir[0] + (y - ey) * r.dir[1];
    const across = Math.abs(-(x - ex) * r.dir[1] + (y - ey) * r.dir[0]);
    if (along <= 0 && along > -r.length && across <= track.width / 2) return r.height * (1 + along / r.length);
  }
  return 0;
}

/** Velocity of the ground at (x, y): that of the conveyor belt there, else still. */
export function groundVelocity(track: CompiledTrack, x: number, y: number): Vec2 {
  const b = track.belts.find((o) => x >= o.rect[0] && x <= o.rect[2] && y >= o.rect[1] && y <= o.rect[3]);
  return b ? b.v : [0, 0];
}
