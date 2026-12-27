/**
 * Aircraft carrier: an old ship at anchor among rocks, kept as a museum, unarmed. One lands on its deck and flies through its open
 * hall. Own design, after no real ship.
 */
import type { Gate } from '../course';
import { RINGS } from '../figures';
import { once } from '../lazy';
import { clamp, type Vec3 } from '../math';
import type { Mover, PlaceDef, Strip, Thing } from '../place';
import { along, ball, bar, box, sail } from './build';

/** Height of the flight deck; floor and ceiling of the hall below it, m. The bow points east. */
export const DECK = 12;
export const HALL = { floor: 5, top: 10.6, half: 8.4, from: -58, to: 54 } as const;
/** Middle of the rings to land in. */
export const TARGET: Vec3 = [-22, 0, DECK];
const DEEP = -5;

/** Rocky islets: middle, radius, height above the water. */
const ISLETS = [[30, 46, 9, 2.2], [30, 71, 10, 3.4], [112, 60, 15, 4], [-108, -58, 18, 3], [64, -74, 11, 2.4], [-112, 66, 12, 2.6], [150, -84, 18, 4.5], [-158, 6, 14, 3], [-40, 112, 14, 3.6], [70, 112, 13, 2.8], [-30, -112, 17, 4]] as const;
const ground = (x: number, y: number): number => {
  let z = DEEP;
  for (const [cx, cy, r, high] of ISLETS) {
    const d = Math.hypot(x - cx, y - cy) / r;
    if (d < 1.6) z = Math.max(z, DEEP + (high - DEEP) * (1 - clamp(d / 1.6, 0, 1) ** 2) ** 2 + 0.35 * Math.sin(x * 1.1) * Math.sin(y * 0.9 + 1));
  }
  return z;
};

const HULL = { look: 'metal', colour: 0x5d7484 } as const;
const PALE = { look: 'metal', colour: 0xa9b6bd } as const;
const PLATING = { look: 'asphalt', colour: 0x7f888c, deck: true } as const;
const DARK = { look: 'gloss', colour: 0x24384a, soft: true } as const;
const STEEL = { look: 'metal', colour: 0x8d979d } as const;
const ROCK = { look: 'gravel', colour: 0x9c8f7c } as const;

function ship(): Thing[] {
  const { floor, top, half, from, to } = HALL;
  const out: Thing[] = [
    // The hull, its red bottom, a bow of two plates.
    ...along(from, to, 8).flatMap((x) => [
      box(HULL, x, [-9, 9], [0.6, floor - 0.3]),
      box({ look: 'metal', colour: 0x8a3b32 }, x, [-8.9, 8.9], [-4, 0.6]),
      box({ ...PALE, deck: true }, x, [-9, 9], [floor - 0.3, floor])
    ]),
    ...[-1, 1].map((s): Thing => ({ ...HULL, solid: { kind: 'box', at: [to + 4.8, s * 4.2, 1.6], half: [6.6, 0.6, 3.4], yaw: -s * 0.72 } })),
    box({ ...PALE, deck: true }, [to, to + 5], [-4.6, 4.6], [floor - 0.3, floor]),
    // The flight deck, narrower at the bow, with a wing to port.
    ...along(-62, 46, 9).map((x) => box(PLATING, x, [-13, 13], [top, DECK])),
    box(PLATING, [46, 55], [-11, 11], [top, DECK]),
    box(PLATING, [55, 63], [-8.4, 8.4], [top, DECK]),
    box(PLATING, [63, 66], [-5, 5], [top, DECK]),
    { ...PLATING, solid: { kind: 'box', at: [-16, 13, (top + DECK) / 2 + 0.2], half: [34, 5, (DECK - top) / 2 - 0.2], yaw: 0.12 } }
  ];
  // Walls of the hall with openings for light and for a way out.
  for (let x = from; x + 14 < to; x += 22.4)
    for (const s of [-1, 1]) {
      out.push(box(HULL, [x, x + 14], s < 0 ? [-half - 0.6, -half] : [half, half + 0.6], [floor, top]));
      for (const u of [3, 7, 11]) out.push(box({ look: 'glass', colour: 0xd9c88a, soft: true }, [x + u - 0.5, x + u + 0.5], s < 0 ? [-half - 0.65, -half + 0.05] : [half - 0.05, half + 0.65], [8.2, 9]));
    }
  // Lamps under the ceiling, crates and covered boats along the sides.
  for (let x = from + 6; x < to; x += 12) for (const y of [-4, 4]) out.push(box({ look: 'glow', colour: 0xfff1c4, soft: true }, [x - 1.6, x + 1.6], [y - 0.15, y + 0.15], [top - 0.12, top - 0.02]));
  ([[-50, 7, 0xb58a52], [-27, -6.9, 0x7a8f4a], [-6, 7, 0x3f6f8f], [16, -7, 0xb58a52], [38, 7, 0x9c4a3a]] as const).forEach(([x, y, colour]) => out.push(box({ look: 'boards', colour }, [x - 1.6, x + 1.6], [y - 1, y + 1], [floor, floor + 1.7])));
  // Struts under the wing of the deck, a gallery along the starboard side.
  for (let x = -44; x <= 14; x += 9.6) out.push(bar(STEEL, [x, 9, 6.4], [x, 14.4 + (x + 16) * 0.12, top + 0.3], 0.22));
  for (const x of [-50, -22, 34]) out.push(box(STEEL, [x - 6, x + 6], [-14.2, -13], [top - 0.4, top]));
  return out;
}

