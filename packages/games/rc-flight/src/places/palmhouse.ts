/**
 * Palm house: a hall of glass with a round roof and two wings, palms and a fountain inside, warm air that rises over the beds. Around it a garden
 * with a lake, hedges, a maze and a nursery. Own design.
 */
import { createRng } from '@wp/game-core';
import { lineOf, type Gate } from '../course';
import { once } from '../lazy';
import { clamp, type Vec3 } from '../math';
import type { Mover, PlaceDef, Strip, Thing } from '../place';
import { along, ball, bar, box, tree, woods } from './build';
import { houses } from './village';

type Paint = Omit<Thing, 'solid'>;
const PANE: Paint = { look: 'glass', colour: 0xbfe0dc, clear: true };
const IRON: Paint = { look: 'gloss', colour: 0xf1f3ee };
const GREEN: Paint = { look: 'gloss', colour: 0x2f6b57 };
const STONE: Paint = { look: 'concrete', colour: 0xd8cdb6 };
const BRASS: Paint = { look: 'gloss', colour: 0xd8a83a };
const HEDGE: Paint = { look: 'foliage', colour: 0x4f7f42 };
const PATH = 0xd9c69c;

/** A part of the glass house: a vault along x above upright walls. */
export interface Vault {
  readonly x: readonly [number, number];
  /** Half its width, height of the walls and of the ridge. */
  readonly half: number;
  readonly wall: number;
  readonly top: number;
  /** Pieces of its length, and of its round from wall to wall. */
  readonly bays: number;
  readonly round: number;
}
export const HALL: Vault = { x: [-40, 40], half: 30, wall: 13, top: 38, bays: 8, round: 12 };
export const WEST: Vault = { x: [-120, -40], half: 16, wall: 7, top: 22, bays: 8, round: 8 };
export const EAST: Vault = { x: [40, 120], half: 16, wall: 7, top: 22, bays: 8, round: 8 };
/** Doors: half their width, and heights in the hall's side walls and at the ends of the wings. */
export const DOOR = { half: 8, side: 12, end: 14 } as const;
/** Part of the hall's roof that stands open. */
export const OPEN = { x: [-10, 10], y: 7.7 } as const;
/** Height of the gallery's floor. */
export const GALLERY = 17;

/** Height of the glass over a line along the vault. */
export const roofAt = (v: Vault, y: number): number => (Math.abs(y) >= v.half ? v.wall : v.wall + (v.top - v.wall) * Math.sqrt(1 - (y / v.half) ** 2));
const inVault = (v: Vault, [x, y, z]: Vec3): boolean => x > v.x[0] && x < v.x[1] && Math.abs(y) < v.half && z < roofAt(v, y);
/** Under glass. */
export const indoors = (p: Vec3): boolean => [HALL, WEST, EAST].some((v) => inVault(v, p));

function vault(v: Vault): Thing[] {
  const out: Thing[] = [];
  const at = (k: number): readonly [number, number] => {
    const a = (Math.PI * k) / v.round;
    return [-v.half * Math.cos(a), v.wall + (v.top - v.wall) * Math.sin(a)];
  };
  const ring = Array.from({ length: v.round + 1 }, (_, k) => at(k));
  const bays = along(v.x[0], v.x[1], v.bays);
  for (const [a, b] of bays) {
    for (let k = 0; k < v.round; k++) {
      const [[y0, z0], [y1, z1]] = [ring[k]!, ring[k + 1]!];
      if (v === HALL && a >= OPEN.x[0] && b <= OPEN.x[1] && Math.max(Math.abs(y0), Math.abs(y1)) < OPEN.y + 0.2) continue;
      out.push({ ...PANE, solid: { kind: 'pane', at: [(a + b) / 2, (y0 + y1) / 2, (z0 + z1) / 2], u: [(b - a) / 2, 0, 0], v: [0, (y1 - y0) / 2, (z1 - z0) / 2], thick: 0.05 } });
    }
    // Upright walls on a plinth of stone; the hall has doors in the middle.
    for (const y of [-v.half, v.half]) {
      const door = v === HALL && a >= -10 && b <= 10;
      const from = door ? (a < 0 ? [a, -DOOR.half] : [DOOR.half, b]) : [a, b];
      const [p, q] = from as [number, number];
      out.push(box(STONE, [p, q], [y - 0.35, y + 0.35], [-0.5, 1.2]), box(PANE, [p, q], [y - 0.06, y + 0.06], [1.2, v.wall]));
      if (door) out.push(box(PANE, a < 0 ? [-DOOR.half, 0] : [0, DOOR.half], [y - 0.06, y + 0.06], [DOOR.side, v.wall]));
    }
  }
  // Ribs from wall to wall, and bars along the vault.
  for (let i = 0; i <= v.bays; i++) {
    const x = v.x[0] + ((v.x[1] - v.x[0]) * i) / v.bays;
    const strong = i === 0 || i === v.bays;
    for (let k = 0; k < v.round; k++) {
      const [[y0, z0], [y1, z1]] = [ring[k]!, ring[k + 1]!];
      if (v === HALL && x > OPEN.x[0] && x < OPEN.x[1] && Math.max(Math.abs(y0), Math.abs(y1)) < OPEN.y + 0.2) continue;
      out.push(bar(IRON, [x, y0, z0], [x, y1, z1], strong ? 0.26 : 0.15));
    }
    for (const y of [-v.half, v.half]) if (v !== HALL || Math.abs(x) > 1) out.push(bar(IRON, [x, y, 0], [x, y, v.wall], strong ? 0.26 : 0.18));
  }
  for (let k = 0; k <= v.round; k++) {
    const [y, z] = ring[k]!;
    for (const [a, b] of along(v.x[0], v.x[1], 2)) {
      if (v === HALL && Math.abs(y) < 0.1) out.push(bar(IRON, [a < 0 ? a : OPEN.x[1], y, z], [a < 0 ? OPEN.x[0] : b, y, z], 0.1));
      else out.push(bar(IRON, [a, y, z], [b, y, z], k === 0 || k === v.round ? 0.22 : 0.1));
    }
  }
  return out;
}

