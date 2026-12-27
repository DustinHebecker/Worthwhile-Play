/**
 * Bridges: a river valley with three crossings, an arched stone viaduct with a small railway, a steel truss and a suspension
 * bridge; behind them a village, fields, a station and a balloon. Own design.
 */
import { createRng } from '@wp/game-core';
import { lineOf, type Gate } from '../course';
import { once } from '../lazy';
import { clamp, length, sub, type Vec3 } from '../math';
import { noise } from '@wp/scene3d/textures';
import type { Mover, PlaceDef, Strip, Thing } from '../place';
import { bar, box, outer, tree, woods } from './build';
import { houses } from './village';

const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Middle of the river. */
export const riverAt = (x: number): number => 9 * Math.sin(x / 38) + 3 * Math.sin(x / 17 + 1);
const TOP = 10;

/** Valley floor, slopes and the high ground on both sides. */
export function ground(x: number, y: number): number {
  const d = Math.abs(y - riverAt(x));
  const slope = smooth(clamp((d - 13) / 22, 0, 1));
  const bed = -1.6 + 1.9 * smooth(clamp((d - 9) / 5, 0, 1));
  const hills = (noise(x / 320 + 0.5, y / 320 + 0.5, 7, 7, 5) - 0.35) * 9 * smooth(clamp((d - 45) / 45, 0, 1));
  const bumps = (noise(x / 160 + 0.5, y / 160 + 0.5, 16, 16, 9) - 0.5) * 1.2 * slope * (d > 38 ? 1 : 0.6);
  // The flying field is mown and flat.
  const field = smooth(clamp(1.6 - Math.hypot((x - FIELD[0]) / 26, (y - FIELD[1]) / 13), 0, 1));
  const land = (bed + slope * (TOP - 0.3) + hills + bumps) * (1 - field) + TOP * field;
  // The railway runs level: an embankment or a cutting beside the viaduct, hills with a tunnel at both ends.
  const beside = Math.abs(x - RAILWAY);
  if (beside > 22) return land;
  const bank = smooth(clamp((d - 34) / 8, 0, 1)) * (1 - smooth(clamp((beside - 3.2) / 9, 0, 1)));
  const hill = Math.abs(y) > TUNNEL + (beside < 6.5 ? DEEP : 1) ? 9 * (1 - smooth(clamp((beside - 6) / 16, 0, 1))) : 0;
  return land * (1 - bank) + (RAILS - 0.12) * bank + hill;
}
/** The railway: its line (x), height of the rails, and where the tunnels begin (y, both ways). */
export const RAILWAY = -72;
const RAILS = 11.66;
const TUNNEL = 108;
/** The first metres of a tunnel are walled: the ground is drawn too coarsely out there for a hole in it. */
const DEEP = 13;
const FIELD = [-30, -52] as const;

const STONE = { look: 'brick', colour: 0xb7aa94 } as const;
const STEEL = { look: 'metal', colour: 0x3f7d72 } as const;
const RED = { look: 'gloss', colour: 0xc4553a } as const;
const ROAD = { look: 'asphalt', colour: 0x6b6d70 } as const;
const WOOD = { look: 'wood', colour: 0x8a6a48 } as const;

/** Stone viaduct with round arches; the middle ones span the river. */
function stone(x: number): Thing[] {
  const y0 = riverAt(x);
  const openings = [-32, -16, 0, 16, 32].map((d) => ({ y: y0 + d, r: 6.6, z: Math.abs(d) > 20 ? 4.6 : 3.4 }));
  const out: Thing[] = [{ ...STONE, solid: { kind: 'arches', at: [x, y0, 5], half: [2.4, 42, 6.4], openings } }];
  out.push({ look: 'gravel', colour: 0x9a948a, deck: true, solid: { kind: 'box', at: [x, y0, 11.5], half: [2.6, 44, 0.16] } });
  for (const side of [-1, 1]) out.push({ ...STONE, solid: { kind: 'box', at: [x + side * 2.45, y0, 12.0], half: [0.22, 44, 0.42] } });
  return out;
}