/** The island with bridge, funnel and mast on the starboard side, dressed with small flags. */
function island(): Thing[] {
  const out: Thing[] = [
    box(PLATING, [2, 30], [-16.5, -13], [10.6, DECK]),
    box(PALE, [6, 25], [-15.8, -11], [DECK, 16]),
    box(PALE, [12, 24], [-15.6, -10.4], [16, 18.6]),
    box(DARK, [11.9, 24.1], [-15.7, -10.3], [17.1, 18.1]),
    box(PALE, [13, 20], [-14.8, -11.4], [18.6, 21]),
    box(DARK, [12.9, 20.1], [-14.9, -11.3], [19.6, 20.4]),
    box({ look: 'metal', colour: 0x44525c }, [7, 10.6], [-14.8, -12], [16, 21.4]),
    box({ look: 'metal', colour: 0xc9862f }, [6.9, 10.7], [-14.9, -11.9], [19.4, 20.4]),
    bar(STEEL, [16, -13, 21], [16, -13, 31], 0.2),
    bar(STEEL, [16, -16, 26], [16, -10, 26], 0.1)
  ];
  for (const x of [8, 11, 14, 17, 20, 23]) out.push(box(DARK, [x - 0.4, x + 0.4], [-15.9, -10.9], [13.6, 14.4]));
  // Bunting from the mast to both ends of the ship: only drawn.
  const colours = [0xd9483a, 0xf0c24a, 0xf2f0e8, 0x2b6f8f];
  for (const [to, n] of [[[60, -8, DECK + 0.6], 18], [[-58, -12, DECK + 0.6], 28]] as const) {
    const at = (t: number): Vec3 => [16 + (to[0] - 16) * t, -13 + (to[1] + 13) * t, 30.6 + (to[2] - 30.6) * t - 5 * t * (1 - t)];
    for (let k = 0; k < n; k++) out.push(bar({ look: 'plain', colour: 0x4a4f55, soft: true }, at(k / n), at((k + 1) / n), 0.025));
    for (let k = 1; k < n; k++) {
      const p = at(k / n);
      out.push({ look: 'plain', colour: colours[k % 4]!, soft: true, solid: { kind: 'box', at: [p[0], p[1], p[2] - 0.45], half: [0.5, 0.02, 0.38] } });
    }
  }
  return out;
}