/** Glass from below (a door, or a lower vault) up to the round of the roof, in upright strips. */
function gableWall(v: Vault, x: number, low: (y: number) => number): Thing[] {
  const out: Thing[] = [];
  const n = Math.round(v.half);
  for (const [a, b] of along(-v.half, v.half, n)) {
    const y = (a + b) / 2;
    const [from, to] = [low(y), roofAt(v, y)];
    if (to - from < 0.3) continue;
    out.push(box(PANE, [x - 0.06, x + 0.06], [a, b], [from, to]));
    if (from === 0) out.push(box(STONE, [x - 0.35, x + 0.35], [a, b], [-0.5, 1.2]));
  }
  for (const [k, [y]] of along(-v.half, v.half, n / 2).entries()) if (k && Math.abs(y) > 0.1) out.push(bar(IRON, [x, y, low(y)], [x, y, roofAt(v, y)], 0.09));
  return out;
}
/** A door's frame, brass so that it is seen from afar. */
const frame = (x: number, y: number, flat: boolean, high: number): Thing[] => {
  const h = DOOR.half;
  const at = (s: number, z: number): Vec3 => (flat ? [x + s, y, z] : [x, y + s, z]);
  return [bar(BRASS, at(-h, 0), at(-h, high), 0.32), bar(BRASS, at(h, 0), at(h, high), 0.32), bar(BRASS, at(-h, high), at(h, high), 0.32)];
};
const glasshouse = (): Thing[] => [
  ...vault(HALL), ...vault(WEST), ...vault(EAST),
  ...[-1, 1].flatMap((s) => [
    ...gableWall(HALL, s * 40, (y) => (Math.abs(y) < WEST.half ? roofAt(WEST, y) : 0)),
    ...gableWall(WEST, s * 120, (y) => (Math.abs(y) < DOOR.half ? DOOR.end : 0)),
    ...frame(s * 120, 0, false, DOOR.end), ...frame(0, s * HALL.half, true, DOOR.side)
  ])
];

/** The gallery: an iron walk round the hall with two bridges across, on slim columns, and a spiral stair up to it. */
export const WALK = { x: 29, y: 22 } as const;
export const STAIR: Vec3 = [24.5, 18, 0];
function gallery(): Thing[] {
  const out: Thing[] = [];
  const floor: Paint = { look: 'metal', colour: 0x6f8f84, deck: true };
  const [X, Y, z] = [WALK.x, WALK.y, GALLERY];
  const rail = (a: Vec3, b: Vec3) => out.push(bar(GREEN, a, b, 0.05));
  for (const y of [-Y, Y])
    for (const [a, b] of along(-X - 1, X + 1, 6)) {
      out.push(box(floor, [a, b], [y - 1, y + 1], [z - 0.25, z]));
      for (const s of [-1, 1]) rail([a, y + s, z + 1.1], [b, y + s, z + 1.1]);
    }
  for (const x of [-X, X])
    for (const [a, b] of along(-Y + 1, Y - 1, 4)) {
      out.push(box(floor, [x - 1, x + 1], [a, b], [z - 0.25, z]));
      for (const s of [-1, 1]) rail([x + s, a, z + 1.1], [x + s, b, z + 1.1]);
    }
  for (const x of [-X, -11, 11, X]) for (const y of [-Y, Y]) out.push(bar(GREEN, [x, y, 0], [x, y, z - 0.2], 0.2));
  for (const x of [-X, X]) for (const y of [-10.5, 10.5]) out.push(bar(GREEN, [x, y, 0], [x, y, z - 0.2], 0.2));
  const [sx, sy] = STAIR;
  out.push(bar(GREEN, [sx, sy, 0], [sx, sy, z + 1], 0.22));
  for (let k = 0; k < 40; k++) {
    const a = k * 0.42;
    out.push(box({ look: 'metal', colour: 0x6f8f84 }, [sx + Math.cos(a) * 0.95 - 0.85, sx + Math.cos(a) * 0.95 + 0.85], [sy + Math.sin(a) * 0.95 - 0.22, sy + Math.sin(a) * 0.95 + 0.22], [(k + 1) * 0.42, (k + 1) * 0.42 + 0.08], a));
  }
  return out;
}

