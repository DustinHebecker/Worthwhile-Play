/**
 * Factory halls: two large halls with a yard between them, tanks, silos and a chimney outside. Doors at the ends and towards the yard, trusses
 * and a crane below the roof, a hole in the roof to climb out of. Own design.
 */
import { createRng } from '@wp/game-core';
import { lineOf, type Gate } from '../course';
import { once } from '../lazy';
import { length, sub, type Vec3 } from '../math';
import type { Mover, PlaceDef, Strip, Thing } from '../place';
import { along, ball, bar, box, outer, tree, woods } from './build';
import { houses } from './village';

const BRICK = { look: 'brick', colour: 0xa8604c } as const;
const LIGHT = { look: 'brick', colour: 0xc9a27e } as const;
const STEEL = { look: 'metal', colour: 0x5f7f86 } as const;
const GREY = { look: 'metal', colour: 0x9aa4a8 } as const;
const ROOF = { look: 'metal', colour: 0x77848a, deck: true } as const;
const PANES = { look: 'glass', colour: 0x9fc4d2, soft: true } as const;
const BARS = { look: 'metal', colour: 0x46585f, soft: true } as const;
const YELLOW = { look: 'gloss', colour: 0xe3b02e } as const;
const CONCRETE = { look: 'concrete', colour: 0xb9b3a6 } as const;

/** An opening in a wall: middle, half width and height. */
interface Door {
  readonly at: number;
  readonly half: number;
  readonly high: number;
}
export interface Hall {
  readonly x: readonly [number, number];
  readonly y: readonly [number, number];
  /** Height of the flat roof, and of the raised middle part with windows at its sides (y from … to). */
  readonly roof: number;
  readonly lantern: { readonly y: readonly [number, number]; readonly top: number };
  /** Doors: at the west and the east end, in the south and the north wall. */
  readonly west: readonly Door[];
  readonly east: readonly Door[];
  readonly south: readonly Door[];
  readonly north: readonly Door[];
  /** Part of the lantern without a roof. */
  readonly hole?: readonly [number, number];
  /** Rows of columns inside, y. */
  readonly rows: readonly number[];
  readonly wall: Omit<Thing, 'solid'>;
}
export const BIG: Hall = {
  x: [-90, 10], y: [8, 64], roof: 22, lantern: { y: [27, 45], top: 28 },
  west: [{ at: 36, half: 10, high: 15 }], east: [{ at: 36, half: 10, high: 15 }], south: [{ at: -20, half: 8, high: 11 }], north: [{ at: -58, half: 6, high: 9 }],
  hole: [-40, -10], rows: [22, 50], wall: BRICK
};
export const LONG: Hall = {
  x: [-60, 70], y: [-64, -20], roof: 17, lantern: { y: [-49, -35], top: 21.5 },
  west: [{ at: -42, half: 8, high: 11.5 }], east: [{ at: -42, half: 8, high: 11.5 }], south: [{ at: 30, half: 7, high: 9 }], north: [{ at: -20, half: 8, high: 10 }],
  rows: [], wall: LIGHT
};
const THICK = 0.4;

/** One wall with doors and a band of windows. `flat`: lies along x (at a fixed y), else along y. */
function wall(paint: Omit<Thing, 'solid'>, flat: boolean, at: number, [from, to]: readonly [number, number], top: number, doors: readonly Door[]): Thing[] {
  const part = (p: Omit<Thing, 'solid'>, a: number, b: number, z: readonly [number, number], thick = THICK): Thing => (flat ? box(p, [a, b], [at - thick, at + thick], z) : box(p, [at - thick, at + thick], [a, b], z));
  const out: Thing[] = [];
  const fill = (a: number, b: number) => {
    const n = Math.max(1, Math.round((b - a) / 11));
    for (const [u, v] of along(a, b, n)) {
      out.push(part(paint, u, v, [-0.5, top]));
      if (v - u <= 4) continue;
      // Windows with their bars.
      out.push(part(PANES, u + 1.2, v - 1.2, [top * 0.52, top * 0.8], THICK + 0.05), part(BARS, u + 1.2, v - 1.2, [top * 0.66 - 0.07, top * 0.66 + 0.07], THICK + 0.09));
      for (const k of [1, 2, 3]) out.push(part(BARS, u + 1.2 + ((v - u - 2.4) * k) / 4 - 0.07, u + 1.2 + ((v - u - 2.4) * k) / 4 + 0.07, [top * 0.52, top * 0.8], THICK + 0.09));
    }
  };
  let last = from;
  for (const d of doors) {
    fill(last, d.at - d.half);
    out.push(part(paint, d.at - d.half, d.at + d.half, [d.high, top]));
    // A frame with stripes: seen from afar where the way is.
    for (const s of [-1, 1]) out.push(part(YELLOW, d.at + s * (d.half + 0.25) - 0.25, d.at + s * (d.half + 0.25) + 0.25, [0, d.high + 0.5], THICK + 0.12));
    out.push(part(YELLOW, d.at - d.half, d.at + d.half, [d.high, d.high + 0.5], THICK + 0.12));
    last = d.at + d.half;
  }
  fill(last, to);
  return out;
}

