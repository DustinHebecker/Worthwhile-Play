/**
 * Town: a market square with a town hall one flies through below its clock, rows of old houses, a hospital with a roof to land on, a fire station, a
 * stadium, a park with a pond. Early on a holiday: the streets are empty but for three decorated carts that practise for the parade. An invented town.
 */
import type { Gate } from '../course';
import { RINGS } from '../figures';
import { once } from '../lazy';
import { clamp, type Vec3 } from '../math';
import type { Mover, PlaceDef, Strip, Thing } from '../place';
import { lineOf } from '../course';
import { along, ball, bar, box, outer, tree, woods } from './build';
import { houses, type House } from './village';

type Span = readonly [number, number];
const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
export const POND = { x: -84, y: -48, r: 15 } as const;
export const WATER = -0.9;
/** Level, but for the pond and hills far out. */
export const ground = (x: number, y: number): number => 9 * smooth((Math.hypot(x / 1.2, y) - 190) / 90) - 4 * smooth((POND.r + 2 - Math.hypot(x - POND.x, y - POND.y)) / 6);

const PANES = { look: 'gloss', colour: 0x2f4658, soft: true } as const;
const LIT = { look: 'glow', colour: 0xf6e9c8, soft: true } as const;
const STEEL = { look: 'metal', colour: 0x7d8b93 } as const;
const STONE = { look: 'concrete', colour: 0xcabfa6 } as const;
const TIMBER = { look: 'wood', colour: 0x5d4433, soft: true } as const;
const TILES = [0xa9503a, 0x8f4632, 0xb4643f, 0x6d5a56] as const;

/** An old house with its gable to the side: two or three floors, timber on the upper ones, a shop below. */
function townhouse(x: Span, y: Span, high: number, wall: number, k: number, ridge: 'x' | 'y'): Thing[] {
  const [cx, cy] = [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2];
  const [hx, hy] = [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2];
  const e = 0.06;
  const out: Thing[] = [box({ look: 'plaster', colour: wall }, x, y, [-0.3, high]), box({ look: 'plaster', colour: 0x8d8474 }, [x[0] - 0.12, x[1] + 0.12], [y[0] - 0.12, y[1] + 0.12], [-0.3, 3.1]), box(PANES, [x[0] - 0.16, x[1] + 0.16], [y[0] - 0.16, y[1] + 0.16], [0.8, 2.4])];
  for (let z = 4.2; z + 1.3 < high; z += 3.1) {
    // Windows, every third row of them lit in the evening.
    const paint = (k + Math.round(z)) % 3 ? PANES : LIT;
    for (const [a, b] of along(x[0] + 0.5, x[1] - 0.5, Math.max(2, Math.round(hx)))) out.push(box(paint, [(a + b) / 2 - 0.5, (a + b) / 2 + 0.5], [y[0] - e, y[1] + e], [z, z + 1.3]));
    out.push(box(TIMBER, [x[0] - 0.09, x[1] + 0.09], [y[0] - 0.09, y[1] + 0.09], [z - 0.95, z - 0.7]));
  }
  out.push({ look: 'tiles', colour: TILES[k % 4]!, solid: { kind: 'gable', at: [cx, cy, high - 0.02], half: ridge === 'x' ? [hx + 0.3, hy + 0.4, hy * 0.85] : [hy + 0.3, hx + 0.4, hx * 0.85], yaw: ridge === 'x' ? 0 : Math.PI / 2 } });
  if (k % 2) out.push(box({ look: 'brick', colour: 0xa0604a }, [cx - 0.4, cx + 0.4], [cy - hy * 0.4 - 0.4, cy - hy * 0.4 + 0.4], [high + 1, high + hy * 0.85 + 1.2]));
  return out;
}