/** An old propeller aircraft on the deck, folded up under a cover. */
const parked = (x: number, y: number, colour: number): Thing[] => [
  { look: 'fabric', colour, solid: { kind: 'bar', a: [x - 2.6, y, DECK + 0.95], b: [x + 2, y, DECK + 1.25], r: 0.6 } },
  { look: 'fabric', colour, solid: { kind: 'box', at: [x + 0.7, y, DECK + 1.75], half: [0.9, 1.7, 0.16] } },
  ...[-1, 1].map((s): Thing => ({ look: 'fabric', colour, solid: { kind: 'box', at: [x + 0.7, y + s * 1.7, DECK + 2.6], half: [0.85, 0.14, 1] } })),
  { look: 'fabric', colour, solid: { kind: 'box', at: [x - 2.8, y, DECK + 1.9], half: [0.45, 0.08, 0.8] } },
  ...[-0.9, 0.9].map((s): Thing => ({ look: 'rubber', colour: 0x24262b, solid: { kind: 'bar', a: [x + 1, y + s, DECK + 0.28], b: [x + 1, y + s * 1.15, DECK + 0.28], r: 0.28 } }))
];

/** An arch of rock over a channel between two islets; one flies through it along x. */
export const ARCH = { x: 30, y: 58.5, r: 7.4 } as const;
function rocks(): Thing[] {
  const out: Thing[] = [];
  for (let k = 0; k <= 14; k++) {
    const a = (k / 14) * Math.PI;
    out.push(ball({ ...ROCK, draw: 'rock' }, [ARCH.x + Math.sin(k * 2.4) * 0.7, ARCH.y + Math.cos(a) * (ARCH.r + 2.2), 1.5 + Math.sin(a) * (ARCH.r + 2.4)], 2.5 + 0.35 * Math.sin(k * 1.7)));
  }
  for (const [x, y, r] of [[26, 74, 4.2], [35, 72, 3.4], [33, 43, 3], [-104, -60, 5], [-113, -52, 4], [66, -76, 4], [58, -72, 2.6], [118, 54, 4.4], [-110, 68, 4.6], [-118, 62, 3], [48, 64, 1.8], [-70, 60, 2]] as const)
    out.push(ball({ ...ROCK, draw: 'rock' }, [x, y, Math.max(-0.4, ground(x, y)) + r * 0.25], r));
  // The lighthouse.
  const [x, y] = [110, 62];
  const z = ground(x, y);
  for (let k = 0; k < 5; k++) out.push(bar({ look: 'plaster', colour: k % 2 ? 0xf2efe6 : 0xb8423a }, [x, y, z + k * 2.6 - (k ? 0 : 1)], [x, y, z + (k + 1) * 2.6], 1.9 - k * 0.16));
  out.push(
    box(STEEL, [x - 1.7, x + 1.7], [y - 1.7, y + 1.7], [z + 13, z + 13.3]),
    bar({ look: 'glass', colour: 0xbfd6dd }, [x, y, z + 13.3], [x, y, z + 14.9], 0.9),
    ball({ look: 'glow', colour: 0xffe9a8, soft: true }, [x, y, z + 14.2], 0.6),
    ball({ look: 'metal', colour: 0xb8423a }, [x, y, z + 15], 1)
  );
  // Buoys with a pole on top.
  for (const [bx, by, colour] of [[-84, 22, 0xb8423a], [-84, -26, 0x2f7d4f], [84, 30, 0xb8423a], [92, -44, 0x2f7d4f], [6, 28, 0xf0c24a]] as const) out.push(ball({ look: 'gloss', colour }, [bx, by, 0.2], 0.8), bar({ look: 'gloss', colour }, [bx, by, 0.8], [bx, by, 2.4], 0.12));
  return out;
}

