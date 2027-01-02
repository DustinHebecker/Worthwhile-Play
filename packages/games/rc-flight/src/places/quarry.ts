/**
 * Quarry: a pit in four steps, cut into a wooded hill, with a lake at its bottom, a crusher with its long belt, a tooth of rock left standing and a
 * building site at the way in. It is Sunday: one lorry on its round, nobody else about. Own design after no real place.
 */
import { lineOf, type Gate } from '../course';
import { once } from '../lazy';
import { clamp, type Vec3 } from '../math';
import type { Mover, PlaceDef, Strip, Thing } from '../place';
import { ball, bar, box, outer, tree, woods } from './build';
import { houses } from './village';

const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
/** Middle of the pit; it is a quarter longer than wide. */
export const PIT = { x: -10, y: 0, long: 1.25 } as const;
/** Walls between the steps: distance from the middle (across), and how high each is, m. */
export const WALLS = [46, 64, 82, 100] as const;
export const RISE = 9;
const THICK = 4.5;
/** Distance from the middle of the pit as its walls count it. */
export const offPit = (x: number, y: number): number => Math.hypot((x - PIT.x) / PIT.long, y);
const step = (r: number): number => WALLS.reduce((z, w) => z + RISE * smooth((r - w) / THICK), 0);
/** The hill falls to the plain in the east; the way into the pit is cut through its foot. */
function hill(x: number, y: number): number {
  const fall = 1 - smooth((x + 20) / 100);
  const humps = 1.4 * Math.sin(x * 0.06 + 1) * Math.sin(y * 0.05) + 0.6 * Math.sin(x * 0.13 + y * 0.09);
  const cut = x > 10 ? smooth((Math.abs(y) - 15) / 7) : 1;
  return (35 + humps) * fall * cut;
}
export const LAKE = { x: -26, y: -22, r: 13 } as const;
export const WATER = -1;
const shore = (x: number, y: number): number => smooth((LAKE.r + 2 - Math.hypot(x - LAKE.x, y - LAKE.y)) / 7);
export const ground = (x: number, y: number): number => Math.min(hill(x, y), step(offPit(x, y))) - 5 * shore(x, y);
const on = (x: number, y: number, over = 0): Vec3 => [x, y, ground(x, y) + over];
/** Share of bare rock and gravel, 0 … 1: the pit and the yards before it. */
export const bare = (x: number, y: number): number => Math.max(smooth((WALLS[3] + 4 - offPit(x, y)) / 4) * smooth((66 - x) / 20), smooth((19 - Math.abs(y)) / 5) * smooth((x - 10) / 10) * smooth((92 - x) / 12), smooth((26 - Math.hypot(x - SITE.x, y - SITE.y)) / 6), smooth((13 - Math.hypot(x - BASIN.x, y - BASIN.y)) / 4));

const STEEL = { look: 'metal', colour: 0x7c878e } as const;
const YELLOW = { look: 'gloss', colour: 0xe3ae2c } as const;
const DARK = { look: 'plain', colour: 0x2f3439 } as const;
const ROCK = { look: 'sand', colour: 0xb8a88a, draw: 'rock' } as const;
const CONCRETE = { look: 'concrete', colour: 0xb4b1a8 } as const;
const RUST = { look: 'metal', colour: 0xb25b36 } as const;

