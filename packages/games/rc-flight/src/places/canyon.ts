/**
 * High-rise canyon: streets between tall houses, footbridges high above them, an elevated railway, a house one flies through, a building site with
 * a turning crane, washing lines and roof gardens, a roof to land on. An invented town, after no real skyline.
 */
import { createRng } from '@wp/game-core';
import type { Gate } from '../course';
import { RINGS } from '../figures';
import { once } from '../lazy';
import type { Vec3 } from '../math';
import type { Mover, PlaceDef, Strip, Thing } from '../place';
import { along, ball, bar, box, outer, tree, woods } from './build';

type Paint = Omit<Thing, 'solid'>;
type Span = readonly [number, number];
/** Blocks between the streets, along x and y. Avenues run along x at y = −55, 0 and 55, streets along y at x = −60, 0 and 60. */
export const COLS: readonly Span[] = [[-111, -69], [-51, -9], [9, 51], [69, 111]];
export const ROWS: readonly Span[] = [[-100, -64], [-46, -12], [12, 46], [64, 100]];

const PANES = { look: 'gloss', colour: 0x2f4658, soft: true } as const;
const STEEL = { look: 'metal', colour: 0x7d8b93 } as const;
const CONCRETE = { look: 'concrete', colour: 0xb9b3a6 } as const;
const GREY = { look: 'metal', colour: 0xa3abb0 } as const;

interface House {
  readonly x: Span;
  readonly y: Span;
  readonly high: number;
  readonly look: Paint['look'];
  readonly colour: number;
  /** Windows in bands around the house, in upright strips, or a skin of glass with thin lines. */
  readonly style: 'bands' | 'strips' | 'glass';
  /** Upper parts that stand back: height at which they begin and how far they stand back. */
  readonly steps?: readonly (readonly [number, number])[];
  readonly top?: 'garden' | 'tank' | 'plant' | 'mast' | 'bare';
}

function part(h: House, inset: number, from: number, to: number): Thing[] {
  const [x0, x1, y0, y1] = [h.x[0] + inset, h.x[1] - inset, h.y[0] + inset, h.y[1] - inset];
  const out: Thing[] = [box({ look: h.look, colour: h.colour, deck: true }, [x0, x1], [y0, y1], [from, to])];
  const e = 0.06;
  if (h.style === 'strips') {
    const across = (a: number, b: number) => along(a + 0.8, b - 0.8, Math.max(2, Math.round((b - a) / 4.2)));
    const z: Span = [Math.max(4.6, from + 1), to - 1.4];
    for (const [a, b] of across(x0, x1)) out.push(box(PANES, [a + 0.7, b - 0.7], [y0 - e, y1 + e], z));
    for (const [a, b] of across(y0, y1)) out.push(box(PANES, [x0 - e, x1 + e], [a + 0.7, b - 0.7], z));
    return out;
  }
  const line = h.style === 'glass' ? ({ look: 'metal', colour: 0xdfe6e8, soft: true } as const) : PANES;
  const [step, tall] = h.style === 'glass' ? [5, 0.35] : [4, 1.9];
  for (let z = Math.max(4.8, from + 1.2); z + tall < to - 0.6; z += step) out.push(box(line, [x0 - e, x1 + e], [y0 - e, y1 + e], [z, z + tall]));
  // Piers between the windows of the brick houses.
  if (h.style === 'bands') {
    const pier = { look: h.look, colour: h.colour, soft: true } as const;
    const z: Span = [Math.max(3.6, from), to - 0.1];
    for (const [a] of along(x0, x1, Math.max(2, Math.round((x1 - x0) / 4))).slice(1)) out.push(box(pier, [a - 0.45, a + 0.45], [y0 - 0.1, y1 + 0.1], z));
    for (const [a] of along(y0, y1, Math.max(2, Math.round((y1 - y0) / 4))).slice(1)) out.push(box(pier, [x0 - 0.1, x1 + 0.1], [a - 0.45, a + 0.45], z));
  }
  return out;
}