/** A low round basin of two turned squares, its water, and what it is made of. */
function basin(x: number, y: number, r: number, high: number): Thing[] {
  const out: Thing[] = [];
  const h = r * 0.92;
  for (const yaw of [0, Math.PI / 4]) out.push(box(STONE, [x - h, x + h], [y - h, y + h], [-0.3, high], yaw), box({ look: 'glass', colour: 0x4f93a0, soft: true }, [x - h + 0.5, x + h - 0.5], [y - h + 0.5, y + h - 0.5], [high, high + 0.04], yaw));
  return out;
}
/** Jets of water that fall in arcs into the basin: only drawn. */
function jets(x: number, y: number, z: number, high: number, wide: number, n: number): Thing[] {
  const spray: Paint = { look: 'glow', colour: 0xe2f1f5, soft: true };
  const out: Thing[] = [bar(spray, [x, y, z], [x, y, z + high * 1.35], 0.07)];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 2 * Math.PI;
    const at = (t: number): Vec3 => [x + Math.cos(a) * wide * t, y + Math.sin(a) * wide * t, z + high * 4 * t * (1 - t) - z * t * 0.6];
    for (let i = 0; i < 5; i++) out.push(bar(spray, at(i / 5), at((i + 1) / 5), 0.05));
  }
  return out;
}

const PALMS = [0x5f9a48, 0x74a84c, 0x4f8a4a, 0x86b054] as const;
/** A palm: a trunk that leans and bends, and its crown. */
function palm([x, y]: readonly [number, number], high: number, r: number, lean: number, turn: number, tone: number): Thing[] {
  const at = (t: number): Vec3 => [x + Math.cos(turn) * lean * t * t, y + Math.sin(turn) * lean * t * t, high * t];
  const trunk: Paint = { look: 'wood', colour: 0x9a7d5a };
  const n = high > 9 ? 3 : 2;
  return [...along(0, 1, n).map(([a, b], i) => bar(trunk, a ? at(a) : [x, y, -0.3], at(b), 0.34 - i * 0.05)), { look: 'foliage', colour: PALMS[tone]!, draw: 'palm', solid: { kind: 'ball', at: at(1), r } }];
}
/** Large leaves close to the ground. */
const fern = (x: number, y: number, r: number, tone: number): Thing => ({ look: 'foliage', colour: PALMS[tone]!, draw: 'palm', solid: { kind: 'ball', at: [x, y, r * 0.35], r } });

/** Is this place in the hall clear of the ways, the gallery and the stair? */
const bed = (x: number, y: number, room: number): boolean =>
  Math.abs(x) > DOOR.half + room && Math.abs(y) > DOOR.half + room && Math.abs(x) < HALL.x[1] - 1 - room * 0.4 && Math.abs(y) < HALL.half - 1 - room * 0.4 && Math.hypot(x - STAIR[0], y - STAIR[1]) > 2.4 + room;
