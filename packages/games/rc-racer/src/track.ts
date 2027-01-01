/**
 * Track format (data) and its compilation into geometry the simulation uses: a closed centreline (control points,
 * Catmull-Rom spline) with a width; walls are the offset polylines, checkpoint gates are segments across the road.
 * Pure arithmetic only (no trigonometry), so a compiled track is identical on every engine.
 */
import type { PadDef } from './boosters';
import { groundAt, landAt, layRoads, plainGround, press, type Bed, type Dent, type Ground, type LandDef } from './land';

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
  /** Road width by place as (sample, metres), eased in between; elsewhere (and without it everywhere) `width`. */
  readonly widths?: readonly (readonly [number, number])[];
  /** Gutters (a bathtub, a half-pipe): the road curves up towards both edges, this steep half way out, metres per metre. */
  readonly bowls?: readonly (Stretch & { readonly tan: number })[];
  /** Running water and the like: the ground moves along the road (`v`, m/s; negative against the driving direction). */
  readonly flows?: readonly (Stretch & { readonly v: number })[];
  /** A hanging bridge: it leans to and fro by the race clock, up to `tan` metres per metre, once in `period` ticks. */
  readonly sways?: readonly SwayDef[];
  /** Loopings: the lane in is the right half of the road, the lane out the left one (`loops.ts`). */
  readonly loops?: readonly LoopDef[];
  /** Whirlpools and turntables: the ground turns about a point (`spin`, m/s at the rim, counter-clockwise) and draws inwards (`pull`, m/s). */
  readonly whirls?: readonly WhirlDef[];
  /** Things that move by the race clock: a toy train, a swinging load, a press. */
  readonly movers?: readonly MoverDef[];
  /** How far beside an open road a car can still drive (slowly) before it counts as lost, m. Default 1. */
  readonly verge?: number;
  /** The road crosses itself on the ground (a crossroads): no barriers there. Needs `layered`. */
  readonly crossing?: boolean;
  /**
   * The place has a lie of the land, `w` × `d` metres, and the road is laid into it (`land.ts`). `profile` then counts from the land, `banks`
   * lean the road, and a car can drive anywhere beside it.
   */
  readonly land?: LandDef & { readonly w: number; readonly d: number };
  /** What the ground is beside the road (default: `base`). */
  readonly off?: SurfaceId;
  /** Across the whole road: bumps (a hollow, if negative) of a length, m. */
  readonly humps?: readonly { readonly sample: number; readonly length: number; readonly height: number }[];
  /** Kickers: up to `height` over `up` metres, and down behind the sample within `down` metres. */
  readonly leaps?: readonly { readonly sample: number; readonly up: number; readonly height: number; readonly down: number }[];
  /** Washboard: waves across the road, `long` metres apart. */
  readonly ripples?: readonly (Stretch & { readonly high: number; readonly long: number })[];
  /** Potholes and bumps beside the middle of the road: reach, height (negative: a hole). */
  readonly dents?: readonly { readonly sample: number; readonly offset: number; readonly r: number; readonly high: number }[];
  /** The road leaves the ground here: a bridge, `arch` metres higher in its middle, or through these heights (share of its length, metres above the plain). */
  readonly bridges?: readonly (Stretch & { readonly arch?: number; readonly through?: readonly (readonly [number, number])[]; /** As high as `profile` says, above the plain. */ readonly own?: boolean })[];
  /** Nobody has levelled the ground here: a ditch to leap over, a ford. */
  readonly wild?: readonly Stretch[];
  /** Things beside the road no car drives through: round ones (x, y, radius) and walls or houses (corners of a rectangle). */
  readonly solids?: readonly (readonly [number, number, number])[];
  readonly blocks?: readonly (readonly [number, number, number, number])[];
  /** How high each of the blocks is above the land, m: nothing for a road that runs above it (a hay loft over the wall below). Without it they stop everybody. */
  readonly tops?: readonly number[];
  /** Whatever a slow car leans against, on the road as well, it slides along (places laid out since R33). */
  readonly slides?: true;
  /** Other ways round: complete tracks that leave this one and come back to it (`layTrack` makes them). */
  readonly ways?: readonly TrackDef[];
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
  /** Something springy instead of a ramp (a mattress): throws a car up at this speed, m/s, however slowly it comes. */
  readonly kick?: number;
  /** It throws only now and then: for the share `on` of every `period` ticks of the race clock (`phase` ticks ahead). */
  readonly every?: Beat;
}

export interface Beat {
  readonly period: number;
  readonly phase?: number;
  readonly on: number;
}

export interface WhirlDef {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly spin: number;
  readonly pull: number;
}

/**
 * Something that moves on a line of points by the race clock: round and round (`loop`) or to and fro, slower towards the
 * ends. It consists of round parts, each `back` metres behind the first. Cars bump into it and are pushed away.
 */
export interface MoverDef {
  readonly path: readonly Vec2[];
  readonly loop?: boolean;
  /** Ticks for one round (or once there and back), and the ticks it is ahead at the start. */
  readonly period: number;
  readonly phase?: number;
  readonly parts: readonly { readonly back: number; readonly radius: number }[];
  /** Height of the ground it moves on, m. */
  readonly z?: number;
  /** How high a swinging thing is at both ends of its way, m. */
  readonly swing?: number;
  /** A thing that comes down from above (a press): up at this height, m, and the share of the period it is down. */
  readonly press?: { readonly up: number; readonly down: number };
  /** Not solid: a car inside only drives on this surface (a jet of water). */
  readonly soft?: SurfaceId;
}