function house(h: House, rng: () => number): Thing[] {
  const steps = [[0, 0] as const, ...(h.steps ?? [])];
  const out = steps.flatMap(([from, inset], i) => part(h, inset, i ? from : -0.5, steps[i + 1]?.[0] ?? h.high));
  // Shop fronts at the street.
  out.push(box({ look: 'plaster', colour: 0x9a9184 }, [h.x[0] - 0.25, h.x[1] + 0.25], [h.y[0] - 0.25, h.y[1] + 0.25], [-0.5, 3.6]), box(PANES, [h.x[0] - 0.29, h.x[1] + 0.29], [h.y[0] - 0.29, h.y[1] + 0.29], [0.7, 2.4]), box({ look: 'glow', colour: 0xf3dca2, soft: true }, [h.x[0] - 0.3, h.x[1] + 0.3], [h.y[0] - 0.3, h.y[1] + 0.3], [2.6, 2.9]));
  const inset = steps[steps.length - 1]![1];
  const [x0, x1, y0, y1] = [h.x[0] + inset, h.x[1] - inset, h.y[0] + inset, h.y[1] - inset];
  const [cx, cy, z] = [(x0 + x1) / 2, (y0 + y1) / 2, h.high];
  if (h.top === 'bare') return out;
  if (h.top === 'garden') {
    out.push(box({ look: 'grass', colour: 0x7fa34a, deck: true }, [x0 + 0.8, x1 - 0.8], [y0 + 0.8, y1 - 0.8], [z, z + 0.25]));
    for (let k = 0; k < 4; k++) out.push(...tree([x0 + 2.5 + rng() * (x1 - x0 - 5), y0 + 2.5 + rng() * (y1 - y0 - 5), z + 0.2], 0.9 + rng() * 0.5, false, k));
    out.push(box({ look: 'wood', colour: 0xa97d4f }, [cx - 1.2, cx + 1.2], [y0 + 1.2, y0 + 1.7], [z + 0.25, z + 0.7]));
  } else if (h.top === 'tank') {
    for (const [a, b] of [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]] as const) out.push(bar(STEEL, [cx + a, cy + b, z], [cx + a, cy + b, z + 2.6], 0.12));
    out.push(bar({ look: 'wood', colour: 0x8a6340 }, [cx, cy, z + 3.6], [cx, cy, z + 5], 1.7), ball({ look: 'wood', colour: 0x6d4c30 }, [cx, cy, z + 5.4], 1.6));
  } else if (h.top === 'mast') out.push(box(GREY, [cx - 2, cx + 2], [cy - 2, cy + 2], [z, z + 2.4]), bar(STEEL, [cx, cy, z + 2.4], [cx, cy, z + 13], 0.18), ball({ look: 'glow', colour: 0xe0503c, soft: true }, [cx, cy, z + 13.2], 0.3));
  // Machines for air on most roofs.
  if (h.top !== 'mast') for (let k = 0; k < 2; k++) out.push(box(GREY, [x0 + 1 + k * 3.4, x0 + 3.6 + k * 3.4], [y1 - 3.4, y1 - 1.2], [z, z + 1.7]));
  return out;
}

