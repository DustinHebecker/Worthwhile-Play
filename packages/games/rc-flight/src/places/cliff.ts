/**
 * Lighthouse cliff: a steep coast that faces the wind. In front of its edge the air rises and carries a glider along; a bay with a jetty,
 * a cleft below a rope bridge, needles and an arch of rock in the sea. Own design, after no real coast.
 */
import type { Gate } from '../course';
import { once } from '../lazy';
import { clamp, type Vec3 } from '../math';
import type { Mover, PlaceDef, Strip, Thing } from '../place';
import { ball, bar, box, outer, sail, tree, woods } from './build';
import { houses } from './village';

const hill = (x: number, at: number, wide: number): number => Math.exp(-(((x - at) / wide) ** 2));
const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
/** Where the land ends, y for each x: a bay, and a headland that carries the lighthouse. The sea lies south. */
export const edgeAt = (x: number): number => -8 + 30 * hill(x, 16, 26) - 38 * hill(x, 80, 19) + 2.2 * Math.sin(x * 0.19) + 1.2 * Math.sin(x * 0.41 + 1);
/** Width of the slope from the edge down to the water, m. */
const STEEP = 9;
const DEEP = -6;
const topAt = (x: number, y: number): number => 22 + 1.6 * Math.sin(x * 0.045 + 1) * Math.cos(y * 0.05) + 5 * smooth((y - 45) / 90) - 2.5 * hill(x, 16, 24);
/** The cleft: its middle for each y, and its floor, which climbs from the sea to the meadow. */
export const CLEFT = { from: -14, to: 66 } as const;
export const cleftAt = (y: number): number => -72 + 4 * Math.sin(y * 0.06);

export function ground(x: number, y: number): number {
  const edge = edgeAt(x);
  // A beach at the foot of the bay.
  const beach = 1.6 * hill(x, 16, 24) - (edge - STEEP - y) * 0.16;
  const low = Math.max(DEEP, Math.min(1.6, beach - 3 * (1 - hill(x, 16, 24))));
  const top = topAt(x, y);
  let z = low + (top - low) * smooth((y - edge + STEEP) / STEEP);
  const aside = Math.abs(x - cleftAt(y));
  if (aside < 17 && y < CLEFT.to) z = Math.min(z, Math.max(DEEP, -2 + (top + 2) * smooth((y - CLEFT.from) / (CLEFT.to - CLEFT.from))) + (top + 6) * smooth((aside - 7) / 9));
  return z;
}

/** Rising air in front of the edge, m/s: strongest a little seaward and above it, gone above and far out; behind the edge it sinks a little. */
export function riseAt([x, y, z]: Vec3): number {
  const out = edgeAt(x) - y;
  if (out > 45 || out < -30) return 0;
  const over = z - topAt(x, edgeAt(x));
  const high = over < 4 ? smooth((over + 24) / 28) : 1 - smooth((over - 4) / 26);
  return (2.9 * Math.exp(-(((out - 4) / 13) ** 2)) - 0.5 * hill(out, -20, 7)) * high;
}

const ROCK = { look: 'sand', colour: 0xa89a80, draw: 'rock' } as const;
const WHITE = { look: 'plaster', colour: 0xf4f1e8 } as const;
const BLUE = { look: 'plaster', colour: 0x2f6187 } as const;
const STEEL = { look: 'metal', colour: 0x8d979d } as const;
const WOOD = { look: 'wood', colour: 0x8f6b48 } as const;
const PLANKS = { look: 'boards', colour: 0xb08a5c } as const;
const ROPE = { look: 'plain', colour: 0x5b4c3a } as const;

