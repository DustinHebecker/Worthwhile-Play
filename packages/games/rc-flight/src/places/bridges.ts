/** Bridges: a river valley with three crossings, an arched stone bridge, a steel truss and a suspension bridge. Own design. */
import { createRng } from '@wp/game-core';
import { lineOf, type Gate } from '../course';
import { clamp, length, sub, type Vec3 } from '../math';
import { noise } from '@wp/scene3d/textures';
import type { PlaceDef, Thing } from '../place';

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
  return (bed + slope * (TOP - 0.3) + hills + bumps) * (1 - field) + TOP * field;
}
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
  out.push({ ...ROAD, solid: { kind: 'box', at: [x, y0, 11.5], half: [2.6, 44, 0.16] } });
  for (const side of [-1, 1]) out.push({ ...STONE, solid: { kind: 'box', at: [x + side * 2.45, y0, 12.0], half: [0.22, 44, 0.42] } });
  return out;
}

/** Steel truss: the road runs through a cage of girders wide enough for a model aircraft. */
function truss(x: number): Thing[] {
  const y0 = riverAt(x);
  const [half, wide, low, high] = [36, 4.6, 11, 18.5];
  const out: Thing[] = [{ ...ROAD, solid: { kind: 'box', at: [x, y0, low - 0.25], half: [wide, half, 0.25] } }];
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
  const out: Thing[] = [{ ...ROAD, solid: { kind: 'box', at: [x, y0, deck], half: [wide - 0.3, half, 0.22] } }];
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

export const CROSSINGS = { stone: -72, truss: 4, suspension: 78 } as const;

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
/** Down to the river, under the arches and back over them, below truss and suspension bridge, through the truss, home. */
const course: readonly Gate[] = [
  { p: [-37, -25, 16], h: 1.6, r: 4.4 },
  { p: [CROSSINGS.stone, riverAt(CROSSINGS.stone), 5.4], h: W, r: 3.4 },
  { p: [-101, 8, 11], h: N, r: 3.6 },
  { p: [CROSSINGS.stone, 32, 17], h: -0.35, r: 3.6 },
  { p: [-32, riverAt(-32), 9], h: -0.15, r: 3.6 },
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
  let left = 74;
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
    const z = ground(x, y);
    // Room for the course.
    if (line.some((p) => length(sub(p, [x, y, Math.min(p[2], z + size * 3)])) < size + 5.5)) continue;
    left--;
    out.push({ ...WOOD, solid: { kind: 'bar', a: [x, y, z - 0.4], b: [x, y, z + size * 1.6], r: 0.16 + size * 0.05 } });
    if (fir) for (const [h, r] of [[1.1, 0.75], [1.9, 0.55], [2.6, 0.34]] as const) out.push({ look: 'foliage', colour: [0x3f6b3c, 0x4a7746, 0x37603e, 0x55804a][tone] as number, draw: 'fir', solid: { kind: 'ball', at: [x, y, z + size * h], r: size * r } });
    else out.push({ look: 'foliage', colour: [0x6f9a3f, 0x83a848, 0x5f8d3d, 0x94a94a][tone] as number, draw: 'crown', solid: { kind: 'ball', at: [x, y, z + size * 2.1], r: size } });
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

export const bridges: PlaceDef = {
  id: 'bridges',
  half: [115, 75],
  ceiling: 80,
  ground,
  water: 0,
  things: [...stone(CROSSINGS.stone), ...truss(CROSSINGS.truss), ...suspension(CROSSINGS.suspension), ...trees(), ...extras()],
  wind: [1.4, 0.6, 0],
  gust: 0.8,
  course,
  edition: 2,
  passages: [
    ...[-16, 0, 16].map((d) => ({ p: [CROSSINGS.stone, riverAt(CROSSINGS.stone) + d, 4.4], h: 0, r: 6 }) as const),
    { p: [CROSSINGS.truss, riverAt(CROSSINGS.truss), 5], h: 0, r: 11 },
    { p: [CROSSINGS.truss, riverAt(CROSSINGS.truss), 14.8], h: Math.PI / 2, r: 4.2 },
    { p: [CROSSINGS.suspension, riverAt(CROSSINGS.suspension), 4], h: 0, r: 13 }
  ],
  view: { from: [-116, -14, 21], to: [-40, 2, 8] },
  pilot: [-46, -52],
  start
};
export { FIELD };
