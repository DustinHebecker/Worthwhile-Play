/**
 * Lays a track from a drawing: corners with radii, and everything on it at places given as points of the plan (or as metres
 * from the start, where the road passes the same point twice). The result is plain track data; points are rounded to
 * millimetres, so it is the same on every engine.
 */
import type { PadDef } from './boosters';
import type { Beat, SurfaceId, TrackDef, Vec2 } from './track';

/** A place on the road: the point of the centreline nearest to (x, y), or metres from the start line. */
export type Pos = number | Vec2;
type Kind = PadDef['kind'];

/** What lies along a road, at places on it. */
interface Features {
  /** Width of the road at places, eased in between (default: `width` everywhere). */
  readonly widths?: readonly (readonly [Pos, number])[];
  /** Height of the road at places, even slopes in between; the same place twice is a step. */
  readonly heights?: readonly (readonly [Pos, number])[];
  readonly open?: readonly (readonly [Pos, Pos, 1 | -1 | 0])[];
  readonly pits?: readonly (readonly [Pos, Pos])[];
  readonly banks?: readonly (readonly [Pos, Pos, number])[];
  readonly floors?: readonly (readonly [Pos, Pos, SurfaceId])[];
  /** Gutters with the slope half way out. */
  readonly bowls?: readonly (readonly [Pos, Pos, number])[];
  /** Running water: speed along the road, m/s. */
  readonly flows?: readonly (readonly [Pos, Pos, number])[];
  /** Hanging bridges: how far they lean, and in how many ticks to and fro. */
  readonly sways?: readonly (readonly [Pos, Pos, number, number])[];
  /** Loopings: place of the foot, radius. */
  readonly loops?: readonly (readonly [Pos, number])[];
  /** Place, length, height. */
  readonly ramps?: readonly (readonly [Pos, number, number])[];
  /** Places that throw a car up at a speed, m/s, always or in a beat. */
  readonly kicks?: readonly (readonly [Pos, number, Beat?])[];
  readonly obstacles?: readonly (readonly [Pos, number, number])[];
  /** On the land: bumps across the road (place, length, height), kickers (place of the lip, run-up, height, slope behind it). */
  readonly humps?: readonly (readonly [Pos, number, number])[];
  readonly leaps?: readonly (readonly [Pos, number, number, number])[];
  /** Washboard: how high, and how far apart its waves are. */
  readonly ripples?: readonly (readonly [Pos, Pos, number, number])[];
  /** Potholes and bumps: place, offset to the left, reach, height (negative: a hole). */
  readonly dents?: readonly (readonly [Pos, number, number, number])[];
  /** Bridges with how far they arch, and stretches nobody has levelled. */
  readonly bridges?: readonly (readonly [Pos, Pos, number | 'heights' | readonly (readonly [number, number])[]])[];
  readonly wild?: readonly (readonly [Pos, Pos])[];
}

/** Another way round: these corners instead of the track's corners `instead[0]` … `instead[1]`, and what lies on it. */
export interface WayPlan extends Features {
  readonly instead: readonly [number, number];
  readonly corners: Plan['corners'];
}

export interface Plan extends Features, Pick<TrackDef, 'id' | 'width' | 'gates' | 'base' | 'pace' | 'layered' | 'surfaces' | 'belts' | 'whirls' | 'movers' | 'verge' | 'crossing' | 'land' | 'off' | 'solids' | 'blocks'> {
  /** The line swings freely past the corners (their radius does not count), as paths do, instead of straights and arcs. */
  readonly free?: boolean;
  /** Corner points in driving order with the radius of the bend there. */
  readonly corners: readonly (readonly [number, number, number])[];
  readonly start: Vec2;
  readonly ways?: readonly WayPlan[];
  /** Rows of three pads: place, boosters from left to right. */
  readonly pads: readonly (readonly [Pos, Kind, Kind, Kind])[];
}

/** Metres between the points that are kept; the compiled track has four samples for each. */
const STEP = 0.4;
const PER = 4;