/** Needles of rock off the coast: foot, radius, height. */
export const NEEDLES = [[-45, -33, 4.6, 18], [-51, -59, 5, 14], [-104, -44, 5.4, 19], [122, -54, 5, 12], [158, -44, 5.6, 17], [-146, -58, 5.2, 14], [-158, -38, 4.4, 20]] as const;
/** An arch of rock over the water; one flies through it along x. */
export const ARCH = { x: 20, y: -52, r: 8.2 } as const;
function rocks(): Thing[] {
  const out: Thing[] = [];
  NEEDLES.forEach(([x, y, r, high], n) => {
    for (let k = 0; k < 6; k++) out.push(ball(ROCK, [x + Math.sin(k * 2.1 + n) * 0.9, y + Math.cos(k * 1.7 + n) * 0.9, -1 + (k / 5) * (high - r * 0.4)], r * (1 - 0.115 * k)));
  });
  for (let k = 0; k <= 14; k++) {
    const a = (k / 14) * Math.PI;
    out.push(ball(ROCK, [ARCH.x + Math.sin(k * 1.9) * 0.8, ARCH.y + Math.cos(a) * (ARCH.r + 2.4), 1 + Math.sin(a) * (ARCH.r + 3)], 2.7 + 0.4 * Math.sin(k * 2.3)));
  }
  // Boulders at the foot of the cliff, not in the bay nor in the cleft.
  for (let x = -156, k = -4; x < 160; x += 7.5, k++) {
    if (Math.abs(x - 16) < 34 || Math.abs(x + 74) < 14) continue;
    const y = edgeAt(x) - STEEP - 1 - 1.5 * Math.sin(k * 2.7);
    out.push(ball(ROCK, [x, y, Math.max(-0.6, ground(x, y))], 1.6 + 0.9 * Math.sin(k * 1.3 + 1)));
  }
  return out;
}

export const LIGHT = { x: 80, y: -34 } as const;
const LIGHT_FOOT = ground(LIGHT.x, LIGHT.y);
/** Height of the lantern's floor. */
const LANTERN = LIGHT_FOOT + 15;
function lighthouse(): Thing[] {
  const { x, y } = LIGHT;
  const out: Thing[] = [];
  for (let k = 0; k < 5; k++) out.push(bar(k === 1 || k === 3 ? BLUE : WHITE, [x, y, LIGHT_FOOT + k * 3 - (k ? 0 : 1)], [x, y, LIGHT_FOOT + (k + 1) * 3], 2.3 - k * 0.2));
  out.push(box(STEEL, [x - 2.2, x + 2.2], [y - 2.2, y + 2.2], [LANTERN, LANTERN + 0.3]));
  // The lantern is open between its posts, so that one sees the light turn.
  for (let k = 0; k < 6; k++) {
    const [u, v] = [Math.cos((k / 3) * Math.PI) * 1.5, Math.sin((k / 3) * Math.PI) * 1.5];
    out.push(bar(STEEL, [x + u, y + v, LANTERN + 0.3], [x + u, y + v, LANTERN + 2.7], 0.08));
  }
  for (const [u, v, a, b] of [[-2.1, -2.1, 2.1, -2.1], [2.1, -2.1, 2.1, 2.1], [2.1, 2.1, -2.1, 2.1], [-2.1, 2.1, -2.1, -2.1]] as const) out.push(bar(STEEL, [x + u, y + v, LANTERN + 1.2], [x + a, y + b, LANTERN + 1.2], 0.05), bar(STEEL, [x + u, y + v, LANTERN + 0.2], [x + u, y + v, LANTERN + 1.2], 0.05));
  out.push(ball({ look: 'metal', colour: 0x2f6187 }, [x, y, LANTERN + 3], 1.75), bar(STEEL, [x, y, LANTERN + 4.6], [x, y, LANTERN + 6], 0.06));
  return out;
}