/** The long belt: from the heap at its foot up to the crusher, along y. One flies through below it. */
export const BELT = { x: -32, from: [-32, 2] as const, to: [20, 15] as const, legs: [-18, -4, 10] as const } as const;
export const beltAt = (y: number): number => BELT.from[1] + ((y - BELT.from[0]) / (BELT.to[0] - BELT.from[0])) * (BELT.to[1] - BELT.from[1]);
function crusher(): Thing[] {
  const { x, from, to, legs } = BELT;
  const out: Thing[] = [];
  const n = 8;
  for (let k = 0; k < n; k++) {
    const [a, b] = [from[0] + 2 + ((to[0] - from[0] - 2) * k) / n, from[0] + 2 + ((to[0] - from[0] - 2) * (k + 1)) / n];
    for (const s of [-0.9, 0.9]) out.push(bar(YELLOW, [x + s, a, beltAt(a)], [x + s, b, beltAt(b)], 0.16));
    out.push({ ...DARK, solid: { kind: 'pane', at: [x, (a + b) / 2, beltAt((a + b) / 2) + 0.15], u: [0.8, 0, 0], v: [0, (b - a) / 2, (beltAt(b) - beltAt(a)) / 2], thick: 0.08 } });
  }
  for (const y of legs) {
    const foot = Math.min(ground(x - 1.3, y), ground(x + 1.3, y)) - 0.5;
    for (const s of [-1, 1]) out.push(bar(STEEL, [x + s * 1.3, y, foot], [x + s * 0.9, y, beltAt(y) - 0.1], 0.14));
    out.push(bar(STEEL, [x - 1.1, y, beltAt(y) * 0.5], [x + 1.1, y, beltAt(y) * 0.5], 0.1));
  }
  // The heap under its low end, the crusher at its high end, two silos beside it.
  out.push(ball({ ...ROCK, colour: 0xc4b596 }, [x + 6, -36, -0.4], 3.2), ball({ ...ROCK, colour: 0xa99a7c }, [x + 1, -38.5, -0.6], 2.6));
  out.push(
    box({ look: 'metal', colour: 0x5f7f92 }, [x - 4, x + 4], [20.5, 28], [0, 15.5]), { look: 'metal', colour: 0x4b6675, solid: { kind: 'gable', at: [x, 24.25, 15.5], half: [4.4, 4.2, 2.2] } },
    box(DARK, [x - 1.6, x + 1.6], [20.3, 20.6], [12.6, 15.2]),
    // A gate for lorries, a band of windows, a stair up its side.
    box(DARK, [x + 3.9, x + 4.15], [22.4, 26.2], [0, 4.2]), ...[5.8, 9.6].map((z) => box({ look: 'glass', colour: 0x6f93a6 }, [x + 3.9, x + 4.12], [21.4, 27.2], [z, z + 1.1])), ...[0, 1, 2].map((k) => bar(STEEL, [x - 4.5, 21 + (k % 2) * 6, k * 4.6], [x - 4.5, 27 - (k % 2) * 6, k * 4.6 + 4.6], 0.22)),
    ...[9, 16].flatMap((d): Thing[] => [bar({ look: 'metal', colour: 0xa9b2b6 }, [x + d, 25, 2.6], [x + d, 25, 11], 2.6), ...[0, 1, 2, 3].map((k) => bar(STEEL, [x + d + 2 * Math.cos(k * 1.57 + 0.78), 25 + 2 * Math.sin(k * 1.57 + 0.78), 0], [x + d + 2 * Math.cos(k * 1.57 + 0.78), 25 + 2 * Math.sin(k * 1.57 + 0.78), 3], 0.16))])
  );
  return out;
}