function planted(): Thing[] {
  const out: Thing[] = [];
  const rng = createRng(6011);
  const stand: (readonly [number, number, number])[] = [];
  const span = (v: number) => (rng.next() - 0.5) * 2 * v;
  for (let left = 26, tries = 0; left > 0 && tries < 4000; tries++) {
    const [x, y] = [span(38), span(28)];
    const r = 2.4 + rng.next() * 1.5;
    const high = 6 + rng.next() * 17;
    const [lean, turn, tone] = [rng.next() * 1.6, rng.next() * 6.28, rng.int(0, 3)];
    const top = [x + Math.cos(turn) * lean, y + Math.sin(turn) * lean] as const;
    if (!bed(x, y, 1) || !bed(...top, r * 0.75) || high + r * 1.3 > roofAt(HALL, Math.abs(top[1]) + r) - 1) continue;
    // Its crown hangs neither in the gallery nor in another crown.
    const walk = Math.min(Math.abs(Math.abs(top[1]) - WALK.y), Math.abs(Math.abs(top[0]) - WALK.x));
    if (Math.min(Math.abs(Math.abs(y) - WALK.y), Math.abs(Math.abs(x) - WALK.x)) < 1.7 || (walk < r + 1.2 && Math.abs(high - GALLERY) < r + 1.4)) continue;
    if (stand.some(([a, b, h]) => Math.hypot(a - top[0], b - top[1]) < 2.4 || (Math.hypot(a - top[0], b - top[1]) < 5 && Math.abs(h - high) < 4))) continue;
    stand.push([...top, high]);
    left--;
    out.push(...palm([x, y], high, r, lean, turn, tone));
  }
  for (let left = 60; left > 0;) {
    const [x, y, r] = [span(38), span(28), 0.7 + rng.next() * 0.9];
    if (!bed(x, y, r)) continue;
    left--;
    out.push(rng.next() < 0.7 ? fern(x, y, r, rng.int(0, 3)) : ball({ look: 'foliage', colour: [0xc8567a, 0xd98a3a, 0x7a9f3f][rng.int(0, 2)]!, draw: 'crown' }, [x, y, r * 0.5], r * 0.8));
  }
  // Raised edges of the four beds.
  for (const s of [-1, 1]) for (const u of [-1, 1]) {
    out.push(box(STONE, s < 0 ? [-38, -8.6] : [8.6, 38], [u * 8.8 - 0.2, u * 8.8 + 0.2], [0, 0.45]), box(STONE, [s * 8.8 - 0.2, s * 8.8 + 0.2], u < 0 ? [-28, -8.6] : [8.6, 28], [0, 0.45]));
  }
  // Baskets on chains along the cross ways.
  for (const [i, x] of [-34, -23.5, -13, 13, 23.5, 34].entries())
    for (const y of [-10.5, 10.5]) {
      const z = 20.5 + ((i * 5 + (y > 0 ? 2 : 0)) % 4) * 1.6;
      out.push(bar({ look: 'metal', colour: 0x5a6360 }, [x, y, z], [x, y, roofAt(HALL, y) - 0.2], 0.04), ball({ look: 'foliage', colour: i % 2 ? 0x6f9a3f : 0xb86a94, draw: 'crown' }, [x, y, z - 0.5], 0.95));
    }
  return out;
}

/** West wing: sand, cacti and stones. East wing: a long basin with lilies, banana plants at the walls. */
function wings(): Thing[] {
  const out: Thing[] = [];
  const rng = createRng(6012);
  const cactus: Paint = { look: 'foliage', colour: 0x5f8f5a };
  for (let k = 0; k < 26; k++) {
    const x = -116 + k * 2.9 + rng.next();
    const y = (k % 2 ? 1 : -1) * (10 + rng.next() * 3.6);
    const kind = rng.int(0, 3);
    const high = 2 + rng.next() * 3.2;
    if (kind < 2) {
      out.push(bar(cactus, [x, y, 0], [x, y, high], 0.42));
      for (const s of kind ? [-1, 1] : [1]) out.push(bar(cactus, [x, y, high * 0.45], [x + s * 1.1, y, high * 0.5], 0.24), bar(cactus, [x + s * 1.1, y, high * 0.5], [x + s * 1.1, y, high * (0.75 + 0.15 * s)], 0.26));
    } else if (kind === 2) out.push(ball(cactus, [x, y, 0.5], 0.9), ball(cactus, [x + 1.2, y + 0.6, 0.25], 0.55), ball({ look: 'foliage', colour: 0xd9708f }, [x, y, 1.42], 0.2));
    else out.push(ball({ look: 'concrete', colour: 0xb99a72, draw: 'rock' }, [x, y, 0.3], 1.1));
  }
  for (const y of [-8.9, 8.9]) out.push(box(STONE, [-118, -42], [y - 0.2, y + 0.2], [0, 0.4]), box(STONE, [42, 118], [y - 0.2, y + 0.2], [0, 0.4]));
  // The basin in pieces, so that near and far sort well.
  for (const [a, b] of along(52, 106, 6)) {
    out.push(box({ look: 'glass', colour: 0x4f93a0 }, [a, b], [-4.4, 4.4], [-0.3, 0.55]));
    for (const y of [-4.7, 4.7]) out.push(box(STONE, [a, b], [y - 0.3, y + 0.3], [-0.3, 0.75]));
  }
  for (const x of [51.7, 106.3]) out.push(box(STONE, [x - 0.3, x + 0.3], [-5, 5], [-0.3, 0.75]));
  for (let k = 0; k < 24; k++) {
    const [x, y, r] = [54 + rng.next() * 50, (rng.next() - 0.5) * 7, 0.35 + rng.next() * 0.35];
    for (const yaw of [0, Math.PI / 4]) out.push(box({ look: 'foliage', colour: k % 3 ? 0x6fa04a : 0x88b356, soft: true }, [x - r, x + r], [y - r, y + r], [0.55, 0.6], yaw));
    if (k % 4 === 0) out.push(ball({ look: 'gloss', colour: 0xf3b6cf }, [x, y, 0.72], 0.17));
  }
  for (let k = 0; k < 22; k++) {
    const x = 44 + k * 3.4;
    const y = (k % 2 ? 1 : -1) * (11 + rng.next() * 2);
    const high = 1.6 + rng.next() * 2.8;
    out.push(...palm([x, y], high, 1.3 + rng.next() * 0.6, 0.3, rng.next() * 6, rng.int(0, 3)));
  }
  return out;
}