/** A research platform on four legs far out: one flies through below its deck. Two boats lie at anchor. */
export const PLATFORM = { x: -138, y: 104, half: 9, deck: 15 } as const;
function farther(): Thing[] {
  const { x, y, half, deck } = PLATFORM;
  const YELLOW = { look: 'gloss', colour: 0xe3b02e } as const;
  const out: Thing[] = [
    box({ ...STEEL, deck: true }, [x - half, x + half], [y - half, y + half], [deck - 0.6, deck]), box(PALE, [x - 6, x + 1], [y - 6, y + 1], [deck, deck + 4]), box(DARK, [x - 6.05, x + 1.05], [y - 6.05, y + 1.05], [deck + 1.6, deck + 2.6]),
    bar(STEEL, [x + 5, y - 5, deck], [x + 5, y - 5, deck + 11], 0.25), bar(YELLOW, [x + 5, y + 5, deck], [x + 5, y + 5, deck + 6], 0.4), bar(YELLOW, [x + 5, y + 5, deck + 6], [x + 15, y + 9, deck + 9], 0.25)
  ];
  for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(bar(YELLOW, [x + a * 7.4, y + b * 7.4, -5], [x + a * 7.4, y + b * 7.4, deck - 0.6], 0.8));
  for (const [bx, by, colour] of [[134, 96, 0x2b6f8f], [-150, -96, 0xb8423a], [104, -112, 0x3f7d5a]] as const)
    out.push(box({ look: 'gloss', colour }, [bx - 6, bx + 5], [by - 2, by + 2], [-0.6, 1.6]), box({ look: 'plaster', colour: 0xf2efe6 }, [bx - 4, bx - 0.5], [by - 1.5, by + 1.5], [1.6, 4]), box(DARK, [bx - 4.05, bx - 0.45], [by - 1.55, by + 1.55], [2.7, 3.4]), bar(STEEL, [bx + 1.5, by, 1.6], [bx + 1.5, by, 7], 0.12));
  for (const [rx, ry, r] of [[156, -88, 5], [146, -78, 3.6], [-160, 10, 4], [-44, 114, 4.6], [-34, 108, 3.4], [72, 114, 3.6], [-26, -116, 5], [-36, -108, 3.6]] as const) out.push(ball({ ...ROCK, draw: 'rock' }, [rx, ry, Math.max(-0.4, ground(rx, ry)) + r * 0.25], r));
  return out;
}

const circle = (r: number, n = 28): (readonly [number, number])[] => Array.from({ length: n + 1 }, (_, k) => [TARGET[0] + r * Math.cos((k / n) * 2 * Math.PI), TARGET[1] + r * Math.sin((k / n) * 2 * Math.PI)]);
const PAINT = { look: 'plain', colour: 0xf2f0e8, z: DECK } as const;
const strips: readonly Strip[] = [
  // A runway along the ship with threshold bars at the stern; rings and a cross to land in.
  { ...PAINT, width: 0.35, dash: 3, points: [[-4, 0], [60, 0]] },
  ...[-6.4, 6.4].map((y): Strip => ({ ...PAINT, width: 0.35, points: [[-60, y], [62, y]] })),
  ...[-4.5, -2.7, -0.9, 0.9, 2.7, 4.5].map((y): Strip => ({ ...PAINT, width: 0.8, points: [[-60.5, y], [-55, y]] })),
  ...RINGS.map(([r]): Strip => ({ ...PAINT, width: 0.5, points: circle(r) })),
  { ...PAINT, width: 0.3, points: [[TARGET[0] - 7.5, 0], [TARGET[0] + 7.5, 0]] },
  { ...PAINT, width: 0.3, points: [[TARGET[0], -5.5], [TARGET[0], 5.5]] }
];