const ROOF = 26;
/** Middle of the rings on the roof to land on. */
export const TARGET: Vec3 = [-37, -29, ROOF];
const B = { look: 'brick', style: 'bands' } as const;
const list: readonly House[] = [
  // South of the main avenue: the roof to land on.
  { x: [-50, -10], y: [-45, -13], high: ROOF, look: 'plaster', colour: 0xd9cbb0, style: 'bands', top: 'bare' },
  { x: [71, 90], y: [-45, -13], high: 58, look: 'glass', colour: 0x7fa9bf, style: 'glass', top: 'mast' },
  { x: [94, 110], y: [-45, -20], high: 31, ...B, colour: 0xa8604c, top: 'tank' },
  // North of it: two houses with an alley for washing lines, then the feet of the house over the street.
  { x: [-50, -34], y: [13, 45], high: 24, ...B, colour: 0xb4714f, top: 'garden' },
  { x: [-26, -10], y: [13, 45], high: 34, ...B, colour: 0xc99a72, top: 'tank' },
  { x: [10, 30], y: [13, 45], high: 47, look: 'plaster', colour: 0xe6dcc6, style: 'strips', steps: [[30, 2.5], [41, 5]], top: 'mast' },
  { x: [36, 50], y: [13, 45], high: 60, look: 'concrete', colour: 0xc6cdd0, style: 'strips', top: 'bare' },
  { x: [70, 84], y: [13, 45], high: 60, look: 'concrete', colour: 0xc6cdd0, style: 'strips', top: 'bare' },
  { x: [90, 110], y: [14, 44], high: 40, look: 'glass', colour: 0x86b8b0, style: 'glass', top: 'garden' },
  // Beyond the northern avenue.
  { x: [-110, -90], y: [65, 98], high: 33, ...B, colour: 0xa8604c, top: 'tank' }, { x: [-86, -70], y: [65, 90], high: 52, look: 'glass', colour: 0x7fa9bf, style: 'glass', top: 'mast' },
  { x: [-50, -30], y: [65, 96], high: 45, look: 'plaster', colour: 0xd9b48c, style: 'strips', steps: [[28, 2], [38, 4]], top: 'tank' }, { x: [-26, -10], y: [65, 92], high: 29, ...B, colour: 0x9c6a58, top: 'garden' },
  { x: [10, 32], y: [65, 96], high: 66, look: 'glass', colour: 0x6f95b5, style: 'glass', steps: [[48, 3]], top: 'mast' }, { x: [36, 50], y: [65, 90], high: 38, ...B, colour: 0xc99a72, top: 'tank' },
  { x: [70, 110], y: [65, 96], high: 27, look: 'plaster', colour: 0xe6dcc6, style: 'bands', top: 'garden' },
  // Beyond the railway.
  { x: [-110, -88], y: [-98, -65], high: 41, look: 'plaster', colour: 0xc9d3d0, style: 'strips', top: 'tank' }, { x: [-84, -70], y: [-96, -65], high: 25, ...B, colour: 0xb4714f, top: 'garden' },
  { x: [-50, -28], y: [-98, -65], high: 55, look: 'glass', colour: 0x86b8b0, style: 'glass', top: 'mast' }, { x: [-24, -10], y: [-92, -65], high: 36, ...B, colour: 0xa8604c, top: 'tank' },
  { x: [10, 50], y: [-96, -65], high: 30, look: 'plaster', colour: 0xd9cbb0, style: 'bands', steps: [[20, 3]], top: 'garden' },
  { x: [70, 88], y: [-98, -65], high: 49, look: 'concrete', colour: 0xc6cdd0, style: 'strips', top: 'mast' }, { x: [92, 110], y: [-94, -65], high: 34, ...B, colour: 0x9c6a58, top: 'tank' }
];

/** Bridges between houses: glass tubes with a floor and a roof. Along x over a street, or along y over an avenue. */
const tube = (flat: boolean, at: number, [a, b]: Span, z: number): Thing[] => {
  const piece = (p: Paint, half: number, h: Span): Thing => (flat ? box(p, [a, b], [at - half, at + half], h) : box(p, [at - half, at + half], [a, b], h));
  return [piece(STEEL, 1.7, [z - 0.35, z]), piece({ look: 'glass', colour: 0x9fc4d2 }, 1.45, [z, z + 2.6]), piece(STEEL, 1.7, [z + 2.6, z + 2.9])];
};