/** The lake: soft banks, a bridge over its narrow middle. */
export const LAKE = { x: 6, y: -98, long: 62, wide: 27 } as const;
export const WATER = -1.7;
const lakeAt = (x: number, y: number): number => {
  const [u, v] = [(x - LAKE.x) / LAKE.long, (y - LAKE.y) / LAKE.wide];
  // Narrower where the bridge stands, wider at both ends.
  return Math.hypot(u, v / (0.78 + 0.3 * Math.min(1, u * u * 4)));
};
export const ground = (x: number, y: number): number => {
  const d = lakeAt(x, y);
  return d > 1.16 ? 0 : -3.6 * clamp((1.16 - d) / 0.34, 0, 1) ** 1.3;
};
/** Three arches across the lake. */
export const BRIDGE: Vec3 = [6, -98, 0];
const bridge = (): Thing[] => [
  { look: 'concrete', colour: 0xd8cdb6, solid: { kind: 'arches', at: [BRIDGE[0], BRIDGE[1], 2.4], half: [1.6, 27, 6], openings: [{ y: BRIDGE[1] - 14.5, r: 5, z: 0.4 }, { y: BRIDGE[1], r: 6, z: 0.6 }, { y: BRIDGE[1] + 14.5, r: 5, z: 0.4 }] } },
  ...[-1.45, 1.45].map((s) => box(STONE, [BRIDGE[0] + s - 0.15, BRIDGE[0] + s + 0.15], [BRIDGE[1] - 27, BRIDGE[1] + 27], [8.4, 9.3]))
];