/** The rope bridge over the cleft: planks that sag, ropes, four posts. */
export const BRIDGE = { y: 14, half: 13 } as const;
function ropeBridge(): Thing[] {
  const { y, half } = BRIDGE;
  const mid = cleftAt(y);
  const [w, e] = [ground(mid - half - 3, y), ground(mid + half + 3, y)];
  const at = (t: number): number => w + (e - w) * t + 0.4 - 6 * t * (1 - t);
  const X = (t: number): number => mid - half - 3 + t * (half * 2 + 6);
  const out: Thing[] = [];
  const n = 14;
  for (let k = 0; k < n; k++) {
    const [a, b] = [k / n, (k + 1) / n];
    const z = at((a + b) / 2);
    out.push(box(PLANKS, [X(a), X(b)], [y - 0.8, y + 0.8], [z - 0.08, z + 0.08]));
    for (const s of [-0.8, 0.8]) out.push(bar(ROPE, [X(a), y + s, at(a) + 1.1], [X(b), y + s, at(b) + 1.1], 0.05));
    if (k) for (const s of [-0.8, 0.8]) out.push(bar(ROPE, [X(a), y + s, at(a)], [X(a), y + s, at(a) + 1.1], 0.03));
  }
  for (const t of [0, 1]) for (const s of [-0.9, 0.9]) out.push(bar(WOOD, [X(t), y + s, at(t) - 1.5], [X(t), y + s, at(t) + 1.8], 0.16));
  return out;
}

/** The jetty in the bay, and the goods lift between it and the meadow. */
const JETTY = { x: 24, from: -20, to: 6, z: 1.5 } as const;
const [TOP, FOOT]: readonly [Vec3, Vec3] = [[JETTY.x, 25, ground(JETTY.x, 25) + 9], [JETTY.x, -16, JETTY.z + 5]];
function bay(): Thing[] {
  const { x, from, to, z } = JETTY;
  const out: Thing[] = [];
  for (let y = from; y < to; y += 5.2) {
    out.push(box({ ...PLANKS, deck: true }, [x - 1.6, x + 1.6], [y, y + 5.2], [z - 0.25, z]));
    for (const s of [-1.4, 1.4]) out.push(bar(WOOD, [x + s, y + 0.4, -4], [x + s, y + 0.4, z + 0.7], 0.16));
  }
  for (const [[px, py, pz], foot] of [[TOP, ground(TOP[0], TOP[1])], [FOOT, -4]] as const) {
    for (const s of [-1.9, 1.9]) out.push(bar(WOOD, [px + s, py, foot - 0.4], [px + s * 0.4, py, pz], 0.17));
    out.push(bar(WOOD, [px - 1, py, pz], [px + 1, py, pz], 0.2));
  }
  out.push(bar({ look: 'metal', colour: 0x4a4f55 }, TOP, FOOT, 0.05));
  // Rowing boats on the beach, bathing huts in a row.
  ([[9, 7.5, 0.5, 0xc9584a], [14, 6.6, 0.2, 0x3f6f8f], [30, 5.5, 2.6, 0xe0b23c]] as const).forEach(([bx, by, yaw, colour]) => {
    const g = ground(bx, by);
    out.push({ look: 'gloss', colour, solid: { kind: 'box', at: [bx, by, g + 0.35], half: [1.7, 0.65, 0.35], yaw } }, { look: 'wood', colour: 0xc9a878, soft: true, solid: { kind: 'box', at: [bx, by, g + 0.72], half: [1.45, 0.48, 0.03], yaw } });
  });
  [0xd9695a, 0x4f8fa8, 0xe3bd55, 0x6fa06a, 0xb77fa8].forEach((wall, k) => {
    const hx = 7.6 + k * 3;
    const hy = edgeAt(hx) - STEEP - 0.6;
    const g = ground(hx, hy);
    out.push(box({ look: 'boards', colour: wall }, [hx - 1.1, hx + 1.1], [hy - 1.1, hy + 1.1], [g - 0.8, g + 2.3]), { look: 'boards', colour: 0xf2efe6, solid: { kind: 'gable', at: [hx, hy, g + 2.28], half: [1.3, 1.3, 0.9], yaw: Math.PI / 2 } });
  });
  return out;
}