/** What the saws left standing: a tooth of rock in the pit, and blocks at its foot. */
export const TOOTH = { x: 18, y: -26 } as const;
function rocks(): Thing[] {
  const { x, y } = TOOTH;
  const out: Thing[] = [[0, 0, -1, 7, 4.3, 3.6, 0.35], [0.4, -0.3, 7, 13, 3.6, 3, 0.62], [-0.2, 0.3, 13, 17.5, 2.9, 2.3, 0.2], [0.3, 0, 17.5, 20, 1.9, 1.6, 0.75]].map(([a, b, lo, hi, u, v, yaw]) => box({ look: 'sand', colour: 0xc2b394 }, [x + a! - u!, x + a! + u!], [y + b! - v!, y + b! + v!], [lo!, hi!], yaw));
  for (const [a, b, r] of [[5.6, 1, 1.5], [-5, 2.6, 1.9], [1, -5.4, 1.7], [4, 4.6, 1.2], [-3.6, -4.4, 1.3]] as const) out.push(ball(ROCK, [x + a, y + b, r * 0.3], r));
  // Blocks that were cut and not fetched, on the steps and on the floor.
  for (const [u, v, w, yaw] of [[30, 30, 1.3, 0.3], [34, 27, 1, 1.1], [6, 52, 1.2, 0.2], [-38, 57, 1.4, 0.7], [-88, 20, 1.2, 0.1], [-84, -30, 1.4, 0.9], [20, -58, 1.1, 0.5], [-20, -74, 1.3, 0.2], [-104, 2, 1.2, 0.4], [-12, 74, 1.2, 1.2]] as const) {
    const z = ground(u, v);
    out.push(box({ look: 'sand', colour: 0xcbbd9f }, [u - w * 1.3, u + w * 1.3], [v - w, v + w], [z - 0.6, z + w * 1.3], yaw));
  }
  return out;
}
/** A digger that has the day off, with its arm on the ground. */
function digger(x: number, y: number, h: number, colour: number): Thing[] {
  const z = ground(x, y);
  const [c, s] = [Math.cos(h), Math.sin(h)];
  const at = (a: number, b: number, up: number): Vec3 => [x + a * c - b * s, y + a * s + b * c, z + up];
  const block = (paint: Omit<Thing, 'solid'>, a: number, b: number, up: number, half: Vec3): Thing => ({ ...paint, solid: { kind: 'box', at: at(a, b, up), half, yaw: h } });
  return [
    ...[-1.1, 1.1].map((b) => block(DARK, 0, b, 0.5, [2, 0.35, 0.5])), block({ look: 'gloss', colour }, -0.4, 0, 1.7, [1.7, 1.2, 0.65]), block({ look: 'glass', colour: 0x36536b }, 0.7, 0.6, 2.7, [0.6, 0.5, 0.6]), block({ look: 'gloss', colour }, 0.7, 0.6, 3.4, [0.65, 0.55, 0.08]),
    bar({ look: 'gloss', colour }, at(1, -0.3, 2), at(3.6, -0.3, 4.6), 0.24), bar({ look: 'gloss', colour }, at(3.6, -0.3, 4.6), at(5.4, -0.3, 1.4), 0.18), block(DARK, 5.3, -0.3, 0.8, [0.4, 0.55, 0.5])
  ];
}

/** The building site at the way in: a hall of which only the frame stands, and a tower crane. */
export const SITE = { x: 112, y: 44 } as const;
export const FRAME = { x: [100, 124], y: [37, 51], high: 10.5 } as const;
export const CRANE = { x: 128, y: 62, top: 27 } as const;
function site(): Thing[] {
  const { x: [x0, x1], y: [y0, y1], high } = FRAME;
  const out: Thing[] = [];
  for (let k = 0; k <= 4; k++) {
    const x = x0 + ((x1 - x0) * k) / 4;
    for (const y of [y0, y1]) out.push(box(RUST, [x - 0.2, x + 0.2], [y - 0.2, y + 0.2], [0, high]));
    out.push(box(RUST, [x - 0.18, x + 0.18], [y0, y1], [high, high + 0.45]));
  }
  for (const y of [y0, (y0 + y1) / 2, y1]) out.push(box(RUST, [x0, x1], [y - 0.15, y + 0.15], [high + 0.45, high + 0.8]));
  out.push(box({ ...CONCRETE, colour: 0xc2bfb5 }, [x0 - 1, x1 + 1], [y0 - 1, y1 + 1], [-0.3, 0.04]));
  // Stacks of boards, containers to sit in, a fence post or two.
  out.push(box({ look: 'boards', colour: 0xb58c5a }, [98, 102], [56, 58.4], [0, 1.1]), box({ look: 'metal', colour: 0x3f7fa8 }, [106, 112], [57, 59.5], [0, 2.6]), box({ look: 'metal', colour: 0xd6d0c0 }, [113, 119], [57, 59.5], [0, 2.6]), box({ look: 'metal', colour: 0xb8452f }, [109.5, 115.5], [57, 59.5], [2.6, 5.2]));
  const { x, y, top } = CRANE;
  for (const a of [-0.7, 0.7]) for (const b of [-0.7, 0.7]) out.push(bar(YELLOW, [x + a, y + b, 0], [x + a, y + b, top], 0.1));
  for (let z = 1.5; z < top; z += 3) out.push(bar(YELLOW, [x - 0.7, y - 0.7, z], [x + 0.7, y + 0.7, z + 1.5], 0.07), bar(YELLOW, [x + 0.7, y - 0.7, z], [x - 0.7, y + 0.7, z + 1.5], 0.07));
  out.push(box(CONCRETE, [x - 2, x + 2], [y - 2, y + 2], [-0.2, 0.7]), bar(YELLOW, [x - 20, y, top + 0.5], [x + 7, y, top + 0.5], 0.4), box(CONCRETE, [x + 4.6, x + 7], [y - 0.8, y + 0.8], [top - 1.4, top + 0.2]), box({ look: 'glass', colour: 0x36536b }, [x - 1.9, x - 0.8], [y - 0.7, y + 0.7], [top - 1.9, top - 0.1]), bar(DARK, [x - 15, y, top], [x - 15, y, top - 7], 0.05));
  return out;
}
/** A ring of concrete blocks in which old explosives are blown up. */
export const BASIN = { x: 92, y: -56, r: 7.5 } as const;
function basin(): Thing[] {
  return Array.from({ length: 14 }, (_, k): Thing[] => {
    const a = (k / 14) * 2 * Math.PI;
    // Open to the south-east, where one drives in.
    if (k === 12) return [];
    const [x, y] = [BASIN.x + BASIN.r * Math.cos(a), BASIN.y + BASIN.r * Math.sin(a)];
    const z = ground(x, y);
    return [{ ...CONCRETE, solid: { kind: 'box', at: [x, y, z + 0.6], half: [0.55, 1.5, 0.9], yaw: a } }];
  }).flat();
}