/** The line through the corners: straights and arcs, a point every centimetre. */
export function outline(corners: Plan['corners']): Vec2[] {
  const n = corners.length;
  /** How far each bend reaches along its two sides, and how long the side to the next corner is. */
  const cuts: [number, number][] = [];
  const arcs = corners.map((c, i) => {
    const [x, y, r] = c;
    const [px, py] = corners[(i + n - 1) % n] as Plan['corners'][number];
    const [qx, qy] = corners[(i + 1) % n] as Plan['corners'][number];
    const la = Math.hypot(px - x, py - y);
    const lb = Math.hypot(qx - x, qy - y);
    const a = [(px - x) / la, (py - y) / la] as const;
    const b = [(qx - x) / lb, (qy - y) / lb] as const;
    // A corner on a straight line bends nothing.
    if (Math.abs(a[0] * b[1] - a[1] * b[0]) < 1e-9) {
      cuts.push([0, lb]);
      return [[x, y] as Vec2];
    }
    const angle = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])));
    const cut = r / Math.tan(angle / 2);
    if (cut > Math.min(la, lb)) throw new Error(`corner ${i}: radius ${r} does not fit`);
    cuts.push([cut, lb]);
    const mid = [a[0] + b[0], a[1] + b[1]] as const;
    const lm = Math.hypot(mid[0], mid[1]);
    const d = r / Math.sin(angle / 2);
    const centre = [x + (mid[0] / lm) * d, y + (mid[1] / lm) * d] as const;
    const from = Math.atan2(y + a[1] * cut - centre[1], x + a[0] * cut - centre[0]);
    let turn = Math.atan2(y + b[1] * cut - centre[1], x + b[0] * cut - centre[0]) - from;
    turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
    const k = Math.max(2, Math.ceil((Math.abs(turn) * r) / 0.01));
    return Array.from({ length: k + 1 }, (_, j): Vec2 => [centre[0] + r * Math.cos(from + (turn * j) / k), centre[1] + r * Math.sin(from + (turn * j) / k)]);
  });
  cuts.forEach(([cut, side], i) => {
    if (cut + (cuts[(i + 1) % n] as [number, number])[0] > side + 1e-9) throw new Error(`corners ${i} and ${(i + 1) % n}: the radius of both does not fit`);
  });
  return arcs.flatMap((arc, i) => {
    const p = arc[arc.length - 1] as Vec2;
    const q = (arcs[(i + 1) % n] as Vec2[])[0] as Vec2;
    const k = Math.max(1, Math.floor(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.01));
    return [...arc, ...Array.from({ length: k - 1 }, (_, j): Vec2 => [p[0] + ((q[0] - p[0]) * (j + 1)) / k, p[1] + ((q[1] - p[1]) * (j + 1)) / k])];
  });
}

/**
 * A line that swings past the corners without a straight or an arc (a cubic B-spline): its bend changes as evenly as a walker's path.
 * Points a centimetre apart.
 */
export function swing(corners: Plan['corners']): Vec2[] {
  const n = corners.length;
  const c = (i: number) => corners[((i % n) + n) % n] as Plan['corners'][number];
  return corners.flatMap((_, i) => {
    const [a, b, d, e] = [c(i - 1), c(i), c(i + 1), c(i + 2)];
    const k = Math.max(8, Math.ceil(Math.hypot(d[0] - b[0], d[1] - b[1]) / 0.025));
    return Array.from({ length: k }, (_, j): Vec2 => {
      const t = j / k;
      const w = [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6] as const;
      return [a[0] * w[0] + b[0] * w[1] + d[0] * w[2] + e[0] * w[3], a[1] * w[0] + b[1] * w[1] + d[1] * w[2] + e[1] * w[3]];
    });
  });
}

/** Sample (0.1 m steps) of a place on a line of points `STEP` apart. */
export function sampleOf(points: readonly Vec2[], pos: Pos): number {
  const n = points.length * PER;
  if (typeof pos === 'number') return ((Math.round((pos / STEP) * PER) % n) + n) % n;
  let best = 0;
  let bestD = Infinity;
  points.forEach((p, i) => {
    // Too far off for anything up to the next point to be nearer.
    if (Math.hypot(p[0] - pos[0], p[1] - pos[1]) - 2 * STEP > bestD) return;
    const q = points[(i + 1) % points.length] as Vec2;
    for (let k = 0; k < PER; k++) {
      const d = Math.hypot(p[0] + ((q[0] - p[0]) * k) / PER - pos[0], p[1] + ((q[1] - p[1]) * k) / PER - pos[1]);
      if (d < bestD) {
        bestD = d;
        best = i * PER + k;
      }
    }
  });
  return best;
}