/** Balconies on which something can be set down: middle of each floor. */
export const BALCONIES: readonly Vec3[] = [[-27.6, 14, 7.4], [27.6, -15, 7.4], [12, -23.6, 7.4]];
const WALLS = [0xe9d9b6, 0xd9a877, 0xc9d1bd, 0xe6c6a8, 0xd3c0d0, 0xbfcfd6, 0xefe5cf, 0xd7b98e] as const;
/** The rows round the square: each leaves its street open in the middle. */
function rows(): Thing[] {
  const out: Thing[] = [];
  let k = 0;
  const wall = () => WALLS[k % WALLS.length]!;
  for (const s of [-1, 1])
    for (const [a, b, high] of [[-36, -27, 9.4], [-26.6, -18, 12.4], [-17.6, -8, 10.2], [8, 17, 12.4], [17.4, 26, 9.4], [26.4, 36, 11.4]] as const) out.push(...townhouse(s < 0 ? [-43, -30] : [30, 43], [a, b], high, wall(), k++, 'x'));
  for (const [a, b, high] of [[-27, -18, 11.4], [-17.6, -8, 9.4], [8, 16.4, 12.4], [16.8, 26, 10.2]] as const) out.push(...townhouse([a, b], [-38, -26], high, wall(), k++, 'y'));
  for (const [a, b, high] of [[-28, -18, 10.2], [18, 28, 11.4]] as const) out.push(...townhouse([a, b], [27, 38], high, wall(), k++, 'y'));
  for (const [x, y, z] of BALCONIES) {
    out.push(box({ look: 'boards', colour: 0xb08a5c, deck: true }, [x - 2.3, x + 2.3], [y - 2.3, y + 2.3], [z - 0.25, z]));
    // Two props against the wall it hangs on.
    const [u, v] = Math.abs(x) > 20 ? [Math.sign(x), 0] : [0, -1];
    for (const s of [-1.4, 1.4]) out.push(bar(STEEL, [x + u * 2.3 + v * s, y + v * 2.3 + u * s, z - 2.4], [x - u * 1.6 + v * s, y - v * 1.6 + u * s, z - 0.3], 0.08));
  }
  return out;
}

/** The town hall: an arch through its ground floor, a clock tower above. */
export const HALL = { x: 14, y: [25, 36], arch: 4.7, spring: 3.4, eaves: 15.5, top: 31 } as const;
function hall(): Thing[] {
  const { x, y: [y0, y1], arch, spring, eaves, top } = HALL;
  const mid = (y0 + y1) / 2;
  const out: Thing[] = [
    { ...STONE, solid: { kind: 'arches', at: [0, mid, 4.6], half: [(y1 - y0) / 2, x, 4.9], openings: [-9.6, 0, 9.6].map((d) => ({ y: mid + d, r: d ? 1.9 : arch, z: d ? 2.4 : spring })), yaw: Math.PI / 2 } },
    box({ look: 'plaster', colour: 0xe8d4a8 }, [-x, x], [y0, y1], [9.5, eaves]), box(STONE, [-x - 0.25, x + 0.25], [y0 - 0.25, y1 + 0.25], [9.3, 9.8]),
    { look: 'tiles', colour: 0x8f4632, solid: { kind: 'gable', at: [0, mid, eaves], half: [x + 0.4, (y1 - y0) / 2 + 0.5, 4.6] } },
    box({ look: 'plaster', colour: 0xe2cb9a }, [-2.6, 2.6], [mid - 2.6, mid + 2.6], [eaves, top - 5]), { look: 'tiles', colour: 0x5f8f86, draw: 'fir', solid: { kind: 'ball', at: [0, mid, top - 2.4], r: 3.1 } }, bar({ look: 'metal', colour: 0xd8b04a }, [0, mid, top], [0, mid, top + 3.4], 0.09)
  ];
  for (const [a, b] of along(-x + 0.8, x - 0.8, 9)) out.push(box(LIT, [(a + b) / 2 - 0.65, (a + b) / 2 + 0.65], [y0 - 0.06, y1 + 0.06], [10.9, 13.9]));
  // The clock looks to all four sides.
  for (const [u, v] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
    const at: Vec3 = [u * 2.62, mid + v * 2.62, top - 7.6];
    out.push({ look: 'glow', colour: 0xfff3d2, soft: true, solid: { kind: 'box', at, half: [u ? 0.06 : 1.5, v ? 0.06 : 1.5, 1.5] } }, { look: 'plain', colour: 0x2b2f33, soft: true, solid: { kind: 'box', at: [at[0] + u * 0.08, at[1] + v * 0.08, at[2] + 0.45], half: [0.08, 0.08, 0.6] } }, { look: 'plain', colour: 0x2b2f33, soft: true, solid: { kind: 'box', at: [at[0] + u * 0.08 + Math.abs(v) * 0.35, at[1] + v * 0.08 + Math.abs(u) * 0.35, at[2]], half: [v ? 0.42 : 0.08, u ? 0.42 : 0.08, 0.08] } });
  }
  return out;
}