/** Steel truss: the road runs through a cage of girders wide enough for a model aircraft. */
function truss(x: number): Thing[] {
  const y0 = riverAt(x);
  const [half, wide, low, high] = [36, 4.6, 11, 18.5];
  const out: Thing[] = [{ ...ROAD, deck: true, solid: { kind: 'box', at: [x, y0, low - 0.25], half: [wide, half, 0.25] } }];
  const bar = (a: Vec3, b: Vec3, r = 0.2) => out.push({ ...STEEL, solid: { kind: 'bar', a, b, r } });
  const bay = 9;
  for (const side of [-1, 1]) {
    const sx = x + side * wide;
    bar([sx, y0 - half, low], [sx, y0 + half, low], 0.28);
    bar([sx, y0 - half + bay, high], [sx, y0 + half - bay, high], 0.28);
    for (let k = 0; k < (2 * half) / bay; k++) {
      const [a, b] = [y0 - half + k * bay, y0 - half + (k + 1) * bay];
      // Slanted members zig-zag between the chords.
      if (k % 2 === 0) bar([sx, a, low], [sx, b, high]);
      else bar([sx, a, high], [sx, b, low]);
      if (k > 0) bar([sx, a, low], [sx, a, high], 0.14);
    }
    for (const dy of [-13, 13]) out.push({ look: 'concrete', colour: 0xbdb8ac, solid: { kind: 'box', at: [x + side * 3, y0 + dy, 4.4], half: [0.9, 1, 6.2] } });
  }
  for (let k = 1; k < (2 * half) / bay; k++) bar([x - wide, y0 - half + k * bay, high], [x + wide, y0 - half + k * bay, high], 0.16);
  return out;
}

/** Suspension bridge: two gate-shaped towers, hanging cables, thin hangers. */
function suspension(x: number): Thing[] {
  const y0 = riverAt(x);
  const [half, wide, deck, top, tower] = [44, 3.4, 11, 27, 17];
  const out: Thing[] = [{ ...ROAD, deck: true, solid: { kind: 'box', at: [x, y0, deck], half: [wide - 0.3, half, 0.22] } }];
  for (const s of [-1, 1]) {
    const ty = y0 + s * tower;
    for (const side of [-1, 1]) out.push({ ...RED, solid: { kind: 'box', at: [x + side * wide, ty, top / 2 - 1], half: [0.45, 0.6, top / 2 + 1] } });
    for (const z of [deck - 1, 19, top - 0.8]) out.push({ ...RED, solid: { kind: 'box', at: [x, ty, z], half: [wide, 0.4, 0.45] } });
  }
  // The main cable hangs in a parabola between the towers and runs straight down to the banks.
  const cable = (d: number): number => (Math.abs(d) <= tower ? deck + 1.6 + (top - deck - 1.6) * (d / tower) ** 2 : top - ((Math.abs(d) - tower) / (half - tower)) * (top - deck - 0.4));
  for (const side of [-1, 1]) {
    const sx = x + side * wide;
    const at = (d: number): Vec3 => [sx, y0 + d, cable(d)];
    const stops = [-half, -tower, -13.6, -10.2, -6.8, -3.4, 0, 3.4, 6.8, 10.2, 13.6, tower, half];
    for (let i = 0; i + 1 < stops.length; i++) out.push({ ...RED, solid: { kind: 'bar', a: at(stops[i] as number), b: at(stops[i + 1] as number), r: 0.13 } });
    for (const d of [-35, -26, -10.2, -6.8, -3.4, 0, 3.4, 6.8, 10.2, 26, 35]) out.push({ look: 'metal', colour: 0xd8d5cc, solid: { kind: 'bar', a: [sx, y0 + d, deck], b: at(d), r: 0.05 } });
  }
  return out;
}