/** The line through the corners from the start on, as points `STEP` apart in whole millimetres. */
function pointsOf(corners: Plan['corners'], start: Vec2, free = false): Vec2[] {
  const line = free ? swing(corners) : outline(corners);
  let first = 0;
  line.forEach((p, i) => {
    const q = line[first] as Vec2;
    if (Math.hypot(p[0] - start[0], p[1] - start[1]) < Math.hypot(q[0] - start[0], q[1] - start[1])) first = i;
  });
  const ring = [...line.slice(first), ...line.slice(0, first)];
  const run = [0];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length] as Vec2;
    run.push((run[i] as number) + Math.hypot(q[0] - p[0], q[1] - p[1]));
  });
  const total = run[ring.length] as number;
  const n = Math.round(total / STEP);
  const points: Vec2[] = [];
  for (let k = 0, j = 0; k < n; k++) {
    const s = (k * total) / n;
    while ((run[j + 1] as number) < s) j++;
    const [p, q] = [ring[j], ring[(j + 1) % ring.length]] as [Vec2, Vec2];
    const f = (s - (run[j] as number)) / Math.max(1e-9, (run[j + 1] as number) - (run[j] as number));
    const mm = (v: number) => Math.round(v * 1000) / 1000;
    points.push([mm(p[0] + (q[0] - p[0]) * f), mm(p[1] + (q[1] - p[1]) * f)]);
  }
  return points;
}

/** The features as track data: places become samples of this line. */
function features(plan: Features, points: readonly Vec2[]) {
  const m = points.length * PER;
  const at = (pos: Pos) => sampleOf(points, pos);
  /** A stretch; one over the start line ends behind the last sample. */
  const stretch = (a: Pos, b: Pos) => {
    const [from, to] = [at(a), at(b)];
    return { from, to: to > from ? to : to + m };
  };
  const heights: [number, number][] = [];
  for (const [pos, z] of plan.heights ?? []) {
    const s = at(pos);
    const last = heights[heights.length - 1];
    heights.push([last && last[0] >= s ? last[0] + 1 : s, z]);
  }
  const widths = plan.widths?.map(([pos, w]) => [at(pos), w] as const);
  widths?.forEach(([s], i) => {
    if (i && s <= (widths[i - 1] as readonly [number, number])[0]) throw new Error(`width ${i}: out of order`);
  });
  return {
    ...(heights.length ? { profile: heights } : {}),
    ...(widths ? { widths } : {}),
    open: (plan.open ?? []).map(([a, b, side]) => ({ ...stretch(a, b), side })),
    // The face at the far end belongs to the gap: whoever stops there has not made it.
    pits: (plan.pits ?? []).map(([a, b]) => ({ ...stretch(a, b), to: stretch(a, b).to + 2 })),
    banks: (plan.banks ?? []).map(([a, b, tan]) => ({ ...stretch(a, b), tan })),
    ...(plan.bowls ? { bowls: plan.bowls.map(([a, b, tan]) => ({ ...stretch(a, b), tan })) } : {}),
    ...(plan.flows ? { flows: plan.flows.map(([a, b, v]) => ({ ...stretch(a, b), v })) } : {}),
    ...(plan.sways ? { sways: plan.sways.map(([a, b, tan, period]) => ({ ...stretch(a, b), tan, period })) } : {}),
    ...(plan.loops ? { loops: plan.loops.map(([pos, radius]) => ({ sample: at(pos), radius })) } : {}),
    floors: (plan.floors ?? []).map(([a, b, surface]) => ({ ...stretch(a, b), surface })),
    ramps: [...(plan.ramps ?? []).map(([pos, length, height]) => ({ sample: at(pos), length, height })), ...(plan.kicks ?? []).map(([pos, kick, every]) => ({ sample: at(pos), length: 0, height: 0, kick, ...(every ? { every } : {}) }))],
    obstacles: (plan.obstacles ?? []).map(([pos, offset, radius]) => ({ sample: at(pos), offset, radius })),
    ...(plan.humps ? { humps: plan.humps.map(([pos, length, height]) => ({ sample: at(pos), length, height })) } : {}),
    ...(plan.leaps ? { leaps: plan.leaps.map(([pos, up, height, down]) => ({ sample: at(pos), up, height, down })) } : {}),
    ...(plan.ripples ? { ripples: plan.ripples.map(([a, b, high, long]) => ({ ...stretch(a, b), high, long })) } : {}),
    ...(plan.dents ? { dents: plan.dents.map(([pos, offset, r, high]) => ({ sample: at(pos), offset, r, high })) } : {}),
    ...(plan.bridges ? { bridges: plan.bridges.map(([a, b, shape]) => ({ ...stretch(a, b), ...(typeof shape === 'number' ? { arch: shape } : shape === 'heights' ? { own: true } : { through: shape }) })) } : {}),
    ...(plan.wild ? { wild: plan.wild.map(([a, b]) => stretch(a, b)) } : {})
  };
}