/** A lorry between the crusher and the way out, always at walking pace. */
const ROUTE: readonly (readonly [number, number])[] = [[88, 4], [40, 4], [8, 8], [-16, 12], [-20, 6], [-10, -2], [14, -7], [44, -5], [88, -5], [94, 0]];
const LEGS = ROUTE.map((a, i) => {
  const b = ROUTE[(i + 1) % ROUTE.length]!;
  return { a, b, long: Math.hypot(b[0] - a[0], b[1] - a[1]) };
});
const ROUND = LEGS.reduce((n, l) => n + l.long, 0);
export const LORRY_PACE = 4.5;
const lorryOn = (metres: number): readonly [number, number] => {
  let left = ((metres % ROUND) + ROUND) % ROUND;
  for (const { a, b, long } of LEGS) {
    if (left <= long) return [a[0] + ((b[0] - a[0]) * left) / long, a[1] + ((b[1] - a[1]) * left) / long];
    left -= long;
  }
  return ROUTE[0]!;
};
const lorry: Mover = {
  id: 'lorry',
  things: [
    box(DARK, [-3.2, 3.2], [-1.1, 1.1], [0.7, 1]), ...[-2.1, 2.2].map((x) => bar(DARK, [x, -1.1, 0.7], [x, 1.1, 0.7], 0.7)), box(YELLOW, [1.5, 3.4], [-1.2, 1.2], [1, 2.9]), box({ look: 'glass', colour: 0x36536b }, [3.35, 3.5], [-1, 1], [1.9, 2.7]),
    box({ look: 'metal', colour: 0xd09a2a }, [-3.5, 1.2], [-1.4, 1.4], [1.1, 2.5]), ball({ ...ROCK, colour: 0xc4b596 }, [-1.1, 0, 2.3], 1)
  ],
  pose: (t) => {
    // Its heading is the way between its two axles: so it turns smoothly at corners.
    const [[x0, y0], [x1, y1]] = [lorryOn(t * LORRY_PACE), lorryOn(t * LORRY_PACE + 5)];
    const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
    return { p: on(x, y), h: Math.atan2(y1 - y0, x1 - x0) };
  }
};

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const course: readonly Gate[] = [
  { p: [100, 0, 7], h: W, r: 4 },
  { p: [52, 0, 7.5], h: W, r: 4 },
  { p: [4, 0, 8], h: W, r: 4 },
  { p: [BELT.x, 3, 5.2], h: W, r: 3.6 },
  { p: [-52, 20, 11], h: 1.2, r: 4 },
  { p: [-20, 54, 19], h: 0.15, r: 4 },
  { p: [40, 50, 21], h: -0.1, r: 4 },
  { p: [FRAME.x[0] + 12, (FRAME.y[0] + FRAME.y[1]) / 2, 5.4], h: E, r: 3.8 },
  { p: [146, 10, 10], h: S, r: 4 },
  { p: [104, -40, 11], h: W, r: 4 },
  { p: [34, -62, 27], h: W, r: 4 },
  { p: [-50, -96, 45], h: W, r: 4 },
  { p: [-132, -30, 47], h: N, r: 4 },
  { p: [-96, 50, 45], h: 0.6, r: 4 }
];
const start = { p: [146, -14, 1.9] as Vec3, h: 2.7 } as const;
const PILOT = [140, -24] as const;