/** A second stone bridge downstream, long without a road, and a footbridge of wood upstream. */
export const OLD = 138;
export const PLANKS = -132;
function footbridge(x: number): Thing[] {
  const y0 = riverAt(x);
  const out: Thing[] = [box({ look: 'boards', colour: 0xa9825a, deck: true }, [x - 1.1, x + 1.1], [y0 - 34, y0 + 34], [9.7, 9.95])];
  for (let d = -30; d <= 30; d += 12) {
    const foot = ground(x, y0 + d) - 1;
    for (const s of [-1, 1]) out.push(bar(WOOD, [x + s * 2.4, y0 + d, foot], [x + s * 0.9, y0 + d, 9.7], 0.22));
  }
  for (const s of [-1, 1]) out.push(bar(WOOD, [x + s, y0 - 34, 10.9], [x + s, y0 + 34, 10.9], 0.07));
  return out;
}
/** Farms, a mill and woods around the old middle, up to the clear strip at the edge. */
const hamlets = houses(ground, [
  { x: 128, y: 84, yaw: 0.4, long: 5, wide: 3.2, high: 3.2, wall: 0xf0e4cc, roof: 0xa8472f }, { x: 142, y: 92, yaw: -0.3, long: 6.5, wide: 3.8, high: 4, wall: 0xa34a38, roof: 0x5b4a40, wood: true }, { x: 116, y: 96, yaw: 1.2, long: 4, wide: 3, high: 3, wall: 0xe2e6df, roof: 0x8f4632 },
  { x: -118, y: 86, yaw: 0.2, long: 4.6, wide: 3, high: 3.2, wall: 0xf4efe2, roof: 0xb4523a }, { x: -132, y: 98, yaw: 1.4, long: 7, wide: 4, high: 4.2, wall: 0x8c5a3c, roof: 0x5b4a40, wood: true },
  { x: -120, y: -84, yaw: -0.4, long: 4.4, wide: 3, high: 3.2, wall: 0xdcc6a0, roof: 0x8f4632 }, { x: 120, y: -92, yaw: 0.2, long: 4.8, wide: 3.1, high: 3.4, wall: 0xf0dcb8, roof: 0xa8472f }, { x: -6, y: 98, yaw: 0, long: 5.6, wide: 3.4, high: 5.2, wall: 0xf2ead8, roof: 0x59636b, tower: true }
]);
const farmed = (x: number, y: number): boolean => [[130, 90], [-125, 92], [-120, -84], [120, -92], [-4, 98]].some(([a, b]) => Math.hypot(x - a!, y - b!) < 24);
const wider = (): Thing[] => [
  ...stone(OLD), ...[-1, 1].map((s) => box(STONE, [OLD - 3, OLD + 3], [riverAt(OLD) + s * 45.5 - 4.5, riverAt(OLD) + s * 45.5 + 4.5], [2, 11.6])), ...footbridge(PLANKS), ...hamlets,
  ...woods(911, 80, [-144, 144], [-104, 104], ground, (x, y) => outer(x, y, [118, 78]) && Math.abs(y - riverAt(x)) > 20 && [RAILWAY, OLD, PLANKS, CROSSINGS.truss, CROSSINGS.suspension].every((c) => Math.abs(x - c) > 11) && !farmed(x, y) && Math.hypot(x + 30, y + 86) > 36 && !(y < -60 && y > -84 && x > 60) && !(y > 48 && y < 80 && x > 100)),
  // Beyond the edge the land goes on.
  ...woods(912, 34, [-280, 280], [-250, 250], ground, (x, y) => outer(x, y, [245, 218]) && Object.values(CROSSINGS).every((c) => Math.abs(x - c) > 11) && Math.abs(y - riverAt(x)) > 22)
];

export const CROSSINGS = { stone: RAILWAY, truss: 4, suspension: 78 } as const;

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
/** Down to the river, under the arches and back over them, below truss and suspension bridge, through the truss, home. */
const course: readonly Gate[] = [
  { p: [-37, -25, 15.2], h: 1.6, r: 4.4 },
  { p: [CROSSINGS.stone, riverAt(CROSSINGS.stone), 5.4], h: W, r: 3.4 },
  { p: [-102, 10, 11.4], h: N, r: 4.2 },
  // Above the train and its smoke.
  { p: [CROSSINGS.stone + 2, 34, 18.4], h: -0.5, r: 4.2 },
  { p: [-30, riverAt(-32), 10], h: 0, r: 3.6 },
  { p: [CROSSINGS.truss, riverAt(CROSSINGS.truss), 6], h: E, r: 3.4 },
  { p: [CROSSINGS.suspension, riverAt(CROSSINGS.suspension), 6], h: E, r: 3.4 },
  { p: [100, -14, 14], h: S, r: 3.6 },
  { p: [62, -50, 20], h: W, r: 3.6 },
  { p: [CROSSINGS.truss, riverAt(CROSSINGS.truss) - 34, 14.8], h: N, r: 3 },
  { p: [CROSSINGS.truss, riverAt(CROSSINGS.truss) + 34, 14.8], h: N, r: 3 },
  { p: [-32, 30, 21], h: S, r: 3.6 },
  { p: [-30, -42, 14], h: S, r: 3.6 }
];