/** The hospital: two wings, a glass bridge between them, a pad on the roof of the first. */
export const PAD: Vec3 = [90, 31, 14];
export const TUBE = { x: 90, y: [42, 58] as const, z: 8.6 } as const;
function hospital(): Thing[] {
  const white = { look: 'plaster', colour: 0xf0f1ec } as const;
  const out: Thing[] = [];
  for (const [y, high] of [[[20, 42], PAD[2]], [[58, 72], 17.5]] as const) {
    out.push(box({ ...white, deck: true }, [70, 110], y, [-0.3, high]));
    for (let z = 1.1; z + 1.9 < high; z += 3.3) out.push(box(Math.round(z) % 2 ? PANES : LIT, [69.94, 110.06], [y[0] - 0.06, y[1] + 0.06], [z, z + 1.7]));
    for (const [a] of along(70, 110, 8).slice(1)) out.push(box({ ...white, soft: true }, [a - 0.4, a + 0.4], [y[0] - 0.1, y[1] + 0.1], [0, high - 0.1]));
  }
  const { x, y, z } = TUBE;
  out.push(box(STEEL, [x - 1.8, x + 1.8], y, [z - 0.35, z]), box({ look: 'glass', colour: 0x9fc4d2 }, [x - 1.5, x + 1.5], y, [z, z + 2.7]), box(STEEL, [x - 1.8, x + 1.8], y, [z + 2.7, z + 3]));
  // Lamps round the pad, machines on the other roof.
  for (let k = 0; k < 8; k++) out.push(ball({ look: 'glow', colour: 0xffb347, soft: true }, [PAD[0] + 9 * Math.cos(k * 0.785), PAD[1] + 9 * Math.sin(k * 0.785), PAD[2] + 0.2], 0.22));
  for (const k of [0, 1, 2]) out.push(box({ look: 'metal', colour: 0xa3abb0 }, [75 + k * 11, 79 + k * 11], [63, 67], [17.5, 19.3]));
  return out;
}

/** The fire station with its tower for hoses, and the old warehouse with a flat roof. */
export const STORE = { x: [14, 42], y: [-80, -64], high: 9 } as const;
function station(): Thing[] {
  const brick = { look: 'brick', colour: 0xa8503c } as const;
  const out: Thing[] = [box({ ...brick, deck: true }, [60, 86], [-46, -32], [-0.3, 7]), box(brick, [86, 91], [-44, -39], [-0.3, 17]), { look: 'tiles', colour: 0x6d5a56, solid: { kind: 'gable', at: [88.5, -41.5, 17], half: [2.8, 2.8, 1.8] } }, box(LIT, [85.94, 91.06], [-43, -40], [13, 15])];
  for (const k of [0, 1, 2, 3]) out.push(box({ look: 'gloss', colour: 0xd23a2a, soft: true }, [62 + k * 6, 66.6 + k * 6], [-46.08, -45.9], [0, 4.4]), box(PANES, [62.6 + k * 6, 66 + k * 6], [-46.12, -45.92], [2.6, 3.6]));
  // An engine before it.
  out.push(box({ look: 'gloss', colour: 0xd23a2a }, [70, 77], [-53.4, -50.9], [0.6, 2.9]), box(PANES, [76.2, 77.06], [-53.2, -51.1], [1.7, 2.6]), bar(STEEL, [70.4, -52.2, 3.2], [76, -52.2, 3.5], 0.2));
  const { x, y, high } = STORE;
  out.push(box({ look: 'brick', colour: 0xb4714f, deck: true }, x, y, [-0.3, high]), box({ look: 'concrete', colour: 0x8f8b84, soft: true }, [x[0] + 0.3, x[1] - 0.3], [y[0] + 0.3, y[1] - 0.3], [high, high + 0.03]));
  for (const [a, b] of along(x[0] + 1, x[1] - 1, 7)) for (const z of [1.4, 5.2]) out.push(box(PANES, [(a + b) / 2 - 1, (a + b) / 2 + 1], [y[0] - 0.06, y[1] + 0.06], [z, z + 2]));
  return out;
}