/** Around the house: beds with clipped hedges, a maze, rows of small glass houses, the house with the boiler. */
export const MAZE = { x: -104, y: 104, cell: 7 } as const;
const MAZE_WALLS = [
  '1111101111', '1000001001', '1011101011', '1010001001', '1010111101', '1010110101', '1011100101', '1000001001', '1110111011', '1111011111'
] as const;
function garden(): Thing[] {
  const out: Thing[] = [];
  // Four squares of hedges north of the hall, a small fountain in their middle.
  for (const [cx, cy] of [[-24, 96], [24, 96], [-24, 122], [24, 122]] as const) {
    for (const s of [-1, 1]) out.push(box(HEDGE, [cx - 9, cx + 9], [cy + s * 9 - 0.6, cy + s * 9 + 0.6], [0, 1.3]), box(HEDGE, [cx + s * 9 - 0.6, cx + s * 9 + 0.6], [cy - 8.4, cy + 8.4], [0, 1.3]), box(HEDGE, [cx - 4.5, cx + 4.5], [cy + s * 4.5 - 0.5, cy + s * 4.5 + 0.5], [0, 0.9]));
    for (const [u, v] of [[-9, -9], [9, -9], [9, 9], [-9, 9]] as const) out.push(ball(HEDGE, [cx + u, cy + v, 2], 1.2));
    out.push(bar(HEDGE, [cx, cy, 0], [cx, cy, 3.4], 1.2), ball(HEDGE, [cx, cy, 5], 1));
    for (const [k, [u, v]] of ([[-6.7, 0], [6.7, 0], [0, 6.7], [0, -6.7]] as const).entries()) out.push(box({ look: 'foliage', colour: [0xd9566a, 0xe6b43c, 0x9a6fc0, 0xe88a4a][k]! }, [cx + u - (u ? 1.2 : 4), cx + u + (u ? 1.2 : 4)], [cy + v - (v ? 1.2 : 4), cy + v + (v ? 1.2 : 4)], [0, 0.35]));
  }
  out.push(...basin(0, 109, 5, 0.7), bar(STONE, [0, 109, 0], [0, 109, 1.6], 0.5), ...jets(0, 109, 1.9, 3.2, 3.6, 8));
  // The maze: hedges higher than a man, from one drawing.
  MAZE_WALLS.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== '1') continue;
      let n = i;
      while (row[n + 1] === '1') n++;
      const x = (k: number) => MAZE.x + (k - 5) * (MAZE.cell * 0.6);
      const y = MAZE.y + (4.5 - j) * (MAZE.cell * 0.6);
      out.push(box(HEDGE, [x(i), x(n) + 4.2], [y - 0.9, y + 0.9], [0, 2.3]));
      i = n;
    }
    for (let i = 0; i < row.length; i++) if (row[i] === '1' && MAZE_WALLS[j + 1]?.[i] === '1') {
      const [x, y] = [MAZE.x + (i - 4.5) * (MAZE.cell * 0.6), MAZE.y + (4 - j) * (MAZE.cell * 0.6)];
      out.push(box(HEDGE, [x - 0.9, x + 0.9], [y - 1.4, y + 1.4], [0, 2.3]));
    }
  });
  // The nursery: six low glass houses with rows of green in them, the house with the boiler and its chimney.
  for (const [i, y] of [82, 92, 102, 112, 122].entries())
    for (const [a, b] of along(70, 118, 4)) {
      out.push(box(PANE, [a, b], [y - 3, y + 3], [0.5, 2.2]), box(STONE, [a, b], [y - 3.05, y + 3.05], [-0.2, 0.5]), { ...PANE, solid: { kind: 'gable', at: [(a + b) / 2, y, 2.2], half: [(b - a) / 2, 3.05, 1.9] } });
      for (const s of [-3, 3]) out.push(bar(IRON, [a, y + s, 2.2], [b, y + s, 2.2], 0.08), bar(IRON, [a, y + s, 2.2], [a, y, 4.1], 0.07));
      out.push(bar(IRON, [a, y, 4.1], [b, y, 4.1], 0.1), box({ look: 'foliage', colour: [0x6f9a3f, 0xc8567a, 0x8fb04a, 0xe0b04a, 0x5f8d3d][i]!, soft: true }, [a + 0.5, b - 0.5], [y - 2.2, y + 2.2], [0.5, 1.1]));
    }
  out.push(...houses(() => 0, [{ x: 134, y: 92, yaw: Math.PI / 2, long: 6, wide: 4, high: 5, wall: 0xc98a6a, roof: 0x59636b }, { x: -142, y: -72, yaw: 0.2, long: 5, wide: 3.6, high: 3.6, wall: 0xf0e4cc, roof: 0x8f4632 }, { x: 128, y: -106, yaw: -0.3, long: 5.5, wide: 3.6, high: 3.8, wall: 0xe6d3a8, roof: 0x8f4632 }, { x: 146, y: -92, yaw: 1.2, long: 4.4, wide: 3.2, high: 3.4, wall: 0xc9d3d0, roof: 0x59636b }]));
  for (let k = 0; k < 4; k++) out.push(bar(k === 3 ? { look: 'brick', colour: 0xe8dcc6 } : { look: 'brick', colour: 0xa8604c }, [134, 106, k * 5 - (k ? 0 : 1)], [134, 106, (k + 1) * 5], 1.5 - k * 0.12));
  // A round pavilion at the lake, a jetty with two rowing boats.
  const [px, py] = PAVILION;
  for (let k = 0; k < 8; k++) out.push(bar(IRON, [px + 4 * Math.cos(k * 0.785), py + 4 * Math.sin(k * 0.785), 0], [px + 4 * Math.cos(k * 0.785), py + 4 * Math.sin(k * 0.785), 4.6], 0.16));
  for (const yaw of [0, Math.PI / 4]) out.push(box(STONE, [px - 4.2, px + 4.2], [py - 4.2, py + 4.2], [-0.3, 0.4], yaw), { ...GREEN, solid: { kind: 'gable', at: [px, py, 4.6], half: [4.6, 4.6, 2.4], yaw } });
  out.push(ball(BRASS, [px, py, 7.4], 0.4), box({ look: 'boards', colour: 0xa98a5f }, [44, 46.4], [-80, -66], [-0.5, 0.1]));
  for (const [x, y, yaw, colour] of [[48.6, -76, 0.2, 0xb8423a], [41.6, -78, -0.15, 0x2f6fb0]] as const) out.push(box({ look: 'gloss', colour }, [x - 0.7, x + 0.7], [y - 1.9, y + 1.9], [WATER - 0.1, WATER + 0.35], yaw), box({ look: 'boards', colour: 0xc9a26a }, [x - 0.6, x + 0.6], [y - 0.2, y + 0.2], [WATER + 0.35, WATER + 0.42], yaw));
  // Clipped firs line the way to the south door, lamps between them.
  for (const x of [-11, 11]) for (const y of [-42, -50]) out.push(...tree([x * 1.25, y, 0], 1.5, true, 1), bar(GREEN, [x, y + 4, 0], [x, y + 4, 3], 0.09), ball({ look: 'glow', colour: 0xfff1c4 }, [x, y + 4, 3.2], 0.28));
  return out;
}
export const PAVILION = [-72, -92] as const;

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const course: readonly Gate[] = [
  { p: [-28, -62, 8], h: E, r: 4 },
  { p: [40, -68, 7.5], h: E, r: 4 },
  { p: [126, -42, 9.5], h: E, r: 4.2 },
  { p: [134, 0, 8.6], h: W, r: 4.2 },
  { p: [78, 0, 8.6], h: W, r: 4.2 },
  { p: [0, 0, 10.6], h: W, r: 4.2 },
  { p: [-78, 0, 8.6], h: W, r: 4.2 },
  { p: [-134, 0, 9.5], h: W, r: 4.2 },
  { p: [-156, 38, 13], h: N, r: 4.2 },
  { p: [-116, 72, 14], h: E, r: 4.2 },
  { p: [-46, 76, 11.5], h: E, r: 4.2 },
  { p: [0, 46, 8.4], h: S, r: 4.2 },
  { p: [0, -46, 8.6], h: S, r: 4.2 },
  { p: [36, -78, 13], h: E, r: 4.2 },
  { p: [112, -40, 27], h: N, r: 4.2 },
  { p: [52, 0, 45], h: W, r: 4.2 }
];
const start = { p: [-84, -56, 1.9], h: E } as const;