const start = { p: [-44, -50, 11.9], h: 1.35 } as const;

function trees(): Thing[] {
  const line = lineOf(start, course);
  const rng = createRng(7301);
  const out: Thing[] = [];
  let left = 66;
  while (left > 0) {
    const x = -118 + rng.next() * 236;
    const y = -78 + rng.next() * 156;
    const size = 1.6 + rng.next() * 1.8;
    const fir = rng.next() < 0.4;
    const tone = rng.int(0, 3);
    const d = Math.abs(y - riverAt(x));
    // Free: the river, the bridges with their approaches, the flying field and the first metres after the throw.
    if (d < 17 || Object.values(CROSSINGS).some((c) => Math.abs(x - c) < 9)) continue;
    if (Math.abs(x - FIELD[0]) < 46 && Math.abs(y - FIELD[1]) < 20) continue;
    // Nor in gardens, on roads or in the fields.
    if (y > 34 && y < 74 && x > 8) continue;
    if (y < -42 && x > 2) continue;
    // Room for a wide bend behind the viaduct.
    if (x < -84 && y > 18 && y < 48) continue;
    const z = ground(x, y);
    // Room for the course.
    if (line.some((p) => length(sub(p, [x, y, Math.min(p[2], z + size * 3)])) < size + 5.5)) continue;
    left--;
    out.push(...tree([x, y, z], size, fir, tone));
  }
  return out;
}

/** A moored barge and the flying field's hut: low things to buzz past. */
function extras(): Thing[] {
  const y = riverAt(38) - 5;
  const hut: Vec3 = [-52, -62, ground(-52, -62)];
  return [
    { look: 'gloss', colour: 0x30506b, solid: { kind: 'box', at: [38, y, 0.4], half: [7, 1.7, 0.9], yaw: 0.2 } },
    { look: 'wood', colour: 0xd9c9a4, solid: { kind: 'box', at: [34.5, y - 0.7, 1.9], half: [1.6, 1.2, 0.8], yaw: 0.2 } },
    { look: 'boards', colour: 0xb98d5c, solid: { kind: 'box', at: [hut[0], hut[1], hut[2] + 1.2], half: [2.6, 1.8, 1.4] } },
    { look: 'metal', colour: 0x8c3b32, solid: { kind: 'box', at: [hut[0], hut[1], hut[2] + 2.7], half: [3, 2.2, 0.12] } }
  ];
}

/** The road from the truss through the village to the suspension bridge and on, the one to the south, and a track to the field. */
const NORTH = [[4, 38], [7, 46], [16, 52], [34, 54], [58, 53], [78, 51], [104, 57], [160, 66], [290, 70]] as const;
const SOUTH = [[4, -31], [6, -46], [18, -60], [60, -67], [160, -72], [290, -76]] as const;
const TRACK = [[12, -56], [-14, -62], [-46, -62]] as const;

const strips: readonly Strip[] = [
  // Fields in narrow lots, as they lie beside a village.
  ...([[0xd9bf62, 'straw'], [0x86a83c, 'grass'], [0xc9a24a, 'straw'], [0x6f9a3a, 'grass'], [0x8a6b45, 'earth']] as const).map(([colour, look], i): Strip => ({ look, colour, width: 13, points: [[31 + i * 14.5, -47], [35 + i * 14.5, -61]] })),
  ...([[0x93b04a, 'grass'], [0xd6b95a, 'straw'], [0x9a7a50, 'earth']] as const).map(([colour, look], i): Strip => ({ look, colour, width: 12, points: [[24 + i * 13.5, 76], [28 + i * 13.5, 98]] })),
  { ...ROAD, width: 4.2, points: NORTH },
  { ...ROAD, width: 4.2, points: SOUTH },
  { look: 'earth', colour: 0xb39a72, width: 2.4, points: TRACK },
  // Sleepers and two rails from tunnel to tunnel.
  { look: 'gravel', colour: 0x9a948a, width: 3, z: RAILS - 0.05, points: [[RAILWAY, -TUNNEL - 4], [RAILWAY, -52]] },
  { look: 'gravel', colour: 0x9a948a, width: 3, z: RAILS - 0.05, points: [[RAILWAY, 35], [RAILWAY, TUNNEL + 4]] },
  { look: 'wood', colour: 0x5f4a36, width: 1.9, z: RAILS, dash: 0.45, points: [[RAILWAY, -TUNNEL - 4], [RAILWAY, TUNNEL + 4]] },
  ...[-0.55, 0.55].map((side): Strip => ({ look: 'metal', colour: 0xb9bec4, width: 0.12, z: RAILS + 0.06, points: [[RAILWAY + side, -TUNNEL - 4], [RAILWAY + side, TUNNEL + 4]] }))
];