/** Fence along the edge where a path leads to the lighthouse; stone walls, trees bent back from the wind. */
function meadow(): Thing[] {
  const out: Thing[] = [];
  for (let x = -52; x < 60; x += 4) {
    if (Math.abs(x + 2 - JETTY.x) < 5) continue;
    const [a, b] = [x, x + 4].map((u): Vec3 => [u, edgeAt(u) + 3.2, ground(u, edgeAt(u) + 3.2)]) as [Vec3, Vec3];
    out.push(bar(WOOD, [a[0], a[1], a[2] - 0.3], [a[0], a[1], a[2] + 1.05], 0.07), bar(WOOD, [a[0], a[1], a[2] + 0.95], [b[0], b[1], b[2] + 0.95], 0.045));
  }
  for (const [x0, y0, x1, y1] of [[-44, 70, 10, 74], [10, 74, 52, 66], [52, 66, 58, 40]] as const) {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 4);
    for (let k = 0; k < n; k++) {
      const [ax, ay, bx, by] = [x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, x0 + ((x1 - x0) * (k + 1)) / n, y0 + ((y1 - y0) * (k + 1)) / n];
      out.push(bar({ look: 'brick', colour: 0xa39a88 }, [ax, ay, ground(ax, ay) + 0.35], [bx, by, ground(bx, by) + 0.35], 0.45));
    }
  }
  [[-110, 42, 2.4], [-104, 58, 2], [-50, 78, 2.6], [-20, 82, 2.2], [30, 80, 2.7], [66, 74, 2.3], [100, 60, 2.6], [112, 44, 2], [96, 76, 2.4], [-118, 70, 2.8]].forEach(([x, y, size], k) => out.push(...tree([x!, y!, ground(x!, y!)], size!, k % 3 === 2, k % 4)));
  return out;
}

const cottages = houses(ground, [
  { x: 84, y: -12, yaw: 0.2, long: 4.6, wide: 2.8, high: 2.8, wall: 0xf4f1e8, roof: 0x4f6272 },
  { x: 72, y: -6, yaw: 1.7, long: 3, wide: 2.2, high: 2.4, wall: 0xf4f1e8, roof: 0x4f6272 },
  { x: 70, y: 48, yaw: -0.3, long: 5.4, wide: 3.2, high: 3.2, wall: 0xe9dcc0, roof: 0xa4553f },
  { x: 86, y: 54, yaw: 0.5, long: 6.5, wide: 3.4, high: 3.4, wall: 0x9c5b3f, roof: 0x6d5a4a, wood: true },
  { x: 14, y: 40, yaw: 0, long: 2.6, wide: 2, high: 2.4, wall: 0x7a8f6a, roof: 0x59636b, wood: true }
]);