function hall(h: Hall): Thing[] {
  const [[x0, x1], [y0, y1], [ly0, ly1]] = [h.x, h.y, h.lantern.y];
  const { roof } = h;
  const { top } = h.lantern;
  const out: Thing[] = [
    ...wall(h.wall, false, x0, h.y, roof, h.west), ...wall(h.wall, false, x1, h.y, roof, h.east),
    ...wall(h.wall, true, y0, h.x, roof, h.south), ...wall(h.wall, true, y1, h.x, roof, h.north)
  ];
  const bays = Math.round((x1 - x0) / 10);
  for (const [a, b] of along(x0, x1, bays)) {
    out.push(box(ROOF, [a, b], [y0 - 0.6, ly0], [roof, roof + 0.4]), box(ROOF, [a, b], [ly1, y1 + 0.6], [roof, roof + 0.4]));
    // The raised part: glass at both sides, a roof of its own.
    for (const y of [ly0, ly1]) out.push(box({ look: 'glass', colour: 0x9fc4d2 }, [a, b], [y - 0.12, y + 0.12], [roof, top]), box(STEEL, [a - 0.12, a + 0.12], [y - 0.2, y + 0.2], [roof, top]));
    if (!h.hole || b <= h.hole[0] + 0.1 || a >= h.hole[1] - 0.1) out.push(box(ROOF, [a, b], [ly0 - 0.5, ly1 + 0.5], [top, top + 0.4]));
  }
  for (const x of [x0, x1]) out.push(box(h.wall, [x - THICK, x + THICK], [ly0, ly1], [roof, top]));
  // Trusses from wall to wall, columns at the walls and in the rows.
  const low = roof - 3.2;
  for (const [x] of along(x0, x1, bays).slice(1)) {
    // Below the hole they end at the inner columns.
    const spans = h.hole && x > h.hole[0] && x < h.hole[1] ? ([[y0, h.rows[0]!], [h.rows[1]!, y1]] as const) : ([[y0, y1]] as const);
    for (const [from, to] of spans) {
      out.push(bar(STEEL, [x, from, low], [x, to, low], 0.16));
      along(from, to, Math.round((to - from) / 7)).forEach(([a, b], i) => out.push(bar(STEEL, [x, i % 2 ? b : a, low], [x, i % 2 ? a : b, roof - 0.1], 0.1)));
    }
    if (spans.length === 1) out.push(bar(STEEL, [x, ly0, roof - 0.15], [x, ly1, roof - 0.15], 0.14));
    // No column stands in a door.
    const open = (doors: readonly Door[]) => doors.some((d) => Math.abs(x - d.at) < d.half);
    for (const y of [...(open(h.south) ? [] : [y0 + 0.8]), ...(open(h.north) ? [] : [y1 - 0.8]), ...h.rows]) out.push(box(STEEL, [x - 0.3, x + 0.3], [y - 0.3, y + 0.3], [0, roof]));
    // Lamps hang between the trusses.
    for (const y of [y0 + (y1 - y0) * 0.27, y0 + (y1 - y0) * 0.73]) out.push(bar({ look: 'rubber', colour: 0x24262b, soft: true }, [x + 5, y, roof], [x + 5, y, low + 0.4], 0.03), box({ look: 'glow', colour: 0xfff1c4 }, [x + 4.2, x + 5.8], [y - 0.35, y + 0.35], [low + 0.1, low + 0.4]));
  }
  return out;
}