/** Part of the road between two centreline samples (`to` not included; may run over the start line). */
export interface Stretch {
  readonly from: number;
  readonly to: number;
}

/** A looping whose foot lies across the road at a centreline sample. */
export interface LoopDef {
  readonly sample: number;
  readonly radius: number;
}

export interface SwayDef extends Stretch {
  readonly tan: number;
  readonly period: number;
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
export type SurfaceId = 'floor' | 'carpet' | 'grass' | 'gravel' | 'tiles' | 'water' | 'sand' | 'leaves' | 'dust' | 'earth' | 'mud' | 'maize';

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
  mud: { grip: 0.42, drag: 2.6, speed: 0.72, rough: 0.4 },
  // Between the stalks: a car ploughs through, but no one gains by it.
  maize: { grip: 0.7, drag: 4, speed: 0.5, rough: 0.4 }
};

export interface Segment {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
  /** Part of something round on the road: a car glances off it instead of being turned along the track. */
  readonly round?: true;
  /** Part of the barrier between the lanes into and out of a loop. */
  readonly lane?: true;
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
  /** Half the road's width per sample, m. */
  readonly half: readonly number[];
  /** Curve of a gutter per sample (0 = none). */
  readonly bowl: readonly number[];
  readonly flow: readonly number[];
  readonly flowing: boolean;
  /** Computer drivers count the ground into their pace here (not on the earlier layouts, whose saved races must go on exactly). */
  readonly paced: boolean;
  readonly whirls: readonly WhirlDef[];
  readonly sways: readonly SwayDef[];
  /** Loopings: the middle of the road at the foot, the driving direction, and the width of a lane. */
  readonly loops: readonly (LoopDef & { readonly x: number; readonly y: number; readonly dir: Vec2; readonly lane: number })[];
  readonly movers: readonly MoverDef[];
  /** On the land: the obstacles and all trees, stones and posts beside the road (`sample` −1), for drivers to go round. */
  readonly stands?: CompiledTrack['obstacles'];
  /** On the land: the walls of sheds and houses, to be driven round. */
  readonly houses?: readonly Segment[];
  /** The ground of the place with the road in it; `raised`: samples where the road is a bridge above it. */
  readonly ground?: Ground;
  readonly raised?: readonly boolean[];
  readonly lean?: readonly number[];
  /** Potholes and bumps on bridges and decks (in the ground they are pressed into it). */
  readonly dents?: NonNullable<TrackDef['dents']>;
  /** The surface beside the road. */
  readonly off: SurfaceId;
  readonly verge: number;
  /** Per sample: does another way leave or join through this edge (so nothing stands there)? */
  readonly cutLeft: readonly boolean[];
  readonly cutRight: readonly boolean[];
  /** Other ways round: the track with that way in it, and from where to where it runs apart, on it and on this one. */
  readonly ways: readonly CompiledWay[];
  /** Has the track any place where a car can come off it? */
  readonly risky: boolean;
  /** See `TrackDef.slides`. */
  readonly slides?: boolean;
  readonly floors: readonly (Stretch & { readonly surface: SurfaceId })[];
  /** By next gate: the part of a layered track a car can be on, and the walls there. Undefined: look everywhere. */
  readonly windows?: readonly { readonly samples: Window; readonly walls: readonly Segment[] }[];
  /** Axis-aligned bounds of the walls. */
  readonly bounds: { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number };
}