/** The stadium: a field with a track round it, a covered stand along its north side, four masts of lamps. */
export const FIELD = { x: -93, y: 54, long: 30, wide: 19 } as const;
function stadium(): Thing[] {
  const { x, y, long, wide } = FIELD;
  const out: Thing[] = [];
  const back = y + wide + 14;
  for (let k = 0; k < 6; k++) out.push(box({ look: 'concrete', colour: k % 2 ? 0xc4c0b5 : 0xb4b0a6 }, [x - 24, x + 24], [back - 9 + k * 1.5, back], [0, 0.7 + k * 0.75]));
  for (let k = 0; k < 7; k++) out.push(bar(STEEL, [x - 24 + k * 8, back + 0.4, 0], [x - 24 + k * 8, back + 0.4, 9.6], 0.2), bar(STEEL, [x - 24 + k * 8, back + 0.4, 9.4], [x - 24 + k * 8, back - 9, 10.4], 0.14));
  out.push({ look: 'fabric', colour: 0xe8ecec, solid: { kind: 'pane', at: [x, back - 4.2, 10.3], u: [25, 0, 0], v: [0, -4.9, 0.55], thick: 0.08 } });
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const [u, v] = [x + a * (long + 5), y + b * (wide + 7)];
    out.push(bar(STEEL, [u, v, 0], [u, v, 17], 0.22), box({ look: 'glow', colour: 0xfff6d8 }, [u - 1.6, u + 1.6], [v - 0.3, v + 0.3], [17, 18.8]));
  }
  for (const s of [-1, 1]) out.push(bar({ look: 'plain', colour: 0xffffff }, [x + s * (long - 6), y - 2.4, 0], [x + s * (long - 6), y - 2.4, 1.8], 0.07), bar({ look: 'plain', colour: 0xffffff }, [x + s * (long - 6), y + 2.4, 0], [x + s * (long - 6), y + 2.4, 1.8], 0.07), bar({ look: 'plain', colour: 0xffffff }, [x + s * (long - 6), y - 2.4, 1.8], [x + s * (long - 6), y + 2.4, 1.8], 0.07));
  return out;
}

/** The church south of the square, the fountain, stalls and lamps on it, benches and a pavilion in the park. */
export const CHURCH = { x: -22, y: -72 } as const;
function around(): Thing[] {
  const { x, y } = CHURCH;
  const wall = { look: 'plaster', colour: 0xefe7d6 } as const;
  const out: Thing[] = [box(wall, [x - 9, x + 11], [y - 5, y + 5], [-0.3, 9]), { look: 'tiles', colour: 0x8f4632, solid: { kind: 'gable', at: [x + 1, y, 9], half: [10.3, 5.5, 5.4] } }, box(wall, [x - 14.4, x - 8.6], [y - 2.9, y + 2.9], [-0.3, 19]), { look: 'tiles', colour: 0x5a6a70, draw: 'fir', solid: { kind: 'ball', at: [x - 11.5, y, 22.4], r: 3.6 } }];
  for (const k of [0, 1, 2, 3]) out.push(box(LIT, [x - 6 + k * 4.4, x - 4.6 + k * 4.4], [y - 5.06, y + 5.06], [3, 7]));
  // The fountain stands off the way through the square.
  out.push(...[0, Math.PI / 4].map((yaw) => box(STONE, [-17.1, -12.9], [-13.1, -8.9], [0, 0.7], yaw)), bar(STONE, [-15, -11, 0.3], [-15, -11, 2.2], 0.45), ball({ look: 'gloss', colour: 0x9fd0e0, soft: true }, [-15, -11, 2.5], 0.5));
  for (const [u, v, colour] of [[13, 10, 0xd0543c], [18, 10, 0x3f8f7d], [13, 15, 0xe3ae2c], [18, 15, 0x3f6f9f]] as const) out.push(box({ look: 'boards', colour: 0xa97d4f }, [u - 1.5, u + 1.5], [v - 1, v + 1], [0, 1]), ...[-1.4, 1.4].map((d) => bar(STEEL, [u + d, v, 0], [u + d, v, 2.3], 0.05)), { look: 'fabric', colour, solid: { kind: 'gable', at: [u, v, 2.3], half: [1.8, 1.5, 0.8] } });
  for (const u of [-23, 23]) for (const v of [-20, 21]) out.push(bar({ look: 'metal', colour: 0x2f3a3f }, [u, v, 0], [u, v, 3.9], 0.07), ball({ look: 'glow', colour: 0xffe6b0 }, [u, v, 4.1], 0.3));
  // Lamps along the ring road.
  for (const d of [-36, -12, 12, 36]) for (const s of [-1, 1]) for (const [u, v] of [[d * 1.2, s * 56], [s * 57, d]] as const) if (!(u > 56 && v < -28)) out.push(bar({ look: 'metal', colour: 0x2f3a3f }, [u, v, 0], [u, v, 5], 0.07), ball({ look: 'glow', colour: 0xffe6b0 }, [u, v, 5.2], 0.3));
  const [px, py] = [POND.x - 24, POND.y + 6];
  for (let k = 0; k < 6; k++) out.push(bar({ look: 'wood', colour: 0xf2f0e8 }, [px + 2.6 * Math.cos(k * 1.047), py + 2.6 * Math.sin(k * 1.047), 0], [px + 2.6 * Math.cos(k * 1.047), py + 2.6 * Math.sin(k * 1.047), 3], 0.1));
  out.push({ look: 'tiles', colour: 0x5f8f86, draw: 'fir', solid: { kind: 'ball', at: [px, py, 4.4], r: 2.9 } });
  return out;
}