function trees(): Thing[] {
  const line = lineOf(start, course);
  const near = (x: number, y: number, r: number): boolean => line.some((p) => p[2] < 16 && Math.hypot(p[0] - x, p[1] - y) < r);
  const free = (x: number, y: number): boolean =>
    ground(x, y) === 0 && !near(x, y, 10) && !(Math.abs(x) < 126 && Math.abs(y) < 36) && !(Math.abs(x) < 46 && y > 30 && y < 136) && !(x > 62 && y > 72) && !(Math.abs(x - MAZE.x) < 27 && Math.abs(y - MAZE.y) < 27) && !(y < -30 && y > -72 && x > -112) &&
    Math.hypot(x - PAVILION[0], y - PAVILION[1]) > 12 && Math.hypot(x + 142, y + 72) > 11 && Math.hypot(x - 134, y + 100) > 18 && Math.abs(x - BRIDGE[0]) > 9;
  return woods(6013, 96, [-162, 162], [-124, 124], () => 0, free);
}

const way = (points: Strip['points'], width: number, colour = PATH): Strip => ({ look: 'gravel', colour, width, z: 0, points });
const strips: readonly Strip[] = [
  // Floors: paving in the ways of the house, sand in the west wing, earth in the beds.
  { look: 'earth', colour: 0x8a6f52, width: 60, z: 0, points: [[-40, 0], [40, 0]] }, { look: 'sand', colour: 0xe0c890, width: 32, z: 0, points: [[-120, 0], [-40, 0]] }, { look: 'earth', colour: 0x8a6f52, width: 32, z: 0, points: [[40, 0], [120, 0]] },
  { look: 'paving', colour: 0xd9cfbb, width: 17.4, z: 0.02, points: [[-122, 0], [122, 0]] }, { look: 'paving', colour: 0xd9cfbb, width: 17.4, z: 0.03, points: [[0, -33], [0, 33]] },
  way([[-130, -40], [130, -40]], 5), way([[0, -72], [0, -33]], 7), way([[0, 33], [0, 134]], 7), way([[-130, 44], [130, 44]], 5), way([[-130, -42.5], [-130, 46.5]], 5), way([[130, -42.5], [130, 46.5]], 5), way([[-44, 109], [44, 109]], 4),
  way([[122, 0], [130, 0]], 10), way([[-130, 0], [-122, 0]], 10), way([[64, 46.5], [64, 130]], 4), way([[64, 76], [128, 76]], 3), way([[-104, 46.5], [-104, 81]], 4), way([[BRIDGE[0], -72], [BRIDGE[0], -66]], 6), way([[BRIDGE[0], -140], [BRIDGE[0], -123]], 4)
];

/** Warm air: it rises over the four beds of the hall and gently over those of the wings, and stops below the glass. */
export const WARM = 1.5;
const rise = ([x, y, z]: Vec3): number => {
  if (!indoors([x, y, z])) return 0;
  const v = Math.abs(x) < HALL.x[1] ? HALL : EAST;
  const below = clamp((roofAt(v, y) - 3 - z) / 5, 0, 1) * clamp(z / 3, 0, 1);
  if (v !== HALL) return 0.4 * WARM * below * clamp((Math.abs(y) - 5) / 4, 0, 1);
  const over = clamp((Math.abs(x) - 7) / 6, 0, 1) * clamp((Math.abs(y) - 7) / 5, 0, 1);
  // What rises there comes down over the cross ways.
  return below * (WARM * over - 0.25 * (1 - over));
};