export interface CompiledWay {
  readonly track: CompiledTrack;
  readonly from: number;
  readonly to: number;
  readonly leaves: number;
  readonly joins: number;
  /** Where its line leaves the ground of the road, on it: up to there a car can still be on the road. */
  readonly mouth: number;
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

/** How far before and behind the foot of a loop the two lanes are kept apart, in samples (0.1 m), and how much of it runs down the middle. */
export const LANES = 26;
const MIDDLE = 6;
/** From here on, behind the foot, computer drivers aim for the lane out. */
const OUT = 9;

/** The barrier between the lanes, m left of the centreline at `d` samples from the foot: from the left edge to the middle and on to the right edge. */
export const divider = (d: number, half: number): number => (Math.abs(d) <= MIDDLE ? 0 : (-Math.sign(d) * half * (Math.abs(d) - MIDDLE)) / (LANES - MIDDLE));

/** Which side of the divider a driver keeps to at `d` samples from the foot: 1 left of it, −1 right of it, 0 no loop near. */
export const laneAt = (d: number): 1 | -1 | 0 => (d < -LANES || d > LANES ? 0 : d < OUT ? -1 : 1);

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
function drivingLine(centre: readonly Vec2[], tangent: readonly Vec2[], half: readonly number[], obstacles: readonly ObstacleDef[], loops: readonly LoopDef[] = []): Vec2[] {
  const m = centre.length;
  const lo = half.map((h) => -(h - LINE_MARGIN));
  const hi = half.map((h) => h - LINE_MARGIN);
  for (const o of obstacles) {
    const keep = o.radius + OBSTACLE_MARGIN;
    centre.forEach((c, i) => {
      const [tx, ty] = tangent[i] as Vec2;
      const [cx, cy] = at(centre, o.sample);
      const [ox, oy] = at(tangent, o.sample);
      const dx = cx - oy * o.offset - c[0];
      const dy = cy + ox * o.offset - c[1];
      if (Math.abs(dx * tx + dy * ty) > keep || Math.abs(-dx * ty + dy * tx) > (half[i] as number)) return;
      // Left of something that lies to the right, and the other way round.
      if (o.offset <= 0) lo[i] = Math.max(lo[i] as number, -dx * ty + dy * tx + keep);
      else hi[i] = Math.min(hi[i] as number, -dx * ty + dy * tx - keep);
    });
  }
  // Into a loop on the right-hand lane, out of it on the left-hand one.
  for (const l of loops)
    for (let d = -LANES; d <= LANES; d++) {
      const i = (l.sample + d + m) % m;
      const line = divider(d, half[i] as number);
      if (laneAt(d) < 0) hi[i] = Math.min(hi[i] as number, line - LINE_MARGIN);
      else lo[i] = Math.max(lo[i] as number, line + LINE_MARGIN);
    }
  const off = centre.map((_, i) => Math.min(hi[i] as number, Math.max(lo[i] as number, 0)));
  // The line's points, kept beside the offsets: this runs a million times.
  const px = centre.map((c, i) => c[0] - (tangent[i] as Vec2)[1] * (off[i] as number));
  const py = centre.map((c, i) => c[1] + (tangent[i] as Vec2)[0] * (off[i] as number));
  for (const [step, rounds] of [[12, 60], [6, 80], [3, 120], [1, 60]] as const)
    for (let r = 0; r < rounds; r++)
      for (let i = 0; i < m; i++) {
        const [a, b, c, d] = [(i - 2 * step + 2 * m) % m, (i - step + m) % m, (i + step) % m, (i + 2 * step) % m];
        const [tx, ty] = tangent[i] as Vec2;
        const dx = (4 * ((px[b] as number) + (px[c] as number)) - (px[a] as number) - (px[d] as number)) / 6 - (px[i] as number);
        const dy = (4 * ((py[b] as number) + (py[c] as number)) - (py[a] as number) - (py[d] as number)) / 6 - (py[i] as number);
        const o = Math.min(hi[i] as number, Math.max(lo[i] as number, (off[i] as number) + 0.8 * (-dx * ty + dy * tx)));
        off[i] = o;
        px[i] = (centre[i] as Vec2)[0] - ty * o;
        py[i] = (centre[i] as Vec2)[1] + tx * o;
      }
  return centre.map((_, i): Vec2 => [px[i] as number, py[i] as number]);
}

/** Road width per sample: from place to place, slowly in and out. */
export function widthsOf(def: TrackDef, m: number): number[] {
  const list = def.widths;
  if (!list?.length) return Array.from({ length: m }, () => def.width);
  const out = Array.from({ length: m }, () => 0);
  list.forEach(([from, w], k) => {
    const [next, w1] = at(list, k + 1);
    const long = (((next - from) % m) + m) % m || m;
    for (let i = 0; i < long; i++) {
      const t = i / long;
      out[(from + i) % m] = w + (w1 - w) * t * t * (3 - 2 * t);
    }
  });
  return out;
}

export function compileTrack(def: TrackDef): CompiledTrack {
  const main = compileLine(def);
  const track = def.ways?.length || def.crossing ? withWays(main, def.ways ?? [], def.crossing) : main;
  return def.land ? onLand(track, def, def.land) : track;
}

/** So far beyond the verge things still count, m: for a car that comes down there. */
const NEAR = 3;
/** The ground takes its slope beside the road so far back into the land, m. */
const SOFT = 2.4;

/** Lays a track and its other ways into the land: from here on its heights are those of the ground. */
function onLand(track: CompiledTrack, def: TrackDef, land: NonNullable<TrackDef['land']>): CompiledTrack {
  const ground = plainGround(land, land.w, land.d);
  const lines = [{ t: track, d: def, from: 0, to: track.centre.length }, ...track.ways.map((w, k) => ({ t: w.track, d: (def.ways ?? [])[k] as TrackDef, from: w.from, to: w.to }))];
  layRoads(ground, lines.map(({ t, d, from, to }): Bed => {
    const wild = inside(d.wild ?? [], t.centre.length);
    return { centre: t.centre, tangent: t.tangent, half: t.half, height: t.height, lean: t.lean as readonly number[], soft: SOFT, laid: (i) => i >= from && i < to && !(t.raised as readonly boolean[])[i] && !wild[i] };
  }));
  press(ground, lines.flatMap(({ t, d, from, to }) =>
    (d.dents ?? []).filter((o) => o.sample >= from && o.sample < to).map((o): Dent => {
      const [c, q] = [at(t.centre, o.sample), at(t.tangent, o.sample)];
      return { x: c[0] - q[1] * o.offset, y: c[1] + q[0] * o.offset, r: o.r, high: o.high };
    })
  ));
  /** What stands on the land, each thing with its middle and reach. */
  const things: readonly { readonly x: number; readonly y: number; readonly r: number; readonly top?: number; readonly walls: readonly Segment[] }[] = [
    ...(def.solids ?? []).map(([x, y, r]) => ({ x, y, r, walls: OCTAGON.map((p, i): Segment => {
      const q = at(OCTAGON, i + 1);
      return { ax: x + p[0] * r, ay: y + p[1] * r, bx: x + q[0] * r, by: y + q[1] * r, round: true };
    }) })),
    ...(def.blocks ?? []).map(([x0, y0, x1, y1], i) => ({ ...(def.tops ? { top: def.tops[i] as number } : {}), x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: Math.hypot(x1 - x0, y1 - y0) / 2, walls: [{ ax: x0, ay: y0, bx: x1, by: y0 }, { ax: x1, ay: y0, bx: x1, by: y1 }, { ax: x1, ay: y1, bx: x0, by: y1 }, { ax: x0, ay: y1, bx: x0, by: y0 }] }))
  ];
  const walls = things.flatMap((o) => o.walls);
  // Of all that stands on the land only what a car can reach from its stretch of road counts there.
  const near = (t: CompiledTrack, [from, count]: Window) => {
    const reach = track.verge + NEAR;
    const spots = Array.from({ length: Math.ceil(count / 10) + 1 }, (_, k) => from + Math.min(count, k * 10)).map((i) => [at(t.centre, i), (at(t.half, i) as number) + reach] as const);
    return things.filter((o) => spots.some(([c, far]) => (c[0] - o.x) ** 2 + (c[1] - o.y) ** 2 < (far + o.r) ** 2) && !passesOver(t, o)).flatMap((o) => o.walls);
  };
  /** Does this road run above a thing where it comes nearest to it? */
  const passesOver = (t: CompiledTrack, { x, y, top }: (typeof things)[number]): boolean => {
    if (top === undefined) return false;
    const i = nearestSample(t, x, y);
    return (t.raised as readonly boolean[])[i] === true && (t.height[i] as number) > groundAt(ground, x, y).z + top - 0.05;
  };
  const stands = (def.solids ?? []).map(([x, y, radius]) => ({ x, y, radius, sample: -1 }));
  const set = (t: CompiledTrack): CompiledTrack => ({
    ...t,
    ground,
    stands: [...t.obstacles, ...stands],
    houses: walls.filter((w) => !w.round),
    height: t.height.map((z, i) => ((t.raised as readonly boolean[])[i] ? z : groundAt(ground, (t.centre[i] as Vec2)[0], (t.centre[i] as Vec2)[1]).z)),
    walls: [...t.walls, ...walls],
    ...(t.windows ? { windows: t.windows.map((w) => ({ ...w, walls: [...w.walls, ...near(t, w.samples)] })) } : {}),
    bounds: { minX: 0, minY: 0, maxX: land.w, maxY: land.d },
    risky: true,
    hilly: true
  });
  return { ...set(track), ways: track.ways.map((w) => ({ ...w, track: set(w.track) })) };
}

/** Steepest lean a road takes over from the land it runs along. */
const LEAN = 0.2;

/** Heights and lean of a road on the land, before it is laid in: the land along its line, smoothed, and what was built on it. */
function bedOf(def: TrackDef, land: LandDef, centre: readonly Vec2[], tangent: readonly Vec2[], half: readonly number[], rise: readonly number[], tilt: readonly number[]): { readonly height: number[]; readonly lean: number[]; readonly raised: boolean[] } {
  const m = centre.length;
  const smooth = (list: readonly number[], r: number): number[] => {
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += at(list, k);
    return list.map((_, i) => {
      const mean = sum / (2 * r + 1);
      sum += at(list, i + r + 1) - at(list, i - r);
      return mean;
    });
  };
  const side = (i: number, s: number) => {
    const [c, t, h] = [centre[i] as Vec2, tangent[i] as Vec2, half[i] as number];
    return landAt(land, c[0] - t[1] * h * s, c[1] + t[0] * h * s);
  };
  const line = smooth(smooth(centre.map((c, i) => (landAt(land, c[0], c[1]) * 2 + side(i, 1) + side(i, -1)) / 4), 5), 5);
  const lean = smooth(centre.map((_, i) => Math.max(-LEAN, Math.min(LEAN, (side(i, 1) - side(i, -1)) / (2 * (half[i] as number))))), 8).map((v, i) => v + (tilt[i] as number));
  const built = smooth(rise, 4);
  const extra = centre.map(() => 0);
  const add = (i: number, z: number) => {
    const k = ((i % m) + m) % m;
    extra[k] = (extra[k] as number) + z;
  };
  for (const h of def.humps ?? []) {
    const r = Math.round(h.length * 5);
    for (let k = -r; k <= r; k++) add(h.sample + k, h.height * (1 - (k / r) ** 2) ** 2);
  }
  for (const l of def.leaps ?? []) {
    const [up, down] = [Math.round(l.up * 10), Math.max(1, Math.round(l.down * 10))];
    for (let k = -up; k <= down; k++) {
      const u = k <= 0 ? 1 + k / up : 1 - k / down;
      // Steepest at the lip, so that it throws: up like a skier's jump, down in a slope.
      add(l.sample + k, l.height * (k <= 0 ? u ** 2.2 : u * u * (3 - 2 * u)));
    }
  }
  for (const r of def.ripples ?? [])
    for (let i = r.from; i < r.to; i++) {
      const edge = Math.min(1, (i - r.from) / 8, (r.to - i) / 8);
      const u = ((i - r.from) / (r.long * 10)) % 1;
      add(i, r.high * edge * 16 * u * u * (1 - u) * (1 - u));
    }
  const height = line.map((z, i) => z + (built[i] as number) + (extra[i] as number));
  const raised = inside(def.bridges ?? [], m);
  for (const b of def.bridges ?? []) {
    if (b.own) {
      for (let i = b.from; i < b.to; i++) [height[i % m], lean[i % m]] = [(rise[i % m] as number) + (extra[i % m] as number), 0];
      continue;
    }
    const [z0, z1] = [at(height, b.from - 1), at(height, b.to)];
    const long = b.to - b.from + 1;
    const marks = [[0, z0], ...(b.through ?? []), [1, z1]] as const;
    const even = Array.from({ length: long + 1 }, (_, k) => {
      const f = k / long;
      const next = marks.findIndex(([g]) => g > f);
      const j = next < 0 ? marks.length - 2 : Math.max(0, next - 1);
      const [p, q] = [marks[j] as readonly [number, number], (marks[j + 1] ?? marks[j]) as readonly [number, number]];
      return p[1] + ((q[1] - p[1]) * (f - p[0])) / (q[0] - p[0] || 1) + (b.arch ?? 0) * 4 * f * (1 - f);
    });
    for (let i = b.from; i < b.to; i++) {
      // Rounded where it bends, but never beyond its ends.
      const k = i - b.from + 1;
      const r = b.through ? Math.min(9, k, long - k) : 0;
      let sum = 0;
      for (let d = -r; d <= r; d++) sum += even[k + d] as number;
      height[i % m] = sum / (2 * r + 1) + (extra[i % m] as number);
      lean[i % m] = 0;
    }
  }
  return { height, lean, raised };
}

/** One closed line of road. `gateAt`: the gates of the track it is another way of. */
function compileLine(def: TrackDef, gateAt?: (own: { readonly centre: readonly Vec2[] }) => readonly number[]): CompiledTrack {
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
  const half = widthsOf(def, m).map((w) => w / 2);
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
    const h = half[i] as number;
    left.push([c[0] - ty * h, c[1] + tx * h]);
    right.push([c[0] + ty * h, c[1] - tx * h]);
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
    const h = at(half, o.sample);
    return [point(-a - o.depth, h), point(-a, h - o.depth), point(a, h - o.depth), point(a + o.depth, h)] as const;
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
  const loops = (def.loops ?? []).map((l) => ({ ...l, x: at(centre, l.sample)[0], y: at(centre, l.sample)[1], dir: at(tangent, l.sample), lane: at(half, l.sample) }));
  // The barrier that leads everybody into the loop, and out of it on the other side.
  for (const l of loops)
    for (let d = -LANES; d < LANES; d++) {
      const point = (k: number): Vec2 => {
        const [c, t] = [at(centre, l.sample + k), at(tangent, l.sample + k)];
        const off = divider(k, at(half, l.sample + k));
        return [c[0] - t[1] * off, c[1] + t[0] * off];
      };
      const [a, b] = [point(d), point(d + 1)];
      walls.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], lane: true, ...(def.layered ? { at: (l.sample + d + m) % m } : {}) });
    }
  const gateSample = gateAt ? gateAt({ centre }) : Array.from({ length: def.gates }, (_, g) => Math.floor((g * m) / def.gates));
  const gates: Segment[] = [];
  for (const i of gateSample) {
    const [l, r, t] = [at(left, i), at(right, i), at(tangent, i)];
    // Where a wide verge can be driven on, the gate reaches over it.
    const wide = def.verge ?? 0;
    const [u, v] = [openLeft[i] ? wide : 0, openRight[i] ? wide : 0];
    gates.push({ ax: l[0] - t[1] * u, ay: l[1] + t[0] * u, bx: r[0] + t[1] * v, by: r[1] - t[0] * v });
  }
  // Around the stretch before the next gate: three gates back (room to be set back), one gate on.
  const windows = def.layered ? windowsOf(gateSample, walls, m) : undefined;
  const rise = heights(def.profile, m);
  const tilt = tilts(def.banks, m);
  const bed = def.land ? bedOf(def, def.land, centre, tangent, half, rise, tilt) : undefined;
  const c0 = at(centre, 0);
  const t0 = at(tangent, 0);
  const back = Math.min(0.5, half[0] as number);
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
    height: bed?.height ?? rise,
    ...(bed ? { raised: bed.raised, lean: bed.lean, dents: (def.dents ?? []).filter((d) => bed.raised[d.sample]) } : {}),
    off: def.off ?? def.base ?? 'floor',
    hilly: def.land !== undefined || def.profile !== undefined || (def.banks?.length ?? 0) > 0 || (def.bowls?.length ?? 0) > 0,
    obstacles,
    path: def.pace === undefined ? centre : drivingLine(centre, tangent, half, def.obstacles ?? [], loops),
    pace: def.pace ?? 1,
    tilt: bed ? tilt.map(() => 0) : tilt,
    openLeft,
    openRight,
    pit,
    half,
    bowl: tilts(def.bowls, m),
    flow: tilts((def.flows ?? []).map((f) => ({ ...f, tan: f.v })), m),
    flowing: (def.flows?.length ?? 0) > 0,
    paced: def.widths !== undefined,
    whirls: def.whirls ?? [],
    sways: def.sways ?? [],
    loops,
    movers: def.movers ?? [],
    verge: def.verge ?? 1,
    cutLeft: centre.map(() => false),
    cutRight: centre.map(() => false),
    ways: [],
    risky: (def.open?.length ?? 0) + (def.pits?.length ?? 0) > 0,
    slides: def.slides === true,
    floors: def.floors ?? [],
    ...(windows ? { windows } : {}),
    start: { x: c0[0] - t0[0] * back, y: c0[1] - t0[1] * back, dx: t0[0], dy: t0[1] },
    bounds: { minX, minY, maxX, maxY }
  };
}