/** Station, signal masts, tunnel mouths. */
function railway(): Thing[] {
  const out: Thing[] = [];
  for (const y of [-96, -80, -64, 40, 72, 90]) {
    const z = ground(RAILWAY - 4, y);
    out.push({ ...WOOD, solid: { kind: 'bar', a: [RAILWAY - 4, y, z - 0.3], b: [RAILWAY - 4, y, z + 5.4], r: 0.12 } }, { ...WOOD, solid: { kind: 'box', at: [RAILWAY - 4, y, z + 5], half: [0.8, 0.08, 0.08] } });
  }
  for (const end of [-1, 1]) {
    const y = end * TUNNEL;
    for (const side of [-1, 1]) out.push({ ...STONE, solid: { kind: 'box', at: [RAILWAY + side * 5, y + (end * DEEP) / 2, 14.2], half: [2.6, DEEP / 2 + 1, 4.2] } });
    out.push({ ...STONE, solid: { kind: 'box', at: [RAILWAY, y + (end * DEEP) / 2, 17.4], half: [2.5, DEEP / 2 + 1, 1] } }, { look: 'plain', colour: 0x15181b, soft: true, solid: { kind: 'box', at: [RAILWAY, y + end * 4, 14], half: [2.5, 0.1, 2.5] } });
  }
  // The station north of the viaduct: platform, house, clock.
  out.push(
    { look: 'concrete', colour: 0xc9c2b2, deck: true, solid: { kind: 'box', at: [RAILWAY + 4.6, 56, 11.6], half: [2, 11, 0.55] } },
    ...houses(ground, [{ x: RAILWAY + 11, y: 56, yaw: Math.PI / 2, long: 5.4, wide: 3, high: 3.4, wall: 0xe6d3a8, roof: 0x7a4a3a }]),
    { look: 'metal', colour: 0x2f3a44, solid: { kind: 'bar', a: [RAILWAY + 5.8, 48, 12], b: [RAILWAY + 5.8, 48, 15.4], r: 0.07 } },
    { look: 'gloss', colour: 0xf4f1e6, solid: { kind: 'ball', at: [RAILWAY + 5.8, 48, 15.7], r: 0.42 } }
  );
  return out;
}

/** The station's own ground: a tree that happened to grow there is left out, all others stay where they are. */
const atStation = ({ solid: s }: Thing): boolean => {
  const [x, y] = s.kind === 'bar' ? s.a : s.at;
  return Math.abs(x - (RAILWAY + 9)) < 9 && Math.abs(y - 56) < 9;
};

const village = houses(ground, [
  { x: 15, y: 60, yaw: 0.5, long: 4, wide: 3, high: 3.2, wall: 0xf0e4cc, roof: 0xa8472f },
  { x: 25, y: 46, yaw: 0.1, long: 4.6, wide: 3.1, high: 3, wall: 0xdcc6a0, roof: 0x8f4632 },
  { x: 27, y: 62, yaw: 0.1, long: 4.2, wide: 3, high: 3.6, wall: 0xf4efe2, roof: 0xb4523a },
  { x: 38, y: 47, yaw: 0, long: 3.8, wide: 3, high: 4.6, wall: 0xc9d3d0, roof: 0x6d4038 },
  { x: 40, y: 63, yaw: 1.57, long: 5.6, wide: 3.4, high: 5.4, wall: 0xf2ead8, roof: 0x59636b, tower: true },
  { x: 52, y: 46, yaw: -0.1, long: 4.4, wide: 3, high: 3.2, wall: 0xeed9b4, roof: 0xa8472f },
  { x: 55, y: 61, yaw: 0, long: 4, wide: 3, high: 3.4, wall: 0xe2e6df, roof: 0x8f4632 },
  { x: 67, y: 60, yaw: -0.2, long: 4.4, wide: 3.1, high: 3, wall: 0xf0dcb8, roof: 0xb4523a },
  // The farm: barn and stable south of the river.
  { x: 22, y: -69, yaw: 0.1, long: 7, wide: 4, high: 4, wall: 0xa34a38, roof: 0x5b4a40, wood: true },
  { x: 38, y: -72, yaw: 0.1, long: 4.6, wide: 3.2, high: 3.2, wall: 0xf0e4cc, roof: 0x8f4632 }
]);
/** Straw bales on the stubble, a round silo beside the barn. */
const farm: Thing[] = [
  ...[[34, -52], [38, -57], [63, -50], [66, -56], [61, -58], [40, 82], [44, 90]].map(([x, y], i): Thing => ({ look: 'straw', colour: 0xd8bd6a, solid: { kind: 'box', at: [x!, y!, ground(x!, y!) + 0.55], half: [1.2, 0.65, 0.6], yaw: i * 0.8 } })),
  { look: 'metal', colour: 0xc3c9cc, solid: { kind: 'bar', a: [12, -72, ground(12, -72)], b: [12, -72, ground(12, -72) + 7], r: 1.7 } },
  { look: 'metal', colour: 0xaab2b6, solid: { kind: 'ball', at: [12, -72, ground(12, -72) + 7], r: 1.7 } }
];