const green = (x: number, y: number): boolean => bare(x, y) < 0.3;
const everything = once((): Thing[] => {
  const line = lineOf(start, course);
  const clear = (x: number, y: number, room: number) => line.every((p) => Math.hypot(p[0] - x, p[1] - y) > room);
  const wood = (x: number, y: number) => green(x, y) && clear(x, y, 9) && Math.hypot(x - PILOT[0], y - PILOT[1]) > 26 && Math.abs(y) > 24 && Math.hypot(x - SITE.x, y - SITE.y) > 30;
  return [
    ...crusher(), ...rocks(), ...site(), ...basin(), ...digger(-58, -14, 0.6, 0xe08a2c), ...digger(0, 40, -1.1, 0xe3ae2c), ...digger(-76, 40, 2.4, 0xd6a02a),
    ...houses(ground, [
      { x: 152, y: 30, yaw: 0.2, long: 4.6, wide: 3, high: 3.2, wall: 0xe9dcc0, roof: 0xa9503a }, { x: 150, y: 92, yaw: 1.1, long: 5, wide: 3.2, high: 3.4, wall: 0xd9b48c, roof: 0x8f4632 }, { x: 118, y: 100, yaw: -0.3, long: 4.4, wide: 3, high: 3, wall: 0xf1ead9, roof: 0xa9503a, wood: true },
      { x: 148, y: -84, yaw: 0.5, long: 5.4, wide: 3.2, high: 3.6, wall: 0xe6d6b8, roof: 0x8f4632, tower: true }, { x: 126, y: -98, yaw: -0.2, long: 4.4, wide: 2.9, high: 3, wall: 0x9c6b45, roof: 0xa9503a, wood: true }
    ]),
    ...woods(811, 120, [-157, 157], [-120, 120], ground, wood, (at, size, fir, tone) => tree(at, size * 0.9, fir, tone)),
    ...woods(812, 90, [-290, 290], [-250, 250], ground, (x, y) => outer(x, y, [260, 223]))
  ];
});
const strips: readonly Strip[] = [
  { look: 'gravel', colour: 0xa99d86, width: 6, points: [[240, -2], [160, -1], [96, 0], [40, 0], [4, 0]] },
  { look: 'gravel', colour: 0xa99d86, width: 5, points: [[96, 0], [104, 14], [110, 30]] },
  { look: 'gravel', colour: 0xa99d86, width: 4, points: [[100, -2], [100, -30], [93, -46]] }
];
export const quarry: PlaceDef = {
  id: 'quarry',
  half: [205, 168],
  ceiling: 115,
  ground,
  water: WATER,
  lake: true,
  get things() {
    return everything();
  },
  movers: [lorry],
  strips,
  green,
  bare,
  stone: 0xbcae92,
  // In the pit it is calm.
  shelter: ([x, y, z]) => (offPit(x, y) < WALLS[3] && x < 50 && z < 26 ? 0.5 : 1),
  round: [0, 0, 46],
  wind: [1.3, -0.7, 0],
  gust: 0.7,
  course,
  edition: 1,
  passages: [
    { p: [BELT.x, 3, 4.6], h: W, r: 4.2 }, { p: [BELT.x, 15, 6.5], h: W, r: 4.2 },
    { p: [103, 44, 5.2], h: E, r: 5 }, { p: [121, 44, 5.2], h: E, r: 5 }
  ],
  view: { from: [118, -104, 66], to: [-14, 2, 8] },
  pilot: PILOT,
  sock: [136, -32],
  start
};