/** Around the stretch before each gate: three gates back (room to be set back), one gate on. */
const windowsOf = (gateSample: readonly number[], walls: readonly Segment[], m: number): NonNullable<CompiledTrack['windows']> =>
  gateSample.map((_, g) => {
    const from = at(gateSample, g - 3);
    const count = (((at(gateSample, g + 1) - from) % m) + m) % m;
    return { samples: [from, count] as const, walls: walls.filter((w) => w.at === undefined || (((w.at - from) % m) + m) % m < count) };
  });

/** Where the road has the thing that stands (nearly) at this spot. */
const spotOf = (main: CompiledTrack, o: CompiledTrack['obstacles'][number]): Partial<{ x: number; y: number }> => {
  const same = main.obstacles.find((p) => p.radius === o.radius && Math.hypot(p.x - o.x, p.y - o.y) < 0.15);
  return same ? { x: same.x, y: same.y } : {};
};

/** Another way belongs to the road it left while its centreline runs at most this far beside the road's, m. */
const SAME = 0.04;

/** Scales a sample from one line to another that share the part before `a0`/`b0` and the part behind `a1`/`b1`. */
const carry = (s: number, [a0, a1, an]: readonly [number, number, number], [b0, b1, bn]: readonly [number, number, number]): number =>
  Math.round(s <= a0 ? (s * b0) / a0 : s >= a1 ? b1 + ((s - a1) * (bn - b1)) / (an - a1) : b0 + ((s - a0) * (b1 - b0)) / (a1 - a0));