/** Machines, stacks and pipes in the halls. */
function inside(): Thing[] {
  const out: Thing[] = [];
  // Rails of the crane along the inner columns of the big hall.
  for (const y of BIG.rows) out.push(...along(BIG.x[0] + 1, BIG.x[1] - 1, 8).map((x) => box(YELLOW, x, [y - 0.25, y + 0.25], [16, 16.6])));
  // Presses in the north aisle, tanks with pipes in the south aisle.
  for (const [i, x] of [-80, -66, -46, -32, -16, -2].entries()) {
    const colour = [0x3f7d8c, 0x8c5a3f, 0x4f7f52][i % 3]!;
    out.push(box({ look: 'gloss', colour }, [x - 3, x + 3], [54.5, 60.5], [0, 2.2]), box({ look: 'gloss', colour }, [x - 3, x - 1.8], [55, 60], [2.2, 7]), box({ look: 'gloss', colour }, [x + 1.8, x + 3], [55, 60], [2.2, 7]), box({ look: 'gloss', colour }, [x - 3.2, x + 3.2], [54.8, 60.2], [7, 9]), bar(GREY, [x, 57.5, 4.4], [x, 57.5, 7.4], 0.7));
  }
  for (const x of [-82, -72, -62, -52, -42]) out.push(bar(GREY, [x, 14, 0], [x, 14, 8.4], 2.4), ball(GREY, [x, 14, 8.4], 2.4), bar({ look: 'metal', colour: 0xb8703f }, [x, 14, 10.6], [x, 14, 13.4], 0.35));
  out.push(bar({ look: 'metal', colour: 0xb8703f }, [-86, 14, 13.4], [-34, 14, 13.4], 0.45));
  // Low things in the middle: belts, rolls of sheet metal, boxes.
  out.push(box({ look: 'rubber', colour: 0x2a2d31 }, [-78, -44], [27.2, 28.8], [0.9, 1.1]), ...along(-78, -44, 6).map(([x]) => box(GREY, [x + 0.4, x + 0.9], [27.2, 28.8], [0, 0.9])));
  for (const [i, x] of [-72, -66, -60, -54, -48].entries()) out.push(box({ look: 'plywood', colour: 0xc99a5e }, [x - 0.8, x + 0.8], [27.4, 28.6], [1.1, 2 + (i % 2) * 0.5]));
  for (const [x, y] of [[-4, 27], [-8, 27.4], [2, 44], [-2, 44.6], [-80, 44], [-84, 44.4]] as const) out.push(bar(GREY, [x, y - 0.9, 1.2], [x, y + 0.9, 1.2], 1.2));
  // Shelves in the long hall, with a gap for the doors, and boxes on them.
  const rng = createRng(4410);
  for (const [y, gap] of [[-60, 30], [-24.5, -20]] as const)
    for (const [a, b] of along(-56, 66, 12)) {
      if (Math.abs((a + b) / 2 - gap) < 13) continue;
      for (const z of [0.2, 3, 5.8]) {
        out.push(box({ look: 'metal', colour: 0xc7683a }, [a + 0.4, b - 0.4], [y - 1.3, y + 1.3], [z, z + 0.15]));
        for (let x = a + 1.4; x < b - 1; x += 2.4) if (rng.next() < 0.75) out.push(box({ look: rng.next() < 0.5 ? 'plywood' : 'boards', colour: [0xc99a5e, 0xb58a52, 0x6f8fa0][rng.int(0, 2)]! }, [x - 0.9, x + 0.9], [y - 1, y + 1], [z + 0.15, z + 1.2 + rng.next() * 1.1]));
      }
      for (const x of [a + 0.4, b - 0.4]) for (const s of [-1.3, 1.3]) out.push(box({ look: 'metal', colour: 0x35586b }, [x - 0.08, x + 0.08], [y + s - 0.08, y + s + 0.08], [0, 8]));
    }
  for (const [x, y] of [[-46, -34], [-42, -34.4], [8, -52], [12, -52.4], [46, -33], [50, -33.5], [54, -33]] as const) out.push(bar({ look: 'plaster', colour: 0xe6dfcf }, [x, y - 1.2, 1.3], [x, y + 1.2, 1.3], 1.3));
  return out;
}