const SITE = { x: [13, 47], y: [-43, -15], floors: 5, high: 5.6 } as const;
export const CRANE: Vec3 = [49.2, -13.6, 60];
function site(): Thing[] {
  const out: Thing[] = [];
  const { x, y, floors, high } = SITE;
  for (let k = 1; k <= floors; k++) for (const s of along(x[0], x[1], 3)) out.push(box({ ...CONCRETE, deck: true }, s, k === floors ? [y[0], y[0] + 18] : y, [k * high - 0.3, k * high]));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const [cx, cy] = [x[0] + 0.8 + (i * (x[1] - x[0] - 1.6)) / 3, y[0] + 0.8 + (j * (y[1] - y[0] - 1.6)) / 2];
    out.push(box(CONCRETE, [cx - 0.35, cx + 0.35], [cy - 0.35, cy + 0.35], [0, (j === 2 ? floors - 1 : floors) * high]));
  }
  // The mast of the crane.
  const [mx, my, mz] = CRANE;
  for (const [a, b] of [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]] as const) out.push(bar({ look: 'gloss', colour: 0xe3b02e }, [mx + a, my + b, 0], [mx + a, my + b, mz], 0.12));
  for (let z = 0; z < mz - 2; z += 4) out.push(bar({ look: 'gloss', colour: 0xe3b02e }, [mx - 0.7, my - 0.7, z], [mx + 0.7, my - 0.7, z + 4], 0.07), bar({ look: 'gloss', colour: 0xe3b02e }, [mx + 0.7, my + 0.7, z], [mx - 0.7, my + 0.7, z + 4], 0.07));
  for (const [a, b] of [[16, -20], [22, -36], [40, -22]] as const) out.push(box({ look: 'plywood', colour: 0xc99a5e }, [a - 1.4, a + 1.4], [b - 0.8, b + 0.8], [0, 1.2]));
  return out;
}

/** Square and park west of the town, the railway's viaduct, washing lines. */
function streets(): Thing[] {
  const out: Thing[] = [];
  for (const x of COLS) for (const y of ROWS) out.push(box({ look: 'paving', colour: 0xb7b1a6, deck: true }, [x[0] - 1.6, x[1] + 1.6], [y[0] - 1.6, y[1] + 1.6], [-0.4, 0.15]));
  // The park: grass, trees, a pavilion. The square: a market hall and benches.
  out.push(box({ look: 'grass', colour: 0x7fa34a, deck: true }, [-110, -70], [13, 45], [0.1, 0.25]));
  for (const [i, [x, y]] of ([[-106, 18], [-99, 40], [-92, 24], [-84, 41], [-76, 20], [-73, 38], [-103, 29], [-88, 33]] as const).entries()) out.push(...tree([x, y, 0.2], 1.7 + (i % 3) * 0.35, i % 4 === 3, i % 4));
  out.push(box({ look: 'plaster', colour: 0xe6dcc6 }, [-83, -77], [27, 32], [0.2, 3]), { look: 'tiles', colour: 0x8f4632, solid: { kind: 'gable', at: [-80, 29.5, 3], half: [3.6, 3.1, 2], yaw: 0 } });
  for (const x of along(-106, -76, 5)) for (const y of [-40, -28]) out.push(bar(STEEL, [x[0], y, 0], [x[0], y, 4.6], 0.14));
  out.push(box({ look: 'metal', colour: 0x4f8f8a, deck: true }, [-107, -81], [-41, -27], [4.6, 4.9]));
  for (const [i, x] of [-104, -98, -92, -86].entries()) out.push(box({ look: 'boards', colour: [0xb8423a, 0xe3b02e, 0x3f7d8c, 0x7fa34a][i]! }, [x - 1.6, x + 1.6], [-36, -32], [0.15, 1.3]));
  // Street trees and lamps along the main avenue.
  for (let x = -104; x < 112; x += 12) {
    if ([-60, 0, 60].some((s) => Math.abs(x - s) < 12)) continue;
    for (const s of [-1, 1]) out.push(bar(STEEL, [x, s * 11.2, 0], [x, s * 11.2, 5], 0.08), ball({ look: 'glow', colour: 0xfff1c4 }, [x, s * 11.2, 5.2], 0.25));
  }
  // The elevated railway: a deck on single columns.
  for (const s of along(-134, 134, 16)) out.push(box({ ...CONCRETE, deck: true }, s, [-57.6, -52.4], [6.6, 7.2]));
  for (let x = -126; x <= 126; x += 18) if ([-60, 0, 60].every((c) => Math.abs(x - c) > 5)) out.push(bar(CONCRETE, [x, -55, 0], [x, -55, 6.4], 0.8));
  // Washing lines in the alley.
  const cloth = [0xf2f0e8, 0xc9584a, 0x5f8fae, 0xe3c25a, 0x7fa37a];
  for (const [i, [y, z]] of ([[17, 8], [22, 14], [27, 9.5], [32, 18], [37, 12], [42, 8.5]] as const).entries()) {
    out.push(bar({ look: 'plain', colour: 0xe8e4d8 }, [-34, y, z], [-26, y, z], 0.03));
    for (let k = 0; k < 5; k++) out.push(box({ look: 'fabric', colour: cloth[(i + k) % 5]!, soft: true }, [-33.2 + k * 1.45, -32.2 + k * 1.45], [y - 0.03, y + 0.03], [z - 1.1 - (k % 2) * 0.4, z]));
  }
  return out;
}