/** The points where a way leaves the road and comes back to it: on its own line, and the sample of the road there. */
function partings(points: readonly Vec2[], main: readonly Vec2[]): { readonly own: Vec2; readonly road: number }[] {
  const road = points.map((p) => sampleOf(main, p));
  const apart = points.map((p, i) => {
    const s = road[i] as number;
    const q = main[Math.floor(s / PER)] as Vec2;
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > STEP;
  });
  const [from, to] = [apart.indexOf(true), apart.lastIndexOf(true)];
  if (from < 1) return [];
  return [from - 1, Math.min(points.length - 1, to + 1)].map((i) => ({ own: points[i] as Vec2, road: road[i] as number }));
}

/** What a list of values at places is at a sample of its line, even in between. */
function between(list: readonly (readonly [Pos, number])[], line: readonly Vec2[], sample: number): number {
  const m = line.length * PER;
  const at = list.map(([pos, v]) => [sampleOf(line, pos), v] as const);
  let k = at.length - 1;
  at.forEach(([s], i) => {
    if (s <= sample) k = i;
  });
  const [a, b] = [at[k] as readonly [number, number], at[(k + 1) % at.length] as readonly [number, number]];
  const long = (((b[0] - a[0]) % m) + m) % m || m;
  return a[1] + ((b[1] - a[1]) * ((((sample - a[0]) % m) + m) % m)) / long;
}

/** Places of the road that another way does not touch are left out on it. */
const ON_LINE = 0.2;