/** The ring road, on which the carts of the parade go round, 2.2 m/s. */
const RING: readonly (readonly [number, number])[] = [[-46, -50], [46, -50], [52, -44], [52, 44], [46, 50], [-46, 50], [-52, 44], [-52, -44]];
const EDGES = RING.map((a, i) => {
  const b = RING[(i + 1) % RING.length]!;
  return { a, b, long: Math.hypot(b[0] - a[0], b[1] - a[1]) };
});
const ROUND = EDGES.reduce((n, e) => n + e.long, 0);
export const CART_PACE = 2.2;
function onRing(metres: number): readonly [number, number] {
  let left = ((metres % ROUND) + ROUND) % ROUND;
  for (const { a, b, long } of EDGES) {
    if (left <= long) return [a[0] + ((b[0] - a[0]) * left) / long, a[1] + ((b[1] - a[1]) * left) / long];
    left -= long;
  }
  return RING[0]!;
}
const cart = (k: number, colour: number, top: readonly Thing[]): Mover => ({
  id: `cart-${k}`,
  things: [
    box({ look: 'boards', colour: 0xa97d4f }, [-2, 2], [-1, 1], [0.6, 0.9]), ...[-1.3, 1.3].map((x) => bar({ look: 'plain', colour: 0x2b2f33 }, [x, -1, 0.5], [x, 1, 0.5], 0.5)),
    box({ look: 'fabric', colour }, [-2.05, 2.05], [-1.05, 1.05], [0.25, 0.95]), ...[-1.8, 1.8].flatMap((x) => [-0.9, 0.9].map((y) => ball({ look: 'gloss', colour: [0xe3ae2c, 0xd0543c, 0x3f8f7d, 0x6f62a8][(k + (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0)) % 4]! }, [x, y, 2.3], 0.34))), ...top
  ],
  pose: (t) => {
    const [[x0, y0], [x1, y1]] = [onRing(t * CART_PACE - k * 9 + 120), onRing(t * CART_PACE - k * 9 + 123)];
    return { p: [(x0 + x1) / 2, (y0 + y1) / 2, 0], h: Math.atan2(y1 - y0, x1 - x0) };
  }
});
const carts: readonly Mover[] = [
  // A large sun, a giant teapot, a dragon: all of papier mâché.
  cart(0, 0xe3ae2c, [ball({ look: 'gloss', colour: 0xffc93c }, [0, 0, 2.5], 1.3), ...Array.from({ length: 8 }, (_, i) => bar({ look: 'gloss', colour: 0xff9d2e }, [0, 1.4 * Math.cos(i * 0.785), 2.5 + 1.4 * Math.sin(i * 0.785)], [0, 2.1 * Math.cos(i * 0.785), 2.5 + 2.1 * Math.sin(i * 0.785)], 0.14))]),
  cart(1, 0x3f6f9f, [ball({ look: 'gloss', colour: 0xe9eef2 }, [0, 0, 2.1], 1.2), bar({ look: 'gloss', colour: 0xe9eef2 }, [0.9, 0, 1.9], [1.9, 0, 2.9], 0.22), bar({ look: 'gloss', colour: 0x3f6f9f }, [0, 0, 3.2], [0, 0, 3.6], 0.3)]),
  cart(2, 0x3f8f5d, [...[-1.3, -0.5, 0.3, 1].map((x, i) => ball({ look: 'gloss', colour: 0x4fa86a }, [x, 0, 1.6 + 0.35 * i], 0.75 - 0.05 * i)), ball({ look: 'gloss', colour: 0x4fa86a }, [1.8, 0, 3.1], 0.55), bar({ look: 'gloss', colour: 0xe0503c }, [2.2, 0, 3], [2.8, 0, 2.9], 0.12)])
];

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const course: readonly Gate[] = [
  { p: [-100, 0, 8], h: E, r: 4 },
  { p: [-62, 0, 8], h: E, r: 4 },
  { p: [-34, 0, 7.5], h: E, r: 4 },
  { p: [0, 30.5, 4.2], h: N, r: 3.3 },
  { p: [26, 74, 14], h: E, r: 4 },
  { p: [90, 50.4, 4.3], h: E, r: 3.6 },
  { p: [138, 14, 13], h: S, r: 4 },
  { p: [96, -24, 13], h: W, r: 4 },
  { p: [50, -56, 11], h: W, r: 4 },
  { p: [-2, -52, 11], h: W, r: 4 },
  { p: [-56, -58, 12], h: W, r: 4 },
  { p: [-104, -26, 8], h: N, r: 4 },
  { p: [-93, 46, 9], h: N, r: 4 },
  { p: [-60, 96, 18], h: 0.2, r: 4 },
  { p: [10, 92, 22], h: E, r: 4 }
];
const start = { p: [-160, 0, 1.9] as Vec3, h: E } as const;
const PILOT = [-154, 10] as const;
const suburbs: readonly House[] = [[130, -70, 0.3], [146, -40, 1.4], [148, 60, 0.1], [132, 92, -0.4], [60, 104, 0.2], [30, 112, 1.2], [-20, 108, 0.1], [-150, -70, 0.5], [-128, -96, -0.2], [-60, -104, 0.9], [64, -98, 0.2], [100, -96, 1.3], [-150, 88, 0.4]].map(([x, y, yaw], k): House => ({ x: x!, y: y!, yaw: yaw!, long: 4.4 + (k % 3) * 0.5, wide: 3 + (k % 2) * 0.3, high: 3.2 + (k % 3) * 0.4, wall: WALLS[(k * 3) % WALLS.length]!, roof: TILES[k % 4]!, wood: k % 4 === 1 }));