/** The yard, and what stands around the halls. */
export const CHIMNEY: Vec3 = [82, 2, 0];
function outside(): Thing[] {
  const out: Thing[] = [];
  // Pipes on frames across the yard.
  for (const x of [-50, 4]) {
    for (const y of [-18.5, 6.5]) for (const s of [-1.6, 1.6]) out.push(bar(STEEL, [x + s, y, 0], [x + s, y, 16], 0.25));
    out.push(box(STEEL, [x - 2, x + 2], [-20, 8], [15.4, 15.8]));
    for (const [dx, r, colour] of [[-1.2, 0.5, 0xb8703f], [0.1, 0.4, 0x9aa4a8], [1.2, 0.55, 0x4f7f52]] as const) out.push(bar({ look: 'metal', colour }, [x + dx, -20, 15.8 + r], [x + dx, 8, 15.8 + r], r));
  }
  // The chimney: narrower towards the top, two light rings.
  const [cx, cy] = CHIMNEY;
  for (let k = 0; k < 7; k++) out.push(bar(k === 4 || k === 6 ? { look: 'brick', colour: 0xe8dcc6 } : BRICK, [cx, cy, k * 6.5 - (k ? 0 : 1)], [cx, cy, (k + 1) * 6.5], 2.7 - k * 0.2));
  // Round tanks on legs, silos with a walkway, a water tower.
  for (const [x, y, r] of [[96, 52, 7], [78, 62, 6]] as const) {
    out.push(ball({ look: 'gloss', colour: 0xe4e2da }, [x, y, r + 3], r), bar(YELLOW, [x, y, 2 * r + 2.9], [x, y, 2 * r + 3.8], 0.6));
    for (let k = 0; k < 6; k++) out.push(bar(GREY, [x + Math.cos(k * 1.047) * r * 0.85, y + Math.sin(k * 1.047) * r * 0.85, 0], [x + Math.cos(k * 1.047) * r * 0.85, y + Math.sin(k * 1.047) * r * 0.85, r + 0.5], 0.28));
  }
  for (const x of [32, 41, 50]) out.push(bar(CONCRETE, [x, 58, 0], [x, 58, 19], 4), ball(CONCRETE, [x, 58, 19], 4));
  out.push(box(STEEL, [28, 54], [56.8, 59.2], [23.2, 23.5]), box({ look: 'metal', colour: 0xb8703f }, [16, 30], [57, 59], [20, 22]));
  const [wx, wy] = [-104, -66];
  for (const [a, b] of [[-3, -3], [3, -3], [3, 3], [-3, 3]] as const) out.push(bar(STEEL, [wx + a * 1.3, wy + b * 1.3, 0], [wx + a, wy + b, 17], 0.3));
  out.push(bar({ look: 'metal', colour: 0x4f8f8a }, [wx, wy, 19], [wx, wy, 23], 4.4), ball({ look: 'metal', colour: 0x4f8f8a }, [wx, wy, 23.6], 4.1));
  // Goods wagons on a siding, containers to weave between.
  for (const [x, colour] of [[84, 0x8c4f3a], [97, 0x4f6f5a], [110, 0x8c4f3a]] as const) out.push(box({ look: 'boards', colour }, [x - 5.4, x + 5.4], [-74, -71], [1.1, 4]), box({ look: 'metal', colour: 0x33383d }, [x - 5, x + 5], [-73.4, -71.6], [0.3, 1.1]));
  for (const [x, y, n, colour, yaw] of [[-104, 58, 2, 0x3f7d8c, 0.2], [-112, 52, 1, 0xc7683a, 0.1], [98, -34, 1, 0xc7683a, 1.4], [112, -26, 2, 0x3f7d8c, 1.5]] as const) for (let k = 0; k < n; k++) out.push(box({ look: 'metal', colour: k ? 0xd9c9a4 : colour }, [x - 3, x + 3], [y - 1.25, y + 1.25], [k * 2.6, k * 2.6 + 2.55], yaw));
  return out;
}

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const course: readonly Gate[] = [
  { p: [-44, -6, 8], h: E, r: 4 },
  { p: [16, -6, 9], h: E, r: 4 },
  { p: [24, 36, 8.6], h: W, r: 4.2 },
  { p: [-40, 36, 9], h: W, r: 4.2 },
  { p: [-98, 36, 10], h: W, r: 4.2 },
  { p: [-122, 2, 13], h: S, r: 4.2 },
  { p: [-68, -42, 6.6], h: E, r: 3.8 },
  { p: [4, -42, 6.6], h: E, r: 3.8 },
  { p: [80, -42, 8], h: E, r: 4 },
  { p: [108, -6, 17], h: N, r: 4.2 },
  { p: [60, 30, 26], h: W, r: 4.2 },
  { p: [-22, 36, 33.5], h: W, r: 4.2 }
];
const start = { p: [-86, -6, 1.9], h: E } as const;