/** Seconds from one train to the next, its speed, and the way it has to go. */
const EVERY = 46;
const TRAIN_SPEED = 8.5;
const FAR = TUNNEL + 22;
/** The train goes north, the next one comes back. The first is on the viaduct about ten seconds after the throw. */
export function trainAt(seconds: number): { readonly y: number; readonly north: boolean } | null {
  const t = seconds + 6;
  const n = Math.floor(t / EVERY);
  const way = (t - n * EVERY) * TRAIN_SPEED;
  const north = n % 2 === 0;
  return way > 2 * FAR ? null : { y: (north ? 1 : -1) * (way - FAR), north };
}
const car = (x: number, colour: number): Thing[] => [
  { look: 'gloss', colour, solid: { kind: 'box', at: [x, 0, 1.45], half: [2.5, 0.95, 0.85] } },
  { look: 'metal', colour: 0x4a4f55, solid: { kind: 'box', at: [x, 0, 2.4], half: [2.6, 1.02, 0.1] } },
  // Windows on both sides, wheels below.
  { look: 'gloss', colour: 0x24384a, soft: true, solid: { kind: 'box', at: [x, 0, 1.75], half: [2.2, 0.97, 0.32] } },
  { look: 'rubber', colour: 0x24262b, solid: { kind: 'box', at: [x, 0, 0.42], half: [2.1, 0.6, 0.3] } }
];
const train: Mover = {
  id: 'train',
  things: [
    // A small steam engine: boiler, cab, chimney, dome, buffer beam, smoke.
    { look: 'gloss', colour: 0x2d5b46, solid: { kind: 'bar', a: [7.4, 0, 1.35], b: [10.6, 0, 1.35], r: 0.72 } },
    { look: 'gloss', colour: 0x2d5b46, solid: { kind: 'box', at: [6.4, 0, 1.6], half: [1.1, 0.98, 1.05] } },
    { look: 'metal', colour: 0x33383d, solid: { kind: 'box', at: [6.4, 0, 2.72], half: [1.3, 1.08, 0.09] } },
    { look: 'metal', colour: 0x24262b, solid: { kind: 'bar', a: [10.4, 0, 1.9], b: [10.4, 0, 2.75], r: 0.2 } },
    { look: 'gloss', colour: 0xd8a93a, solid: { kind: 'ball', at: [8.8, 0, 2.05], r: 0.36 } },
    { look: 'gloss', colour: 0xb23a2e, solid: { kind: 'box', at: [8.4, 0, 0.45], half: [2.9, 0.85, 0.28] } },
    ...[0, 1, 2, 3, 4].map((k): Thing => ({ look: 'plain', colour: 0xeef0f0, soft: true, solid: { kind: 'ball', at: [10.1 - k * 1.5, 0.12 * k, 3.4 + k * 0.62], r: 0.36 + k * 0.2 } })),
    ...car(1.9, 0xb23a2e),
    ...car(-3.6, 0xe2c27a),
    ...car(-9.1, 0xb23a2e)
  ],
  pose: (seconds) => {
    const at = trainAt(seconds);
    return at && { p: [RAILWAY, at.y, RAILS + 0.06], h: at.north ? Math.PI / 2 : -Math.PI / 2 };
  },
  // It whistles before the viaduct.
  rail: (seconds) => {
    const at = trainAt(seconds);
    return at && (at.north ? at.y > -66 : at.y < 50) ? 1 + Math.floor((seconds + 6) / EVERY) : 0;
  }
};
/** A hot-air balloon that rises and sinks slowly over the fields behind the village. */
const balloon: Mover = {
  id: 'balloon',
  things: [
    { look: 'fabric', colour: 0xd9483a, solid: { kind: 'ball', at: [0, 0, 6.4], r: 3.9 } },
    { look: 'fabric', colour: 0xf0c24a, soft: true, solid: { kind: 'bar', a: [0, 0, 5.8], b: [0, 0, 7], r: 4.15 } },
    { look: 'fabric', colour: 0xf0c24a, solid: { kind: 'bar', a: [0, 0, 2.6], b: [0, 0, 3.9], r: 1.5 } },
    { look: 'straw', colour: 0xb58a52, solid: { kind: 'box', at: [0, 0, 0], half: [0.8, 0.8, 0.6] } },
    ...[[0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]].map(([x, y]): Thing => ({ look: 'plain', colour: 0x5b4a3a, solid: { kind: 'bar', a: [x!, y!, 0.6], b: [x! * 1.5, y! * 1.5, 2.6], r: 0.05 } }))
  ],
  pose: (t) => ({ p: [58 + 7 * Math.sin(t * 0.041), 74 + 4 * Math.cos(t * 0.033), 31 + 9 * Math.sin(t * 0.075 - 1)], h: t * 0.02 })
};
/** A motor boat that goes round in the lower river. */
const boatAt = (t: number): readonly [number, number] => {
  const x = 84 + 32 * Math.cos(t * 0.13);
  return [x, riverAt(x) + 4.6 * Math.sin(t * 0.13)];
};
const boat: Mover = {
  id: 'boat',
  things: [
    { look: 'gloss', colour: 0xf2f0e8, solid: { kind: 'box', at: [0, 0, 0.25], half: [1.9, 0.75, 0.35] } },
    { look: 'gloss', colour: 0x2b6f8f, solid: { kind: 'box', at: [2.1, 0, 0.3], half: [0.55, 0.55, 0.28], yaw: Math.PI / 4 } },
    { look: 'glass', colour: 0x36536b, solid: { kind: 'box', at: [0.4, 0, 0.8], half: [0.5, 0.6, 0.25] } }
  ],
  pose: (t) => {
    const [[x, y], [u, v]] = [boatAt(t), boatAt(t + 0.1)];
    return { p: [x, y, 0], h: Math.atan2(v - y, u - x) };
  }
};