/** Paved or gravelled: no grass grows there. */
export function green(x: number, y: number): boolean {
  if (Math.abs(x) < 57 && Math.abs(y) < 55) return false;
  if (x > 56 && x < 116 && y > 14 && y < 78) return false;
  return !(x > 54 && x < 96 && y > -60 && y < -26) && !(Math.abs(y) < 5.5) && !(Math.abs(x) < 5.5 && Math.abs(y) > 55) && !(x > 10 && x < 48 && y > -84 && y < -54);
}
const everything = once((): Thing[] => {
  const line = lineOf(start, course);
  const clear = (x: number, y: number, room: number) => line.every((p) => Math.hypot(p[0] - x, p[1] - y) > room);
  const free = (x: number, y: number) =>
    green(x, y) && clear(x, y, 9) && Math.hypot(x - POND.x, y - POND.y) > POND.r + 5 && Math.hypot(x - POND.x + 24, y - POND.y - 6) > 7 && !(Math.abs(x - FIELD.x) < FIELD.long + 13 && Math.abs(y - FIELD.y - 4) < FIELD.wide + 16) && Math.hypot(x - PILOT[0], y - PILOT[1]) > 24 && Math.abs(y) > 8 &&
    Math.hypot(x - CHURCH.x, y - CHURCH.y) > 19 && suburbs.every((h) => Math.hypot(x - h.x, y - h.y) > 9);
  return [
    ...hall(), ...rows(), ...hospital(), ...station(), ...stadium(), ...around(), ...houses(ground, suburbs),
    ...woods(911, 95, [-152, 152], [-118, 118], ground, free, (at, size, fir, tone) => tree(at, size * 0.85, fir, tone)),
    ...woods(912, 80, [-290, 290], [-250, 250], ground, (x, y) => outer(x, y, [258, 222]) && green(x, y))
  ];
});
const oval = (a: number, b: number): (readonly [number, number])[] => Array.from({ length: 41 }, (_, k) => [FIELD.x + a * Math.cos((k / 40) * 2 * Math.PI), FIELD.y + b * Math.sin((k / 40) * 2 * Math.PI)]);
const ring = (r: number): (readonly [number, number])[] => Array.from({ length: 33 }, (_, k) => [PAD[0] + r * Math.cos((k / 32) * 2 * Math.PI), PAD[1] + r * Math.sin((k / 32) * 2 * Math.PI)]);
const INK = { look: 'plain', colour: 0x2f6f9f } as const;
const strips: readonly Strip[] = [
  { look: 'paving', colour: 0xc2b7a2, width: 112, points: [[0, -56], [0, 56]] },
  { look: 'paving', colour: 0xb7b3aa, width: 62, points: [[86, 14], [86, 78]] }, { look: 'asphalt', colour: 0x8f9294, width: 42, points: [[75, -60], [75, -27]] }, { look: 'asphalt', colour: 0x8f9294, width: 38, points: [[29, -84], [29, -56]] },
  { look: 'asphalt', colour: 0x85888a, width: 6, z: 0.05, points: [...RING, RING[0]!].map(([x, y]) => [x, y]) },
  { look: 'asphalt', colour: 0x85888a, width: 6, points: [[-240, 0], [-56, 0]] }, { look: 'asphalt', colour: 0x85888a, width: 6, points: [[56, 0], [240, 0]] }, { look: 'asphalt', colour: 0x85888a, width: 6, points: [[0, 56], [0, 240]] }, { look: 'asphalt', colour: 0x85888a, width: 6, points: [[0, -56], [0, -240]] },
  ...[1, 0.9].map((k, i): Strip => ({ look: 'plaster', colour: i ? 0xb9553f : 0xc9654a, width: 3.4, z: 0.04 + i * 0.03, points: oval((FIELD.long + 4) * k, (FIELD.wide + 4) * k) })),
  { look: 'plain', colour: 0xf4f4ee, width: 0.3, z: 0.05, points: [[FIELD.x, FIELD.y - 13], [FIELD.x, FIELD.y + 13]] },
  ...RINGS.map(([r]): Strip => ({ ...INK, width: 0.5, z: PAD[2], points: ring(r) })),
  { ...INK, width: 0.3, z: PAD[2], points: [[PAD[0] - 7.5, PAD[1]], [PAD[0] + 7.5, PAD[1]]] }, { ...INK, width: 0.3, z: PAD[2], points: [[PAD[0], PAD[1] - 5.5], [PAD[0], PAD[1] + 5.5]] }
];
export const town: PlaceDef = {
  id: 'town',
  half: [200, 165],
  ceiling: 105,
  ground,
  water: WATER,
  lake: true,
  get things() {
    return everything();
  },
  movers: carts,
  strips,
  target: PAD,
  green,
  // Between the houses of the square it is calm.
  shelter: ([x, y, z]) => (Math.abs(x) < 43 && Math.abs(y) < 38 && z < 11 ? 0.45 : 1),
  round: [0, 0, 34],
  wind: [1.4, 0.6, 0],
  gust: 0.6,
  course,
  edition: 1,
  passages: [
    { p: [0, (HALL.y[0] + HALL.y[1]) / 2, 4], h: N, r: 4.1 }, { p: [TUBE.x, 50, 4.2], h: E, r: 4 }, { p: [-36.5, 0, 6], h: E, r: 7 }, { p: [36.5, 0, 6], h: E, r: 7 }, { p: [0, -32, 6], h: N, r: 7 }
  ],
  view: { from: [-62, -92, 48], to: [6, 14, 4] },
  pilot: PILOT,
  sock: [-162, 14],
  start
};