/**
 * Joins a track and its other ways: where two of them share the ground, the barriers in between are taken away, and all of
 * them get the same barriers. Gates keep their numbers on every way, so a lap counts the same.
 */
function withWays(main: CompiledTrack, defs: readonly TrackDef[], crossing = false): CompiledTrack {
  const m = main.centre.length;
  /** The nearest sample of the road, and how far beside its line a point lies. */
  const near = ([x, y]: Vec2): readonly [number, number] => {
    const { i, off } = besideAt(main, x, y);
    const [c, t] = [main.centre[i] as Vec2, main.tangent[i] as Vec2];
    return [i, Math.abs((x - c[0]) * t[0] + (y - c[1]) * t[1]) > 0.1 ? Infinity : Math.abs(off)];
  };
  const lines = defs.map((def) => {
    let from = 0;
    let to = 0;
    let leaves = 0;
    let joins = 0;
    const track = compileLine(def, ({ centre }) => {
      const off = centre.map((c) => near(c)[1] > SAME);
      from = off.indexOf(true);
      to = off.lastIndexOf(true) + 1;
      if (from < 1 || to >= centre.length) throw new Error(`${def.id}: another way must leave and join after the start`);
      leaves = near(centre[from - 1] as Vec2)[0] + 1;
      joins = near(centre[to] as Vec2)[0];
      return main.gateSample.map((s) => carry(s, [leaves, joins, m], [from, to, centre.length]));
    });
    // Never beyond its middle: the other end lies on the road again.
    let mouth = from;
    const middle = Math.floor((from + to) / 2);
    const beside = (p: Vec2) => {
      const { i, off } = besideAt(main, p[0], p[1], [leaves - 30, joins - leaves + 60]);
      return Math.abs(off) > (main.half[i] as number);
    };
    while (mouth < middle && !beside(track.centre[mouth] as Vec2)) mouth++;
    return { track, from, to, leaves, joins, mouth };
  });
  /** Does an edge point of one road lie on another at the same height? */
  const covered = (p: Vec2, z: number, t: CompiledTrack, from: number, to: number, not?: number): boolean => {
    for (let i = from; i < to; i++) {
      // On its own road only another stretch of it counts.
      if (not !== undefined && Math.min((((i - not) % m) + m) % m, (((not - i) % m) + m) % m) < 60) continue;
      const c = t.centre[i] as Vec2;
      const h = t.half[i] as number;
      const dx = p[0] - c[0];
      const dy = p[1] - c[1];
      if (dx * dx + dy * dy > h * h + 0.01) continue;
      const d = t.tangent[i] as Vec2;
      if (Math.abs(dx * d[0] + dy * d[1]) < 0.08 && Math.abs(-dx * d[1] + dy * d[0]) < h - 0.02 && Math.abs((t.height[i] as number) - z) < 0.3) return true;
    }
    return false;
  };
  const open = [main, ...lines.map((l) => l.track)].map((t, k) => {
    const line = lines[k - 1];
    return [t.left, t.right].map((side) =>
      side.map((p, i) => {
        // Of another way only the part that runs apart has edges of its own.
        if (line && (i < line.from || i >= line.to)) return true;
        const z = t.height[i] as number;
        if (crossing && !line && covered(p, z, main, 0, m, i)) return true;
        return lines.some((l, j) => j !== k - 1 && covered(p, z, l.track, l.from, l.to)) || (line !== undefined && covered(p, z, main, Math.max(0, line.leaves - 30), Math.min(m, line.joins + 30)));
      })
    ) as [boolean[], boolean[]];
  });
  /** The barriers of a road without the cut ones, their samples counted on the main road, with their road and height. */
  const all: (Segment & { readonly k: number; readonly z: number })[] = [];
  [main, ...lines.map((l) => l.track)].forEach((t, k) => {
    const line = lines[k - 1];
    const n = t.centre.length;
    const own = (i: number) => (line ? carry(i, [line.from, line.to, n], [line.leaves, line.joins, m]) : i);
    const [cl, cr] = open[k] as [boolean[], boolean[]];
    ([[t.left, cl, t.openLeft], [t.right, cr, t.openRight]] as const).forEach(([side, cut, free]) =>
      side.forEach((a, i) => {
        if (cut[i] || cut[(i + 1) % n] || free[i]) return;
        const b = at(side, i + 1);
        all.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], at: own(i), k, z: t.height[i] as number });
      })
    );
    // The barrier at a loop is on the shared road: once is enough.
    if (!line) for (const w of t.walls) if (w.lane) all.push({ ...w, at: w.at ?? 0, k, z: t.height[w.at ?? 0] as number });
    for (const w of t.walls) if (w.round && (!line || (w.at !== undefined && w.at >= line.from && w.at < line.to))) all.push({ ...w, at: own(w.at ?? 0), k, z: t.height[w.at ?? 0] as number });
  });
  const dress = (t: CompiledTrack, k: number): CompiledTrack => {
    const line = lines[k - 1];
    // The same barriers, their samples counted on this way.
    const n = t.centre.length;
    const walls = all.flatMap(({ k: of, z, ...w }) => {
      if (of !== k) {
        // Barriers of another road above or below this one stand in nobody's way here.
        const i = nearestSample(t, (w.ax + w.bx) / 2, (w.ay + w.by) / 2);
        if (Math.abs((t.height[i] as number) - z) >= 0.3) return [];
      }
      return [line ? { ...w, at: carry(w.at as number, [line.leaves, line.joins, m], [line.from, line.to, n]) } : w];
    });
    const [cutLeft, cutRight] = open[k] as [boolean[], boolean[]];
    // Things that stand on the shared part stand where the road has them: laid out anew they can be some centimetres off.
    const obstacles = line ? t.obstacles.map((o) => ({ ...o, ...spotOf(main, o) })) : t.obstacles;
    return { ...t, walls, obstacles, cutLeft, cutRight, ...(t.windows ? { windows: windowsOf(t.gateSample, walls, n) } : {}) };
  };
  const tracks = lines.map((l, k) => dress(l.track, k + 1));
  const b = [main, ...tracks].map((t) => t.bounds);
  return {
    ...dress(main, 0),
    // Where ways part, a car can always end up beside its own.
    risky: true,
    hilly: main.hilly || tracks.some((t) => t.hilly),
    ways: lines.map((l, k) => ({ ...l, track: { ...(tracks[k] as CompiledTrack), risky: true, hilly: main.hilly || (tracks[k] as CompiledTrack).hilly } })),
    bounds: { minX: Math.min(...b.map((o) => o.minX)), minY: Math.min(...b.map((o) => o.minY)), maxX: Math.max(...b.map((o) => o.maxX)), maxY: Math.max(...b.map((o) => o.maxY)) }
  };
}