function trees(): Thing[] {
  const line = lineOf(start, course);
  const rng = createRng(5120);
  const out: Thing[] = [];
  let left = 34;
  while (left > 0) {
    const [x, y] = [-145 + rng.next() * 290, -105 + rng.next() * 210];
    const [size, fir, tone] = [1.6 + rng.next() * 1.8, rng.next() < 0.3, rng.int(0, 3)];
    // Only around the works.
    if (Math.abs(x) < 126 && Math.abs(y) < 82) continue;
    if (line.some((p) => length(sub(p, [x, y, Math.min(p[2], size * 3)])) < size + 5.5)) continue;
    left--;
    out.push(...tree([x, y, 0], size, fir, tone));
  }
  return out;
}

/** Around the works: sidings with goods wagons, a tank farm, a gas holder in its frame, rows of small houses, woods. */
function wider(): Thing[] {
  const out: Thing[] = [];
  for (const [y, from] of [[92, -90], [99, -40], [106, -110]] as const)
    for (let k = 0; k < 9; k++) {
      const x = from + k * 13;
      const colour = [0x8c4f3a, 0x4f6f5a, 0x5f6f86, 0x9a7a3c][(k + from) & 3]!;
      if (k % 4 === 3) out.push(bar({ look: 'metal', colour: 0xaab2b6 }, [x - 4, y, 2.7], [x + 4, y, 2.7], 1.5));
      else out.push(box({ look: 'boards', colour }, [x - 5.4, x + 5.4], [y - 1.5, y + 1.5], [1.1, 4]));
      out.push(box({ look: 'metal', colour: 0x33383d }, [x - 5, x + 5], [y - 0.9, y + 0.9], [0.3, 1.1]));
    }
  for (const [x, y, r] of [[144, -40, 7], [144, -20, 7], [144, 0, 7], [144, 40, 9]] as const) out.push(bar(GREY, [x, y, -r], [x, y, 6], r), bar(YELLOW, [x, y - r - 0.4, 0], [x, y - r - 0.4, 6 + r * 0.6], 0.15));
  // The gas holder: a drum that floats in a ring of posts; one flies between them over it.
  const [gx, gy] = GASHOLDER;
  out.push(bar({ look: 'metal', colour: 0x4f8f8a }, [gx, gy, -9], [gx, gy, 6], 9.5), bar({ look: 'metal', colour: 0x5f9f9a }, [gx, gy, -9], [gx, gy, 6.5], 8.6));
  for (let k = 0; k < 8; k++) {
    const [a, b] = [(k / 8) * 2 * Math.PI, ((k + 1) / 8) * 2 * Math.PI];
    const at = (t: number, z: number): Vec3 => [gx + 15 * Math.cos(t), gy + 15 * Math.sin(t), z];
    out.push(bar(STEEL, at(a, 0), at(a, 18), 0.3), bar(STEEL, at(a, 18), at(b, 18), 0.22), bar(STEEL, at(a, 9), at(b, 9), 0.16));
  }
  return out;
}
const GASHOLDER = [-142, 58] as const;
const homes = houses(() => 0, Array.from({ length: 16 }, (_, k) => ({ x: -106 + (k % 8) * 27 + (k > 7 ? 12 : 0), y: k > 7 ? -114 : -98, yaw: (k % 3) * 0.12 - 0.1, long: 4.4, wide: 3, high: 3.2 + (k % 2), wall: [0xe6d3a8, 0xf0e4cc, 0xc9d3d0, 0xb4714f][k % 4]!, roof: [0x8f4632, 0x59636b, 0xa8472f][k % 3]! })));
const around = (): Thing[] => woods(5121, 90, [-154, 154], [-114, 114], () => 0, (x, y) => outer(x, y, [128, 84]) && (y < 84 || y > 112) && (y > -88 || y < -124 || Math.abs(x) > 118) && Math.hypot(x - GASHOLDER[0], y - GASHOLDER[1]) > 24 && (x < 128 || y < -56 || y > 58));