/** The village behind the meadows, farms along the coast, woods; two fishing boats out at sea. */
const inland = houses(ground, [
  { x: -8, y: 108, yaw: 0, long: 5.6, wide: 3.4, high: 5, wall: 0xf4f1e8, roof: 0x4f6272, tower: true }, { x: -28, y: 100, yaw: 0.3, long: 4.4, wide: 3, high: 3.2, wall: 0xe9dcc0, roof: 0xa4553f }, { x: -30, y: 116, yaw: -0.2, long: 4.6, wide: 3, high: 3, wall: 0xf4f1e8, roof: 0x4f6272 },
  { x: 14, y: 98, yaw: -0.3, long: 4.2, wide: 3, high: 3.4, wall: 0xdfe4e0, roof: 0x7a4a3a }, { x: 26, y: 114, yaw: 0.2, long: 4.8, wide: 3.2, high: 3.2, wall: 0xf0e4cc, roof: 0xa4553f }, { x: 42, y: 102, yaw: 0, long: 4, wide: 2.8, high: 3, wall: 0xf4f1e8, roof: 0x4f6272 },
  { x: 142, y: 44, yaw: 0.5, long: 6, wide: 3.6, high: 3.8, wall: 0x9c5b3f, roof: 0x6d5a4a, wood: true }, { x: 156, y: 56, yaw: -0.2, long: 4.6, wide: 3, high: 3.2, wall: 0xf4f1e8, roof: 0xa4553f }, { x: -148, y: 40, yaw: 0.1, long: 5, wide: 3.2, high: 3.2, wall: 0xe9dcc0, roof: 0x4f6272 }
]);
const wider = (): Thing[] => [
  ...inland,
  ...woods(771, 80, [-162, 162], [10, 119], ground, (x, y) => outer(x, y, [124, 88]) && y > edgeAt(x) + 12 && !(Math.abs(x - 7) < 48 && y > 90) && Math.hypot(x - 148, y - 50) > 20 && Math.hypot(x + 148, y - 40) > 16 && Math.abs(x - 70) > 8),
  ...([[-60, -112, 0xb8423a], [120, -112, 0x3f7d5a]] as const).flatMap(([x, y, colour]): Thing[] => [box({ look: 'gloss', colour }, [x - 5, x + 5], [y - 1.8, y + 1.8], [-0.6, 1.5]), box(WHITE, [x - 3.6, x - 0.6], [y - 1.3, y + 1.3], [1.5, 3.8]), bar(STEEL, [x + 1.4, y, 1.5], [x + 1.4, y, 6.5], 0.12)])
];

/** The light: two bright lenses that turn once in eight seconds. */
const lamp: Mover = {
  id: 'light',
  things: [
    { ...STEEL, solid: { kind: 'bar', a: [0, 0, 0.3], b: [0, 0, 2.2], r: 0.12 } },
    ...[-0.62, 0.62].map((x): Thing => ({ look: 'glow', colour: 0xfff0b8, solid: { kind: 'bar', a: [x, 0, 1.4], b: [x * 1.25, 0, 1.4], r: 0.55 } })),
    { look: 'gloss', colour: 0x24384a, solid: { kind: 'box', at: [0, 0, 1.4], half: [0.5, 0.75, 0.75] } }
  ],
  pose: (t) => ({ p: [LIGHT.x, LIGHT.y, LANTERN], h: t * (Math.PI / 4) })
};
/** The basket of the goods lift goes up and down in fifty seconds and rests at both ends. */
const basket: Mover = {
  id: 'basket',
  things: [
    { ...STEEL, solid: { kind: 'bar', a: [0, 0, -0.1], b: [0, 0, -1.3], r: 0.05 } },
    { look: 'boards', colour: 0xc99a5c, solid: { kind: 'box', at: [0, 0, -1.8], half: [0.9, 0.7, 0.5] } }
  ],
  pose: (t) => {
    const k = 0.04 + 0.92 * smooth(0.5 - 0.75 * Math.cos((t * Math.PI) / 25));
    return { p: [TOP[0], TOP[1] + (FOOT[1] - TOP[1]) * k, TOP[2] + (FOOT[2] - TOP[2]) * k], h: 0 };
  }
};
/** Gulls sail to and fro in the rising air and show where it carries. Only drawn: nothing can hit them. */
const gull = (n: number, x: number, far: number, over: number, pace: number): Mover => {
  const at = (t: number): Vec3 => {
    const a = t * pace + n * 1.7;
    const u = x + far * Math.sin(a);
    return [u, edgeAt(u) - 5 - 3 * Math.sin(2 * a), topAt(u, edgeAt(u)) + over + 1.2 * Math.sin(a * 1.3 + n)];
  };
  return {
    id: `gull-${n}`,
    things: [
      { ...WHITE, soft: true, solid: { kind: 'bar', a: [-0.24, 0, 0], b: [0.24, 0, 0.03], r: 0.09 } },
      { look: 'gloss', colour: 0xe8a43a, soft: true, solid: { kind: 'bar', a: [0.32, 0, 0.03], b: [0.42, 0, 0], r: 0.03 } },
      ...[-1, 1].flatMap((s): Thing[] => [
        { look: 'plain', colour: 0xdfe4e6, soft: true, solid: { kind: 'bar', a: [0.05, 0, 0.05], b: [0.1, s * 0.4, 0.17], r: 0.045 } },
        { look: 'plain', colour: 0xaab4ba, soft: true, solid: { kind: 'bar', a: [0.1, s * 0.4, 0.17], b: [-0.08, s * 0.85, 0.1], r: 0.035 } }
      ])
    ],
    pose: (t) => {
      const [p, q] = [at(t), at(t + 0.1)];
      return { p, h: Math.atan2(q[1] - p[1], q[0] - p[0]) };
    }
  };
};