/** The track a car sees: the one with the way it is on (`way` 0 or undefined: the road itself). */
export const trackOn = (track: CompiledTrack, way: number | undefined): CompiledTrack => (way ? (track.ways[way - 1]?.track ?? track) : track);

/**
 * Which way a car is on after a move: it stays on its own while it is on that road, and changes when it leaves it onto
 * another. Where a way has come back to the road, it is the road again.
 */
export function wayAt(track: CompiledTrack, way: number, x: number, y: number, nextGate: number): number {
  const over = (t: CompiledTrack) => {
    const { i, off } = besideAt(t, x, y, windowOf(t, nextGate));
    return { i, by: Math.abs(off) - (t.half[i] as number) };
  };
  if (way) {
    const w = track.ways[way - 1];
    if (!w) return 0;
    const here = over(w.track);
    if (here.i < w.from || here.i >= w.to) return 0;
    // Beside its own it belongs to the road it is nearer to: on a lawn one can leave either anywhere.
    return here.by > 0 && over(track).by < here.by ? 0 : way;
  }
  if (!track.ways.length || over(track).by <= 0) return 0;
  return (
    1 +
    track.ways.findIndex((w) => {
      const there = over(w.track);
      return there.by <= 0 && there.i >= w.from && there.i < w.to;
    })
  );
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

/** The surface of the road at a sample: that of its stretch, else the track's own. */
export function surfaceOf(track: CompiledTrack, i: number): SurfaceId {
  const m = track.centre.length;
  return track.floors.find((s) => (i >= s.from && i < s.to) || i + m < s.to)?.surface ?? track.base;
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
/** The same for a gutter: nothing in the middle, as steep as `tan` half way out, twice that at the edge. */
const bowlAt = (tan: number, off: number, half: number): number => (tan === 0 ? 0 : (tan * Math.min(half, Math.abs(off)) ** 2) / half);

/** What potholes and bumps on a deck add to its height. */
function dentAt(track: CompiledTrack, sample: number, off: number): number {
  let z = 0;
  for (const d of track.dents ?? []) {
    const e = (((sample - d.sample) * 0.1) ** 2 + (off - d.offset) ** 2) / (d.r * d.r);
    if (e < 1) z += d.high * (1 - e) ** 2;
  }
  return z;
}

/** Does the road lie in the ground at a sample (and is not a bridge over it)? */
export const laid = (track: CompiledTrack, sample: number): boolean => track.ground !== undefined && !at(track.raised as readonly boolean[], sample);

/** Height of the road at a sample, `off` metres left of the centreline. */
export function levelAt(track: CompiledTrack, sample: number, off: number): number {
  if (track.ground && laid(track, sample)) {
    const [c, t] = [at(track.centre, sample), at(track.tangent, sample)];
    return groundAt(track.ground, c[0] - t[1] * off, c[1] + t[0] * off).z;
  }
  return shapeAt(track, sample, off);
}
const shapeAt = (track: CompiledTrack, sample: number, off: number): number => dentAt(track, sample, off) + at(track.height, sample) + bankAt(at(track.tilt, sample), off, at(track.half, sample)) + bowlAt(at(track.bowl, sample), off, at(track.half, sample));

/** Height of the road at (x, y), m: the profile between the two nearest cross-sections (jump ramps not included). */
export function heightAt(track: CompiledTrack, x: number, y: number, part?: Window): number {
  if (!track.hilly) return 0;
  const { i, f } = along(track, x, y, part);
  if (track.ground && laid(track, i)) return groundAt(track.ground, x, y).z;
  const a = at(track.height, i);
  const level = a + (at(track.height, i + 1) - a) * f;
  const mix = (list: readonly number[]) => at(list, i) + (at(list, i + 1) - at(list, i)) * f;
  const [tan, bowl] = [mix(track.tilt), mix(track.bowl)];
  if (tan === 0 && bowl === 0 && !track.dents?.length) return level;
  const { off } = besideAt(track, x, y, part);
  return level + dentAt(track, i + f, off) + bankAt(tan, off, mix(track.half)) + bowlAt(bowl, off, mix(track.half));
}

/** Height of the road's middle beside (x, y), even between the samples: what the ground next to an open road rises with. */
export function middleAt(track: CompiledTrack, x: number, y: number, part?: Window): number {
  if (track.ground) return groundAt(track.ground, x, y).z;
  const { i, f } = along(track, x, y, part);
  const a = at(track.height, i);
  return a + (at(track.height, i + 1) - a) * f;
}

/** How steeply a gutter rises towards the left where a car is. */
function across(track: CompiledTrack, i: number, x: number, y: number): number {
  const bowl = at(track.bowl, i);
  if (bowl === 0) return 0;
  const [c, t, h] = [at(track.centre, i), at(track.tangent, i), at(track.half, i)];
  return (2 * bowl * Math.max(-h, Math.min(h, -(x - c[0]) * t[1] + (y - c[1]) * t[0]))) / h;
}

/** How far a hanging bridge leans to the left at a sample at a moment of the race clock (ticks): the most in its middle, nothing where it is tied. */
export function swayAt(track: CompiledTrack, sample: number, tick: number): number {
  const s = track.sways.find((o) => sample >= o.from && sample < o.to);
  if (!s) return 0;
  const f = (sample - s.from) / (s.to - s.from);
  return s.tan * 4 * f * (1 - f) * Math.sin((2 * Math.PI * tick) / s.period);
}

/** How steeply the road rises in the driving direction at (x, y) (0.2 = 20 cm per metre), and that direction. */
export function slopeAt(track: CompiledTrack, x: number, y: number, part?: Window): { readonly rise: number; readonly dir: Vec2; readonly tilt: number } {
  if (!track.hilly) return { rise: 0, dir: [0, 0], tilt: 0 };
  const { i } = along(track, x, y, part);
  const [a, b] = [at(track.centre, i), at(track.centre, i + 1)];
  return { rise: (at(track.height, i + 1) - at(track.height, i)) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1), dir: at(track.tangent, i), tilt: at(track.tilt, i) + across(track, i, x, y) };
}

/** Height of a ramp at (x, y): it it rises evenly towards the top edge, elsewhere 0 (drawing only). */
export function groundHeight(track: CompiledTrack, x: number, y: number): number {
  for (const r of track.ramps) {
    const ex = (r.edge.ax + r.edge.bx) / 2;
    const ey = (r.edge.ay + r.edge.by) / 2;
    const along = (x - ex) * r.dir[0] + (y - ey) * r.dir[1];
    const across = Math.abs(-(x - ex) * r.dir[1] + (y - ey) * r.dir[0]);
    if (along <= 0 && along > -r.length && across <= track.width / 2 && !r.kick) return r.height * (1 + along / r.length);
  }
  return 0;
}

/** Velocity of the ground at (x, y): that of the conveyor belt, the running water or the whirl there, else still. */
export function groundVelocity(track: CompiledTrack, x: number, y: number, part?: Window): Vec2 {
  const b = track.belts.find((o) => x >= o.rect[0] && x <= o.rect[2] && y >= o.rect[1] && y <= o.rect[3]);
  if (b) return b.v;
  if (!track.flowing && !track.whirls.length) return [0, 0];
  let [vx, vy] = [0, 0];
  if (track.flowing) {
    const i = nearestSample(track, x, y, part);
    const [v, t] = [track.flow[i] as number, track.tangent[i] as Vec2];
    [vx, vy] = [t[0] * v, t[1] * v];
  }
  for (const w of track.whirls) {
    const [dx, dy] = [x - w.x, y - w.y];
    const d = Math.hypot(dx, dy);
    if (d >= w.r || d < 1e-6) continue;
    // Strongest a third of the way in, gone at the rim.
    const f = Math.min(1, (d / w.r) * 3, (1 - d / w.r) * 1.5);
    vx += ((-dy * w.spin - dx * w.pull) / d) * f;
    vy += ((dx * w.spin - dy * w.pull) / d) * f;
  }
  return [vx, vy];
}