const within = (h: Hall, x: number, y: number): boolean => x > h.x[0] && x < h.x[1] && y > h.y[0] && y < h.y[1];
/** Under one of the roofs. */
export const indoors = ([x, y, z]: Vec3): boolean => [BIG, LONG].some((h) => within(h, x, y) && z < (y > h.lantern.y[0] && y < h.lantern.y[1] ? h.lantern.top : h.roof));

const floor = (h: Hall, colour: number): Strip => ({ look: 'concrete', colour, width: h.y[1] - h.y[0], z: 0, points: [[h.x[0], (h.y[0] + h.y[1]) / 2], [h.x[1], (h.y[0] + h.y[1]) / 2]] });
const lane = (from: readonly [number, number], to: readonly [number, number], width: number): Strip => ({ look: 'asphalt', colour: 0x7a7d80, width, z: 0, points: [from, to] });
const line = (from: readonly [number, number], to: readonly [number, number], dash?: number): Strip => ({ look: 'plain', colour: 0xe3b02e, width: 0.25, z: 0.012, points: [from, to], ...(dash ? { dash } : {}) });
const strips: readonly Strip[] = [
  ...[92, 99, 106].flatMap((y): Strip[] => [{ look: 'gravel', colour: 0x9a948a, width: 3.4, z: 0, points: [[-130, y], [130, y]] }, ...[-0.7, 0.7].map((s): Strip => ({ look: 'metal', colour: 0xb9bec4, width: 0.14, z: 0.05, points: [[-130, y + s], [130, y + s]] }))]),
  { look: 'asphalt', colour: 0x7a7d80, width: 5, z: 0, points: [[-300, -107], [300, -107]] }, { look: 'asphalt', colour: 0x7a7d80, width: 30, z: 0, points: [[144, -54], [144, 56]] },
  floor(BIG, 0xa9a599), floor(LONG, 0xb0a894),
  lane([-126, -6], [10, -6], 28), lane([10, 14], [70, 14], 68), lane([70, 2], [122, 2], 92), lane([-108, 8], [-108, 64], 36), lane([-93, -20], [-93, -64], 66), lane([70, -54], [122, -54], 20),
  // Ways marked in yellow.
  line([-88, 24.4], [8, 24.4]), line([-88, 47.6], [8, 47.6]), line([-58, -50], [68, -50]), line([-58, -34], [68, -34]), line([-120, -6], [60, -6], 3)
];