/** The railway ends in two stations. */
function stations(): Thing[] {
  const out: Thing[] = [];
  for (const s of [-1, 1]) {
    const x: Span = s < 0 ? [-172, -132] : [132, 172];
    out.push(box({ look: 'brick', colour: 0xa8604c }, x, [-72, -59.5], [0, 26]), box({ look: 'brick', colour: 0xa8604c }, x, [-50.5, -40], [0, 26]), box({ look: 'brick', colour: 0xa8604c }, x, [-59.5, -50.5], [13, 26]));
    out.push(box({ look: 'plain', colour: 0x15181b, soft: true }, s < 0 ? [-134.2, -134] : [134, 134.2], [-59.5, -50.5], [7.2, 13]));
  }
  return out;
}
/** Outer blocks, x and y, around the high ones. */
export const OUTER = 172;
const RIMS: readonly Span[] = [[-160, -118], [118, 160]];
/** Lower quarters around the high-rises: houses of four to eight floors with courtyards. Beyond them there is only park. */
function suburbs(): Thing[] {
  const rng = createRng(6021);
  const out: Thing[] = [];
  const quarter = (x: Span, y: Span) => {
    out.push(box({ look: 'paving', colour: 0xb7b1a6, deck: true }, [x[0] - 1.6, x[1] + 1.6], [y[0] - 1.6, y[1] + 1.6], [-0.4, 0.15]));
    const [w, d] = [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2];
    for (const a of [0, 1]) for (const b of [0, 1]) {
      const high = 12 + rng.int(0, 4) * 3.4;
      const colour = [0xc98f6a, 0xd9cbb0, 0xb4714f, 0xc6cdd0, 0xe0c890][rng.int(0, 4)]!;
      const [u, v]: [Span, Span] = [[x[0] + a * w + 1, x[0] + (a + 1) * w - 3], [y[0] + b * d + 1, y[0] + (b + 1) * d - 3]];
      if (v[1] - v[0] < 5) continue;
      out.push(box({ look: a === b ? 'brick' : 'plaster', colour, deck: true }, u, v, [0, high]));
      for (let z = 4.4; z < high - 2; z += 3.4) out.push(box(PANES, [u[0] - 0.06, u[1] + 0.06], [v[0] - 0.06, v[1] + 0.06], [z, z + 1.6]));
    }
  };
  for (const y of [ROWS[0]!, [-34, -12], ROWS[2]!, ROWS[3]!] as Span[]) for (const x of [[-171, -129], [129, 171]] as Span[]) if (y !== ROWS[0]) quarter(x, y); else quarter(x, [-100, -76]);
  for (const y of RIMS) for (const x of [[-171, -129], ...COLS, [129, 171]] as Span[]) quarter(x, y);
  return out;
}
/** The park round the town: a clear meadow, trees only low and far apart where the town ends, and woods beyond the edge. */
const park = (): Thing[] => woods(6022, 56, [-300, 300], [-290, 290], () => 0, (x, y) => outer(x, y, [282, 272]));