const SAND = { look: 'sand', colour: 0xcbb68c } as const;
const strips: readonly Strip[] = [
  // The path from the pilot along the edge to the lighthouse, and a mown runway.
  { ...SAND, width: 1.5, points: [[-60, 14], [-40, 6], [-18, 14], [-8, 27], [14, 34], [38, 27], [52, 8], [66, -12], [78, -28]] },
  { look: 'grass', colour: 0x9fbf5c, width: 9, points: [[-52, 50], [-8, 50]] },
  { ...SAND, width: 2.6, points: [[80, 260], [70, 90], [66, 60], [52, 8]] },
  { ...SAND, width: 2.6, points: [[70, 90], [30, 106], [-30, 108], [-100, 96], [-290, 110]] }
];

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const course: readonly Gate[] = [
  { p: [22, 48, 31], h: E, r: 4.2 },
  { p: [58, 22, 33], h: S + 0.5, r: 4.2 },
  { p: [100, -36, 24], h: S, r: 4.2 },
  { p: [70, -62, 12], h: W, r: 4 },
  { p: [ARCH.x, ARCH.y, 6], h: W, r: 2.9 },
  { p: [-12, -42, 9], h: W, r: 4 },
  { p: [-48, -46, 11], h: W, r: 3.6 },
  { p: [-92, -30, 20], h: W - 0.5, r: 4 },
  { p: [-112, 18, 33], h: N, r: 4.2 },
  { p: [-90, 66, 36], h: E - 0.2, r: 4.2 },
  { p: [-70, 40, 25], h: S, r: 3.6 },
  { p: [cleftAt(BRIDGE.y), BRIDGE.y, 14], h: S, r: 3 },
  { p: [-44, -24, 20], h: E, r: 4 },
  { p: [-14, 24, 32], h: N, r: 4.2 }
];

const everything = once((): Thing[] => [...rocks(), ...lighthouse(), ...ropeBridge(), ...bay(), ...meadow(), ...cottages, ...wider()]);
export const cliff: PlaceDef = {
  id: 'cliff',
  half: [208, 165],
  ceiling: 95,
  ground,
  water: 0,
  sea: true,
  get things() {
    return everything();
  },
  movers: [lamp, basket, gull(0, -20, 26, 7, 0.21), gull(1, -30, 20, 10, 0.26), gull(2, 40, 18, 8, 0.24), gull(3, -100, 16, 9, 0.23), gull(4, -10, 34, 12, 0.13), sail('sail-blue', 10, -80, 40, 0.026, 0x3f7fa8)],
  strips,
  green: (x, y) => ground(x, y) > 6,
  stone: 0xc9bda2,
  rise: riseAt,
  wind: [0.4, 2, 0],
  gust: 0.6,
  course,
  edition: 1,
  passages: [
    { p: [ARCH.x, ARCH.y, 3], h: W, r: 7.4 },
    { p: [cleftAt(BRIDGE.y), BRIDGE.y, 13], h: S, r: 6.5 }
  ],
  view: { from: [-30, -62, 34], to: [46, 0, 15] },
  pilot: [-34, 42],
  sock: [-28, 36],
  start: { p: [-44, 50, topAt(-44, 50) + 1.9], h: E }
};