/** The antenna on the mast turns once in five seconds. */
const radar: Mover = {
  id: 'radar',
  things: [
    { ...STEEL, solid: { kind: 'box', at: [0, 0, 0], half: [2.1, 0.12, 0.55] } },
    { ...STEEL, solid: { kind: 'bar', a: [0, 0, -0.5], b: [0, 0, 0.5], r: 0.2 } }
  ],
  pose: (t) => ({ p: [16, -13, 23.6], h: t * 1.25 })
};
/** A tug that goes round the ship. */
const tug: Mover = {
  id: 'tug',
  things: [
    { look: 'gloss', colour: 0xb8423a, solid: { kind: 'box', at: [-0.4, 0, 0.6], half: [3.2, 1.5, 0.75] } },
    { look: 'gloss', colour: 0xb8423a, solid: { kind: 'box', at: [2.8, 0, 0.7], half: [1.06, 1.06, 0.7], yaw: Math.PI / 4 } },
    { look: 'plaster', colour: 0xf2efe6, solid: { kind: 'box', at: [0.4, 0, 2.1], half: [1.2, 1, 0.9] } },
    { look: 'gloss', colour: 0x24384a, soft: true, solid: { kind: 'box', at: [0.4, 0, 2.45], half: [1.23, 1.03, 0.3] } },
    { look: 'gloss', colour: 0xf0c24a, solid: { kind: 'bar', a: [-1.5, 0, 1.3], b: [-1.5, 0, 3.4], r: 0.35 } }
  ],
  pose: (t) => {
    const at = (s: number): readonly [number, number] => [90 * Math.cos(s * 0.045 + 2), 36 * Math.sin(s * 0.045 + 2)];
    const [[x, y], [u, v]] = [at(t), at(t + 0.1)];
    return { p: [x, y, 0], h: Math.atan2(v - y, u - x) };
  }
};

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const course: readonly Gate[] = [
  { p: [10, 4, 18.5], h: E, r: 4.2 },
  { p: [84, 28, 13], h: N, r: 4.2 },
  { p: [ARCH.x, ARCH.y, 5.5], h: W, r: 2.9 },
  { p: [-44, 50, 11], h: W, r: 4 },
  { p: [-96, 22, 11], h: S, r: 4 },
  { p: [-60, 0, 7.8], h: E, r: 2.6 },
  { p: [58, 0, 7.8], h: E, r: 2.6 },
  { p: [96, -26, 13], h: S, r: 4 },
  { p: [48, -52, 18], h: W, r: 4 },
  { p: [-24, -38, 8], h: W, r: 4 },
  { p: [-92, -20, 14], h: N, r: 4.2 },
  { p: [-40, 4, 16.6], h: E, r: 4 }
];

const everything = once((): Thing[] => [...ship(), ...island(), ...[34, 41, 48].flatMap((x, i) => parked(x, i === 2 ? -6.8 : -10, [0x7f8a6a, 0x6f8496, 0x8a7f6a][i]!)), ...rocks(), ...farther()]);
export const carrier: PlaceDef = {
  id: 'carrier',
  half: [205, 165],
  ceiling: 90,
  ground,
  water: 0,
  sea: true,
  get things() {
    return everything();
  },
  movers: [radar, tug, sail('sail-red', -40, 74, 30, 0.03, 0xc9584a), sail('sail-white', 10, -72, 34, 0.024, 0xf2f0e8), sail('sail-far', 24, -98, 26, 0.03, 0x3f7fa8)],
  strips,
  target: TARGET,
  wind: [-2.2, 0.5, 0],
  gust: 0.7,
  course,
  edition: 1,
  passages: [
    { p: [(HALL.from + HALL.to) / 2, 0, 7.8], h: E, r: 4.1 },
    { p: [ARCH.x, ARCH.y, 3], h: W, r: 7.4 },
    { p: [PLATFORM.x, PLATFORM.y, 7], h: E, r: 6.2 }, { p: [PLATFORM.x, PLATFORM.y, 7], h: N, r: 6.2 }
  ],
  view: { from: [-92, -46, 30], to: [6, 4, 7] },
  pilot: [-20, 12],
  sock: [-57, 11],
  start: { p: [-50, 0, DECK + 1.9], h: E }
};