const PAINT = { look: 'plain', colour: 0xf2f0e8 } as const;
/** Dark on the light roof. */
const INK = { look: 'plain', colour: 0x2f3a44 } as const;
const asphalt = (from: readonly [number, number], to: readonly [number, number], width: number): Strip[] => [{ look: 'asphalt', colour: 0x6f7478, width, z: 0, points: [from, to] }];
const ring = (r: number, n = 28): (readonly [number, number])[] => Array.from({ length: n + 1 }, (_, k) => [TARGET[0] + r * Math.cos((k / n) * 2 * Math.PI), TARGET[1] + r * Math.sin((k / n) * 2 * Math.PI)]);
const strips: readonly Strip[] = [
  ...asphalt([-176, 0], [176, 0], 328),
  // Four roads lead out through the park.
  ...asphalt([-320, 0], [-176, 0], 9), ...asphalt([176, 0], [320, 0], 9), ...asphalt([0, 164], [0, 320], 9), ...asphalt([0, -320], [0, -164], 9),
  ...[-55, 0, 55].flatMap((y): Strip[] => [{ ...PAINT, width: 0.25, dash: 3, z: 0.015, points: [[-174, y], [174, y]] }]),
  ...[-60, 0, 60].flatMap((x): Strip[] => [{ ...PAINT, width: 0.25, dash: 3, z: 0.015, points: [[x, -162], [x, 162]] }]),
  // Crossings for walkers on the main avenue.
  ...[-68, -52, -8, 8, 52, 68].flatMap((x): Strip[] => Array.from({ length: 8 }, (_, k): Strip => ({ ...PAINT, width: 0.7, z: 0.02, points: [[x - 1.4, -8.4 + k * 2.4], [x + 1.4, -8.4 + k * 2.4]] }))),
  // Rails, and the rings on the roof.
  ...[-0.55, 0.55].map((s): Strip => ({ look: 'metal', colour: 0xc3c9cc, width: 0.14, z: 7.22, points: [[-134, -55 + s], [134, -55 + s]] })),
  ...RINGS.map(([r]): Strip => ({ ...INK, width: 0.5, z: ROOF, points: ring(r) })),
  { ...INK, width: 0.3, z: ROOF, points: [[TARGET[0] - 7.5, TARGET[1]], [TARGET[0] + 7.5, TARGET[1]]] }, { ...INK, width: 0.3, z: ROOF, points: [[TARGET[0], TARGET[1] - 5.5], [TARGET[0], TARGET[1] + 5.5]] }
];