const everything = once((): Thing[] => [...stone(CROSSINGS.stone), ...truss(CROSSINGS.truss), ...suspension(CROSSINGS.suspension), ...trees().filter((t) => !atStation(t)), ...extras(), ...railway(), ...village, ...farm, ...wider()]);
export const bridges: PlaceDef = {
  id: 'bridges',
  half: [190, 164],
  ceiling: 90,
  ground,
  water: 0,
  get things() {
    return everything();
  },
  movers: [train, balloon, boat],
  strips,
  wind: [1.4, 0.6, 0],
  gust: 0.8,
  course,
  edition: 3,
  passages: [
    ...[-16, 0, 16].map((d) => ({ p: [CROSSINGS.stone, riverAt(CROSSINGS.stone) + d, 4.4], h: 0, r: 6 }) as const),
    { p: [CROSSINGS.truss, riverAt(CROSSINGS.truss), 5], h: 0, r: 11 },
    { p: [CROSSINGS.truss, riverAt(CROSSINGS.truss), 14.8], h: Math.PI / 2, r: 4.2 },
    { p: [CROSSINGS.suspension, riverAt(CROSSINGS.suspension), 4], h: 0, r: 13 },
    ...[-16, 0, 16].map((d) => ({ p: [OLD, riverAt(OLD) + d, 4.4], h: 0, r: 6 }) as const),
    { p: [PLANKS, riverAt(PLANKS), 5], h: 0, r: 4.4 }
  ],
  view: { from: [-116, -14, 21], to: [-40, 2, 8] },
  pilot: [-46, -52],
  start
};
export { FIELD };