/** What lies on the road where another way still runs on it, and what lies on that way, in driving order. */
function together(plan: Plan, way: WayPlan, points: readonly Vec2[], main: readonly Vec2[]): Features {
  const on = (pos: Pos): boolean => {
    if (typeof pos === 'number') throw new Error(`${plan.id}: a track with other ways gives its places as points`);
    const s = sampleOf(points, pos);
    const [p, q] = [points[Math.floor(s / PER)] as Vec2, points[(Math.floor(s / PER) + 1) % points.length] as Vec2];
    const f = (s % PER) / PER;
    return Math.hypot(p[0] + (q[0] - p[0]) * f - pos[0], p[1] + (q[1] - p[1]) * f - pos[1]) < ON_LINE;
  };
  const single = <T extends readonly [Pos, ...unknown[]]>(a: readonly T[] | undefined, b: readonly T[] | undefined): T[] => [...(a ?? []).filter((f) => on(f[0])), ...(b ?? [])];
  const pair = <T extends readonly [Pos, Pos, ...unknown[]]>(a: readonly T[] | undefined, b: readonly T[] | undefined): T[] => [...(a ?? []).filter((f) => on(f[0]) && on(f[1])), ...(b ?? [])];
  // Where the two lines part and meet again, the way has the road's own height and width, whatever the road does in between.
  const ends = plan.free ? partings(points, main) : [];
  const anchors = (list: readonly (readonly [Pos, number])[] | undefined): (readonly [Pos, number])[] => (list ? ends.map(({ own, road }) => [own, between(list, main, road)] as const) : []);
  const sorted = <T extends readonly [Pos, ...unknown[]]>(list: T[]): T[] => list.map((f, i) => [f, sampleOf(points, f[0]), i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([f]) => f);
  return {
    heights: sorted([...single(plan.heights, way.heights), ...anchors(plan.heights)]),
    widths: sorted([...single(plan.widths ?? [[plan.start, plan.width]], way.widths), ...anchors(plan.widths)]),
    // Through open land another way has no barrier unless it says so: one that nobody sees would only catch cars.
    open: plan.free && !way.open ? [[plan.start, plan.start, 0]] : pair(plan.open, way.open),
    pits: pair(plan.pits, way.pits),
    banks: pair(plan.banks, way.banks),
    bowls: pair(plan.bowls, way.bowls),
    flows: pair(plan.flows, way.flows),
    sways: pair(plan.sways, way.sways),
    loops: single(plan.loops, way.loops),
    floors: pair(plan.floors, way.floors),
    ramps: single(plan.ramps, way.ramps),
    kicks: single(plan.kicks, way.kicks),
    obstacles: single(plan.obstacles, way.obstacles),
    ...(plan.land ? { humps: single(plan.humps, way.humps), leaps: single(plan.leaps, way.leaps), ripples: pair(plan.ripples, way.ripples), dents: single(plan.dents, way.dents), bridges: pair(plan.bridges, way.bridges), wild: pair(plan.wild, way.wild) } : {})
  };
}

/** The features of a plan with every place given as the point of its own line there: metres from the start mean nothing on another way. */
function pinned<T extends Features>(plan: T, points: readonly Vec2[]): T {
  const pin = (v: unknown, key: string): unknown => {
    if (!Array.isArray(v)) return v;
    const two = ['open', 'pits', 'banks', 'floors', 'bowls', 'flows', 'sways', 'ripples', 'bridges', 'wild'].includes(key);
    return v.map((f: unknown) => {
      if (!Array.isArray(f)) return f;
      const spot = (pos: Pos): Vec2 => {
        const s = sampleOf(points, pos);
        const [p, q] = [points[Math.floor(s / PER)] as Vec2, points[(Math.floor(s / PER) + 1) % points.length] as Vec2];
        const t = (s % PER) / PER;
        return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      };
      return f.map((x: unknown, i) => (i === 0 || (two && i === 1) ? spot(x as Pos) : x));
    });
  };
  const keys = ['widths', 'heights', 'open', 'pits', 'banks', 'floors', 'bowls', 'flows', 'sways', 'ramps', 'kicks', 'obstacles', 'humps', 'leaps', 'ripples', 'dents', 'bridges', 'wild'] as const;
  return { ...plan, ...Object.fromEntries(keys.filter((k) => plan[k]).map((k) => [k, pin(plan[k], k)])) };
}

export function layTrack(drawn: Plan): TrackDef {
  const points = pointsOf(drawn.corners, drawn.start, drawn.free);
  const plan = drawn.free ? pinned(drawn, points) : drawn;
  const { free, corners, start, ways, pads, humps: _1, leaps: _2, ripples: _3, dents: _4, bridges: _5, wild: _6, heights: _h, widths: _w, open: _o, pits: _p, banks: _b, bowls: _g, flows: _f, sways: _s, loops: _u, floors: _l, ramps: _r, kicks: _k, obstacles: _t, ...rest } = plan;
  const base = { ...rest, samplesPerSpan: PER };
  const own = features(plan, points);
  const width = (s: number): number => {
    const list = own.widths;
    if (!list) return plan.width;
    let k = list.length - 1;
    list.forEach(([from], i) => {
      if (from <= s) k = i;
    });
    return Math.min((list[k] as readonly [number, number])[1], (list[(k + 1) % list.length] as readonly [number, number])[1]);
  };
  return {
    ...base,
    points,
    ...own,
    pads: pads.flatMap(([pos, ...kinds]) => {
      const sample = sampleOf(points, pos);
      return kinds.map((kind, i) => ({ sample, offset: (1 - i) * width(sample) * 0.28, kind }));
    }),
    ...(ways
      ? {
          ways: ways.map((way, k) => {
            const line = pointsOf([...corners.slice(0, way.instead[0]), ...way.corners, ...corners.slice(way.instead[1] + 1)], start, free);
            return { ...base, id: `${plan.id}~${k + 1}`, points: line, ...features(together(plan, free ? pinned(way, line) : way, line, points), line) };
          })
        }
      : {})
  };
}