/** The train on the viaduct: one way every 38 seconds, there and back. */
const EVERY = 38;
const FAR = 158;
export function trainAt(seconds: number): { readonly x: number; readonly east: boolean } | null {
  const t = seconds + 4;
  const n = Math.floor(t / EVERY);
  const way = (t - n * EVERY) * 12;
  const east = n % 2 === 0;
  return way > 2 * FAR ? null : { x: (east ? 1 : -1) * (way - FAR), east };
}
const wagon = (x: number): Thing[] => [
  box({ look: 'gloss', colour: 0xe8e4d8 }, [x - 4, x + 4], [-1.25, 1.25], [0.5, 2.9]), box({ look: 'gloss', colour: 0x2a7f86, soft: true }, [x - 4.03, x + 4.03], [-1.28, 1.28], [0.7, 1.15]),
  box({ look: 'gloss', colour: 0x24384a, soft: true }, [x - 3.7, x + 3.7], [-1.27, 1.27], [1.5, 2.4]), box({ look: 'metal', colour: 0x4a4f55 }, [x - 3.6, x + 3.6], [-0.9, 0.9], [0.05, 0.5])
];
const train: Mover = {
  id: 'train', things: [...wagon(8.4), ...wagon(0), ...wagon(-8.4)],
  pose: (t) => {
    const at = trainAt(t);
    return at && { p: [at.x, -55, 7.25], h: at.east ? 0 : Math.PI };
  },
  // Heard on its rails; it does not whistle in town.
  rail: () => 0
};
/** The crane's arm turns slowly, its hook hangs over the site or the streets beside it. */
const crane: Mover = {
  id: 'crane',
  things: [
    box({ look: 'gloss', colour: 0xe3b02e }, [-10, 26], [-0.5, 0.5], [0.2, 1.1]), box(CONCRETE, [-10, -7], [-0.9, 0.9], [-1.2, 0.4]), box({ look: 'gloss', colour: 0xe8e4d8 }, [-1, 1], [0.6, 2], [-1, 1]),
    bar({ look: 'gloss', colour: 0xe3b02e }, [0, 0, 1], [0, 0, 5.5], 0.3), bar(STEEL, [0, 0, 5.4], [18, 0, 1.1], 0.06), bar(STEEL, [0, 0, 5.4], [-8, 0, 1.1], 0.06),
    bar({ look: 'rubber', colour: 0x24262b }, [17, 0, -9], [17, 0, 0.3], 0.05), box({ look: 'plywood', colour: 0xc99a5e }, [15.6, 18.4], [-0.8, 0.8], [-10.4, -9])
  ],
  pose: (t) => ({ p: CRANE, h: 0.6 + t * 0.055 })
};
/** A cradle for cleaning windows goes up and down a house. Nobody is in it. */
const cradle: Mover = {
  id: 'cradle',
  things: [box({ look: 'gloss', colour: 0xb8423a }, [-0.45, 0.45], [-1.7, 1.7], [0, 0.9]), bar(STEEL, [0, -1.4, 0.9], [0, -1.4, 26], 0.03), bar(STEEL, [0, 1.4, 0.9], [0, 1.4, 26], 0.03)],
  pose: (t) => ({ p: [-9.4, 29, 7.9 + 4.5 * Math.sin(t * 0.09)], h: 0 })
};
/** An airship that circles over the roofs. */
const airship: Mover = {
  id: 'airship',
  things: [
    { look: 'fabric', colour: 0xe8e4d8, solid: { kind: 'bar', a: [-6, 0, 0], b: [6, 0, 0], r: 3.2 } }, ball({ look: 'fabric', colour: 0xe8e4d8 }, [-6, 0, 0], 3.2), ball({ look: 'fabric', colour: 0xc9584a }, [6, 0, 0], 3.2),
    box({ look: 'gloss', colour: 0x2b6f8f }, [-1.6, 2.4], [-0.7, 0.7], [-4.4, -3.1]), box({ look: 'fabric', colour: 0xc9584a }, [-10.6, -7.4], [-0.12, 0.12], [-4, 4]), box({ look: 'fabric', colour: 0xc9584a }, [-10.6, -7.4], [-4, 4], [-0.12, 0.12])
  ],
  pose: (t) => ({ p: [82 * Math.cos(t * 0.035), 62 * Math.sin(t * 0.035), 84 + 2 * Math.sin(t * 0.11)], h: Math.atan2(62 * Math.cos(t * 0.035), -82 * Math.sin(t * 0.035)) })
};
/** Way round a block in the right-hand lane, with rounded corners. */
function lap([x0, x1]: Span, [y0, y1]: Span, way: number): { readonly p: Vec3; readonly h: number } {
  const r = 5;
  const [w, d] = [x1 - x0 - 2 * r, y1 - y0 - 2 * r];
  const arc = (Math.PI / 2) * r;
  let s = ((way % (2 * (w + d) + 4 * arc)) + 2 * (w + d) + 4 * arc) % (2 * (w + d) + 4 * arc);
  for (const [px, py, h, long] of [[x0 + r, y0, 0, w], [x1, y0 + r, Math.PI / 2, d], [x1 - r, y1, Math.PI, w], [x0, y1 - r, -Math.PI / 2, d]] as const) {
    if (s <= long) return { p: [px + Math.cos(h) * s, py + Math.sin(h) * s, 0.05], h };
    s -= long;
    if (s <= arc) {
      const a = s / r;
      const [ex, ey] = [px + Math.cos(h) * long, py + Math.sin(h) * long];
      return { p: [ex + Math.cos(h) * r * Math.sin(a) - Math.sin(h) * r * (1 - Math.cos(a)), ey + Math.sin(h) * r * Math.sin(a) + Math.cos(h) * r * (1 - Math.cos(a)), 0.05], h: h + a };
    }
    s -= arc;
  }
  return { p: [x0 + r, y0, 0.05], h: 0 };
}
const car = (id: string, colour: number, x: Span, y: Span, speed: number, ahead: number): Mover => ({
  id,
  things: [
    box({ look: 'gloss', colour }, [-2.1, 2.1], [-0.9, 0.9], [0.35, 1.05]), box({ look: 'glass', colour: 0x36536b }, [-1.3, 0.9], [-0.78, 0.78], [1.05, 1.6]), box({ look: 'gloss', colour, soft: true }, [-1.1, 0.7], [-0.8, 0.8], [1.58, 1.66]),
    ...[-1.3, 1.3].map((u): Thing => bar({ look: 'rubber', colour: 0x24262b }, [u, -0.75, 0.36], [u, 0.75, 0.36], 0.36))
  ],
  pose: (t) => lap(x, y, t * speed + ahead)
});

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const course: readonly Gate[] = [
  { p: [-72, 0, 8], h: E, r: 4 },
  { p: [-17, 0, 11], h: E, r: 4 },
  { p: [0, 17, 13], h: N, r: 4 },
  { p: [0, 38, 15], h: N, r: 4 },
  { p: [-17, 55, 17], h: W, r: 4 },
  { p: [-43, 55, 17], h: W, r: 4 },
  { p: [-60, 38, 15.4], h: S, r: 4 },
  { p: [-60, -38, 15.4], h: S, r: 4 },
  { p: [-43, -55, 17.5], h: E, r: 4 },
  { p: [43, -55, 21], h: E, r: 4 },
  { p: [60, -38, 23.5], h: N, r: 4 },
  { p: [60, 38, 33], h: N, r: 4 },
  { p: [43, 55, 38], h: W, r: 4 }
];