/** Butterflies over the beds: only drawn. */
const butterflies = (id: string, x: number, y: number, z: number, colour: number, phase: number): Mover => ({
  id,
  things: Array.from({ length: 5 }, (_, k): Thing[] => {
    const [a, r] = [k * 1.257, 0.8 + (k % 3) * 0.7];
    const at: Vec3 = [Math.cos(a) * r, Math.sin(a) * r, ((k * 7) % 5) * 0.5];
    return [-1, 1].map((s): Thing => ({ look: 'plain', colour: k % 2 ? colour : 0xf6efe0, soft: true, solid: { kind: 'pane', at: [at[0], at[1] + s * 0.13, at[2] + 0.06], u: [0.11, 0, 0], v: [0, s * 0.13, 0.09], thick: 0.01 } }));
  }).flat(),
  pose: (t) => ({ p: [x + 3 * Math.sin(t * 0.31 + phase), y + 2 * Math.sin(t * 0.47 + phase * 2), z + 1.2 * Math.sin(t * 0.83 + phase)], h: t * 0.5 + phase })
});
/** A small mower that goes round on the lawn before the house. */
const mower: Mover = {
  id: 'mower',
  things: [box({ look: 'gloss', colour: 0xe2622c }, [-0.5, 0.5], [-0.35, 0.35], [0.12, 0.5]), box({ look: 'rubber', colour: 0x24262b }, [-0.42, -0.1], [-0.42, 0.42], [0, 0.36])],
  pose: (t) => {
    const at = (s: number): readonly [number, number] => [60 + 32 * Math.sin(s * 0.032), -51 + 4 * Math.sin(s * 0.064)];
    const [[x, y], [u, v]] = [at(t), at(t + 0.2)];
    return { p: [x, y, 0], h: Math.atan2(v - y, u - x) };
  }
};
/** The gantry that waters the east wing: it runs along below the roof with a curtain of drops. */
export const GANTRY = { z: 16.2, from: 48, to: 112 } as const;
export const gantryAt = (t: number): number => (GANTRY.from + GANTRY.to) / 2 + ((GANTRY.to - GANTRY.from) / 2) * Math.sin(t * 0.06);
const gantry: Mover = {
  id: 'gantry',
  things: [
    bar(GREEN, [0, -9.5, 0], [0, 9.5, 0], 0.14), bar(GREEN, [0.9, -9.5, 0], [0.9, 9.5, 0], 0.14), ...[-9.5, 9.5].map((y) => box(BRASS, [-0.6, 1.5], [y - 0.4, y + 0.4], [-0.3, 0.3])),
    ...[-8, -7, 7, 8].flatMap((y) => Array.from({ length: 9 }, (_, k) => bar({ look: 'glow', colour: 0xe2f1f5, soft: true }, [0.45 + (k % 3) * 0.1, y + (k % 2) * 0.2, -0.8 - k * 1.5], [0.45 + (k % 3) * 0.1, y + (k % 2) * 0.2, -1.1 - k * 1.5], 0.025)))
  ],
  pose: (t) => ({ p: [gantryAt(t), 0, GANTRY.z], h: 0 })
};
const rails = (): Thing[] => [-9.9, 9.9].flatMap((y) => along(46, 114, 4).map(([a, b]) => bar(GREEN, [a, y, GANTRY.z], [b, y, GANTRY.z], 0.12)));

const FOUNTAIN = 5.4;
const everything = once((): Thing[] => [
  ...glasshouse(), ...gallery(), ...planted(), ...wings(), ...rails(),
  ...basin(0, 0, FOUNTAIN, 0.8), bar(STONE, [0, 0, 0], [0, 0, 2.2], 0.55), ball(STONE, [0, 0, 2.3], 1.2), ...jets(0, 0, 3.4, 2, 4.2, 10),
  ...bridge(), ...garden(), ...trees()
]);
export const palmhouse: PlaceDef = {
  id: 'palmhouse',
  half: [212, 176],
  ceiling: 95,
  ground,
  water: WATER,
  lake: true,
  get things() {
    return everything();
  },
  movers: [gantry, mower, butterflies('butterflies-1', -20, 15, 7, 0xe88a2f, 0), butterflies('butterflies-2', 19, -15, 9, 0x3f8fd0, 2), butterflies('butterflies-3', -18, -16, 12, 0xd9c23a, 4), butterflies('butterflies-4', 16, 13, 5, 0xc8567a, 5)],
  strips,
  green: (x, y) => !indoors([x, y, 1]) && !(Math.abs(x) < 5 && Math.abs(y) > 30) && !(Math.abs(Math.abs(y) - 42) < 6 && Math.abs(x) < 134),
  shelter: (p) => (indoors(p) ? 0 : 1),
  rise,
  round: [0, 0, 58],
  wind: [1.2, -0.7, 0],
  gust: 0.7,
  course,
  edition: 1,
  passages: [
    { p: [-120, 0, 6.5], h: E, r: 7 }, { p: [120, 0, 6.5], h: E, r: 7 }, { p: [0, -30, 5.8], h: N, r: 7 }, { p: [0, 30, 5.8], h: N, r: 7 },
    { p: [BRIDGE[0], BRIDGE[1], 2.6], h: E, r: 5 }, { p: [BRIDGE[0], BRIDGE[1] - 14.5, 2], h: E, r: 4.2 }, { p: [BRIDGE[0], BRIDGE[1] + 14.5, 2], h: E, r: 4.2 }
  ],
  view: { from: [-96, -92, 40], to: [-4, 0, 12] },
  pilot: [-86, -61],
  sock: [-92, -64],
  start
};