/** The crane goes up and down the big hall; its load hangs at the side of the middle aisle. */
const craneAt = (t: number): number => -40 + 36 * Math.sin(t * 0.075);
const crane: Mover = {
  id: 'crane',
  things: [
    box(YELLOW, [-1.3, -0.5], [-14, 14], [16.6, 17.8]), box(YELLOW, [0.5, 1.3], [-14, 14], [16.6, 17.8]),
    box(YELLOW, [-1.8, 1.8], [-14.4, -13.4], [16.6, 18.2]), box(YELLOW, [-1.8, 1.8], [13.4, 14.4], [16.6, 18.2]),
    box({ look: 'gloss', colour: 0xb8423a }, [-1.4, 1.4], [8.2, 10.8], [17.6, 18.5]),
    bar({ look: 'metal', colour: 0x24262b }, [-0.5, 9.5, 8.2], [-0.5, 9.5, 17], 0.06), bar({ look: 'metal', colour: 0x24262b }, [0.5, 9.5, 8.2], [0.5, 9.5, 17], 0.06),
    box({ look: 'gloss', colour: 0xb8423a }, [-0.8, 0.8], [9, 10], [7.6, 8.4]), bar(GREY, [-2.6, 9.5, 6.6], [2.6, 9.5, 6.6], 1)
  ],
  pose: (t) => ({ p: [craneAt(t), 36, 0], h: 0 })
};
/** A small electric truck that fetches and brings between the shelves. */
const truck: Mover = {
  id: 'truck',
  things: [
    box({ look: 'gloss', colour: 0xc7683a }, [-1.1, 0.7], [-0.6, 0.6], [0.25, 1.1]), box({ look: 'gloss', colour: 0xc7683a }, [-1.1, -0.5], [-0.6, 0.6], [1.1, 1.5]),
    ...[-0.5, 0.5].flatMap((y) => [bar(STEEL, [0.6, y, 0.3], [0.6, y, 2.4], 0.05), bar(STEEL, [-0.9, y, 1.4], [-0.7, y, 2.4], 0.05)]), box(STEEL, [-0.9, 0.7], [-0.6, 0.6], [2.4, 2.5]),
    box({ look: 'plywood', colour: 0xc99a5e }, [0.9, 2.1], [-0.6, 0.6], [0.3, 1.4])
  ],
  pose: (t) => {
    // Along an oval in the south aisle.
    const at = (s: number): readonly [number, number] => [44 * Math.cos(s * 0.09) + 4, -54.5 + 1.8 * Math.sin(s * 0.09)];
    const [[x, y], [u, v]] = [at(t), at(t + 0.1)];
    return { p: [x, y, 0], h: Math.atan2(v - y, u - x) };
  }
};
/** Steam over the chimney, only drawn. */
const steam: Mover = {
  id: 'steam',
  things: [0, 1, 2, 3, 4].map((k): Thing => ball({ look: 'glow', colour: 0xdfe6ea, soft: true }, [k * 2.6, k * 0.9, k * 2.2], 1.6 + k * 0.7)),
  pose: (t) => ({ p: [CHIMNEY[0], CHIMNEY[1], 47.2 + 0.5 * Math.sin(t * 0.6)], h: 0.12 * Math.sin(t * 0.21) })
};

const everything = once((): Thing[] => [...hall(BIG), ...hall(LONG), ...inside(), ...outside(), ...trees(), ...wider(), ...homes, ...around()]);
export const halls: PlaceDef = {
  id: 'halls',
  half: [200, 160],
  ceiling: 90,
  ground: () => 0,
  water: -5,
  get things() {
    return everything();
  },
  movers: [crane, truck, steam],
  strips,
  green: (x, y) => Math.abs(x) > 127 || Math.abs(y) > 66 || (x > 10 && y > 48 && y < 66),
  shelter: (p) => (indoors(p) ? 0 : 1),
  round: [10, 0, 38],
  wind: [1.3, 0.5, 0],
  gust: 0.7,
  course,
  edition: 1,
  passages: [
    ...[BIG, LONG].flatMap((h) => [
      ...h.west.map((d) => ({ p: [h.x[0], d.at, 5.6] as Vec3, h: E, r: d.half - 0.5 })), ...h.east.map((d) => ({ p: [h.x[1], d.at, 5.6] as Vec3, h: E, r: d.half - 0.5 })),
      ...h.south.map((d) => ({ p: [d.at, h.y[0], 4.6] as Vec3, h: N, r: d.half - 0.5 })), ...h.north.map((d) => ({ p: [d.at, h.y[1], 4.6] as Vec3, h: N, r: d.half - 0.5 }))
    ])
  ],
  view: { from: [-128, -34, 25], to: [-20, 0, 6] },
  pilot: [-88, -11],
  sock: [-94, -14],
  start
};