const rng = createRng(88);
const everything = once((): Thing[] => [
  ...streets(), ...list.flatMap((h) => house(h, () => rng.next())), ...site(), ...stations(), ...suburbs(), ...park(),
  // The house over the street: both towers carry a part that joins them.
  box({ look: 'concrete', colour: 0xc6cdd0, deck: true }, [36, 84], [15, 43], [44, 60.4]), ...[47.2, 51.2, 55.2].map((z) => box(PANES, [50, 70], [14.94, 43.06], [z, z + 1.9])),
  ...tube(true, 20, [-10, 10], 24), ...tube(false, -22, [-13, 13], 20), ...tube(true, 80, [-70, -50], 21), ...tube(false, 80, [-13, 13], 34), ...tube(true, -80, [-10, 10], 26)
]);
export const canyon: PlaceDef = {
  id: 'canyon',
  half: [222, 212],
  ceiling: 115,
  ground: () => 0,
  water: -5,
  get things() {
    return everything();
  },
  movers: [train, crane, cradle, airship, car('car-red', 0xb8423a, [-65, 5], [-5, 50], 7, 0), car('car-blue', 0x3f6f8f, [-65, 5], [-5, 50], 7, 90), car('car-yellow', 0xe3b02e, [-5, 65], [5 - 10, 50], 6, 40), car('car-white', 0xe8e4d8, [55, 125], [-5, 60], 6.5, 10)],
  strips,
  green: (x, y) => Math.abs(x) > 177 || Math.abs(y) > 165,
  // Streets along the wind draw it together, houses keep it off the others; above the roofs it blows freely.
  shelter: ([x, y, z]) => (z > 62 || Math.abs(x) > OUTER || Math.abs(y) > 160 ? 1 : [-55, 0, 55].some((s) => Math.abs(y - s) < 11) ? 1.15 : 0.45),
  target: TARGET,
  round: [0, 0, 78],
  wind: [-1.7, 0.3, 0],
  gust: 0.8,
  course,
  edition: 1,
  passages: [
    { p: [60, 29, 30], h: N, r: 9 }, { p: [0, 20, 15], h: N, r: 8 }, { p: [-22, 0, 11], h: E, r: 8.5 }, { p: [80, 0, 22], h: E, r: 11 }, { p: [-60, 80, 12], h: N, r: 8.5 }, { p: [0, -80, 15], h: N, r: 8.5 },
    { p: [-30, 29, 6], h: N, r: 3.8 },
    // Between the floors of the building site.
    ...[0, 1, 2, 3].map((k): Gate => ({ p: [30, -29, (k + 0.5) * SITE.high], h: E, r: 2.7 }))
  ],
  view: { from: [-150, -52, 58], to: [0, 6, 14] },
  pilot: [-114, -13],
  sock: [-112, 14],
  start: { p: [-112, 0, 1.9], h: E }
};
