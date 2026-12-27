/**
 * Winter slope: a snowy hillside whose height changes all the way, with a cable car in motion, a snowy forest, a gallery against avalanches, a
 * piste with poles and a frozen lake. It is the day before the season opens: nobody is about. Own design after no real place.
 */
import { createRng } from '@wp/game-core';
import { lineOf, type Gate } from '../course';
import { once } from '../lazy';
import { clamp, type Vec3 } from '../math';
import type { Mover, PlaceDef, Strip, Thing } from '../place';
import { along, ball, bar, box, outer, woods } from './build';
import { houses } from './village';

const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
/** Height of the lake's ice. The hill falls from west to east down to it. */
export const ICE = 4;
const LAKE = { x: 104, y: -6, r: 25 } as const;
function hill(x: number, y: number): number {
  const fall = 42 * (1 - smooth((x + 150) / 236)) + 2.2 * Math.sin(x * 0.075 + 1) * smooth((70 - x) / 30);
  // The hill is a wide hollow: its sides rise. Humps all over it.
  const side = 9 * smooth((Math.abs(y) - 58) / 60);
  const humps = (0.7 * Math.sin(x * 0.13 + 0.6 * Math.sin(y * 0.07)) * Math.sin(y * 0.11 + 1) + 0.35 * Math.sin(x * 0.31 + y * 0.17)) * smooth((92 - x) / 30);
  return ICE + fall + side + humps;
}
/** The avalanche gallery: a roof on pillars over a road that crosses the hill; one flies through it along y. */
export const GALLERY = { x: 40, y: [10, 26], half: 5.2, high: 7.6 } as const;
/** Its road runs on a terrace: level across, cut into the hill. */
export function ground(x: number, y: number): number {
  const off = Math.abs(x - GALLERY.x);
  if (off > 16) return hill(x, y);
  const level = 1 - smooth((off - 6) / 10);
  return hill(x, y) * (1 - level) + hill(GALLERY.x, y) * level;
}
/** The wind flows down the hill and follows its slope; higher up it blows level. */
const FLOW = 2;
const riseAt = ([x, y, z]: Vec3): number => FLOW * clamp((ground(x + 2, y) - ground(x - 2, y)) / 4, -0.6, 0.6) * Math.exp(-Math.max(0, z - ground(x, y)) / 9);
const on = (x: number, y: number, over: number): Vec3 => [x, y, ground(x, y) + over];

const SNOW = { look: 'plaster', colour: 0xf4f8fb } as const;
const WOOD = { look: 'wood', colour: 0x7d5a3c } as const;
const STEEL = { look: 'metal', colour: 0x7f8c94 } as const;
const CONCRETE = { look: 'concrete', colour: 0xb4b2ab } as const;
const ROPE = { look: 'plain', colour: 0x353b40 } as const;

function gallery(): Thing[] {
  const { x, y, half, high } = GALLERY;
  const out: Thing[] = [];
  for (const s of along(y[0], y[1], 6)) {
    const z = ground(x, (s[0] + s[1]) / 2);
    out.push(
      box({ ...CONCRETE, deck: true }, [x - half - 1, x + half + 0.8], s, [z + high, z + high + 0.7]),
      box({ ...SNOW, soft: true }, [x - half - 1.1, x + half + 0.9], [s[0] - 0.02, s[1] + 0.02], [z + high + 0.7, z + high + 1.1]),
      // The wall towards the hill, pillars towards the valley.
      box(CONCRETE, [x - half - 1, x - half], s, [z - 3, z + high]),
      box(CONCRETE, [x + half, x + half + 0.7], [s[0] + 0.2, s[0] + 0.9], [z - 3, z + high])
    );
  }
  return out;
}

/** The cable car: stations, pylons, and cabins that go up on one side and down on the other. */
export const CABLE = { from: -110, to: 64, y: -30, apart: 2.6, over: 19 } as const;
const PYLONS = [CABLE.from, -66, -22, 22, CABLE.to] as const;
const topOf = (i: number): number => ground(PYLONS[i]!, CABLE.y) + (i === 0 || i === PYLONS.length - 1 ? 7 : CABLE.over);
/** Height of the rope above a point between the stations; it sags between the pylons. */
export function ropeAt(x: number): number {
  let i = 0;
  while (i < PYLONS.length - 2 && x > PYLONS[i + 1]!) i++;
  const t = clamp((x - PYLONS[i]!) / (PYLONS[i + 1]! - PYLONS[i]!), 0, 1);
  return topOf(i) + (topOf(i + 1) - topOf(i)) * t - 5 * t * (1 - t);
}
function cableCar(): Thing[] {
  const out: Thing[] = [];
  const { from, to, y, apart } = CABLE;
  PYLONS.slice(1, -1).forEach((x, i) => {
    const top = topOf(i + 1);
    const foot = ground(x, y);
    for (const s of [-1, 1]) out.push(bar(STEEL, [x + s * 1.6, y, foot - 0.6], [x, y, top], 0.32), bar(STEEL, [x, y, top - 1.6], [x, y + s * (apart + 0.5), top + 0.1], 0.16));
    out.push(box(STEEL, [x - 0.4, x + 0.4], [y - apart - 0.7, y + apart + 0.7], [top, top + 0.4]));
  });
  const n = 40;
  for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
    const [a, b] = [from + ((to - from) * k) / n, from + ((to - from) * (k + 1)) / n];
    out.push(bar(ROPE, [a, y + s * apart, ropeAt(a)], [b, y + s * apart, ropeAt(b)], 0.06));
  }
  // Both stations are open towards the rope; the cabins turn round inside, out of sight.
  for (const [x, s] of [[from, -1], [to, 1]] as const) {
    const z = Math.min(ground(x, y - 6), ground(x, y + 6), ground(x + s * 9, y)) - 0.5;
    const top = ropeAt(x) + 2.6;
    const span = (a: number, b: number): readonly [number, number] => (s < 0 ? [x - b, x - a] : [x + a, x + b]);
    out.push(
      box({ look: 'boards', colour: 0x9c6b45 }, span(1, 11), [y - 6.4, y - 5.8], [z, top]), box({ look: 'boards', colour: 0x9c6b45 }, span(1, 11), [y + 5.8, y + 6.4], [z, top]), box({ look: 'boards', colour: 0x9c6b45 }, span(10.4, 11), [y - 6.4, y + 6.4], [z, top]),
      box({ look: 'concrete', colour: 0xb4b2ab }, span(0.1, 10.3), [y - 5.75, y + 5.75], [z, ropeAt(x) - 4.4]), box({ look: 'metal', colour: 0x4f6272, deck: true }, span(0, 11.6), [y - 7, y + 7], [top, top + 0.4]), box({ ...SNOW, soft: true }, span(-0.05, 11.65), [y - 7.05, y + 7.05], [top + 0.4, top + 0.9])
    );
  }
  return out;
}
const WAY = CABLE.to - CABLE.from + 8;
/** Metres a cabin makes in a second, and how many there are. */
export const PACE = 3.2;
export const CABINS = 8;
/** Where a cabin is; null while it is in a station. */
export function cabinAt(n: number, t: number): { readonly x: number; readonly up: boolean } | null {
  const s = (((t * PACE + (n * 2 * WAY) / CABINS) % (2 * WAY)) + 2 * WAY) % (2 * WAY);
  const up = s < WAY;
  const x = up ? CABLE.to + 4 - s : CABLE.from - 4 + (s - WAY);
  return x > CABLE.to + 3 || x < CABLE.from - 3 ? null : { x, up };
}
const cabin = (n: number): Mover => {
  const colour = [0xd6452f, 0xe3b02e, 0x2a7f86, 0x7b5ea7][n % 4]!;
  return {
    id: `cabin-${n}`,
    things: [
      bar(STEEL, [0, 0, 0.1], [0, 0, -1.4], 0.07), box(STEEL, [-0.7, 0.7], [-0.12, 0.12], [-0.05, 0.25]),
      box({ look: 'gloss', colour }, [-1.3, 1.3], [-1, 1], [-3.9, -2.7]), box({ look: 'glass', colour: 0x36536b }, [-1.25, 1.25], [-0.95, 0.95], [-2.7, -1.6]), box({ look: 'gloss', colour }, [-1.35, 1.35], [-1.05, 1.05], [-1.6, -1.35])
    ],
    pose: (t) => {
      const at = cabinAt(n, t);
      return at && { p: [at.x, CABLE.y + (at.up ? 1 : -1) * CABLE.apart, ropeAt(clamp(at.x, CABLE.from, CABLE.to))], h: 0 };
    }
  };
};

/** A sail on runners goes round on the ice. */
const iceYacht: Mover = {
  id: 'ice-yacht',
  things: [
    bar({ look: 'gloss', colour: 0xd6452f }, [-1.8, 0, 0.35], [1.8, 0, 0.35], 0.22), bar(WOOD, [-0.9, -1.3, 0.25], [-0.9, 1.3, 0.25], 0.07), bar(WOOD, [0.3, 0, 0.4], [0.3, 0, 4.6], 0.05),
    { look: 'fabric', colour: 0xe3b02e, solid: { kind: 'gable', at: [-0.4, 0, 0.9], half: [0.04, 1.2, 3.6], yaw: Math.PI / 2 } }
  ],
  pose: (t) => ({ p: [LAKE.x + 14 * Math.cos(t * 0.22), LAKE.y + 14 * Math.sin(t * 0.22), ICE], h: t * 0.22 + Math.PI / 2 })
};

const [E, N, S] = [0, Math.PI / 2, -Math.PI / 2];
const gate = (x: number, y: number, over: number, h: number, r = 4): Gate => ({ p: on(x, y, over), h, r });
const course: readonly Gate[] = [
  gate(-80, 1, 8, E),
  gate(-46, CABLE.y, 7.5, S),
  gate(-25, -62, 9, E),
  gate(6, CABLE.y - 4, 7.5, N),
  gate(1, 16, 8, N),
  gate(16, 68, 7.5, E),
  gate(GALLERY.x, 46, 5.5, S),
  gate(GALLERY.x, 28, 3.9, S, 3),
  gate(GALLERY.x, 7.5, 4.4, S, 3.4),
  gate(64, -13, 8, E),
  { p: [104, 14, ICE + 9], h: N, r: 4 }
];
const start = { p: on(-114, 4, 1.9), h: E } as const;
const PILOT = [-108, 14] as const;

/** A fir under snow. */
const fir = ([x, y, z]: Vec3, size: number, tone: number): Thing[] => [
  bar({ look: 'wood', colour: 0x6d5138 }, [x, y, z - 0.6], [x, y, z + size * 1.4], 0.14 + size * 0.05),
  ...([[1.05, 0.78, [0x4d6f58, 0x567a60, 0x466552][tone]!], [1.85, 0.57, 0x9db8ae], [2.55, 0.35, 0xeef4f7]] as const).map(([h, r, colour]) => ball({ look: 'foliage', colour, draw: 'fir' }, [x, y, z + size * h], size * r))
];
const rng = createRng(63);
function forest(): Thing[] {
  const line = lineOf(start, course);
  const out: Thing[] = [];
  for (let k = 0; k < 900 && out.length < 230 * 4; k++) {
    const [x, y] = [-128 + rng.next() * 215, -88 + rng.next() * 176];
    const size = 1.7 + rng.next() * 1.5;
    // Free are the way of the course, the piste, the cable car, the gallery with its road, the field at the top.
    const room = 6 + size;
    const free =
      line.every((p) => Math.hypot(p[0] - x, p[1] - y) > room) && Math.abs(y - pisteAt(x)) > 11 && Math.abs(y - CABLE.y) > 9 && Math.abs(x - GALLERY.x) > 9 && (x > -90 || Math.abs(y) > 34) && Math.hypot(x - LAKE.x, y - LAKE.y) > LAKE.r + 8;
    if (free) out.push(...fir(on(x, y, 0), size, k % 3));
  }
  return out;
}

/** More forest all round, a hut on the northern ridge, farms in the valley. */
const huts = houses(ground, [
  { x: -132, y: 92, yaw: 0.4, long: 5, wide: 3.2, high: 3.2, wall: 0x9c6b45, roof: 0xeef4f7, wood: true }, { x: 138, y: -74, yaw: 0.3, long: 5, wide: 3.2, high: 3.2, wall: 0xe9dcc0, roof: 0xeef4f7 }, { x: 146, y: -58, yaw: 1.2, long: 6, wide: 3.6, high: 3.8, wall: 0x9c5b3f, roof: 0xeef4f7, wood: true },
  { x: 144, y: 82, yaw: -0.2, long: 4.4, wide: 3, high: 3, wall: 0xd9b48c, roof: 0xeef4f7 }, { x: 128, y: 98, yaw: 0.6, long: 4.6, wide: 3, high: 3.2, wall: 0xf1ead9, roof: 0xeef4f7 }, { x: -30, y: 102, yaw: 0, long: 4.2, wide: 2.8, high: 2.8, wall: 0x9c6b45, roof: 0xeef4f7, wood: true }
]);
const wider = (): Thing[] => [
  ...huts,
  ...woods(631, 150, [-154, 154], [-104, 104], ground, (x, y) => outer(x, y, [130, 88]) && [[-132, 92], [142, -66], [136, 90], [-30, 102], [118, 70]].every(([a, b]) => Math.hypot(x - a!, y - b!) > 13) && Math.abs(x - GALLERY.x) > 9, (at, size, _fir, tone) => fir(at, size, tone % 3)),
  ...woods(632, 90, [-290, 290], [-240, 240], ground, (x, y) => outer(x, y, [255, 205]), (at, size, _fir, tone) => fir(at, size, tone % 3))
];

/** The middle of the piste, which winds down the hill. */
const pisteAt = (x: number): number => 12 + 9 * Math.sin((x + 68) * 0.082 - 0.7);
function piste(): Thing[] {
  const out: Thing[] = [];
  for (let k = 0; k < 11; k++) {
    const x = -84 + k * 11;
    const colour = k % 2 ? 0x2f6690 : 0xd6452f;
    for (const s of [-1, 1]) {
      const y = pisteAt(x) + s * 5.5;
      out.push(bar({ look: 'gloss', colour }, on(x, y, -0.3), on(x, y, 1.9), 0.05), box({ look: 'fabric', colour }, [x - 0.03, x + 0.03], [y - 0.35, y + 0.35], [ground(x, y) + 1.2, ground(x, y) + 1.85]));
    }
  }
  return out;
}

function around(): Thing[] {
  const out: Thing[] = [];
  // Rocks that look out of the snow, on both sides of the hill.
  for (const [x, y, r] of [[-84, 74, 4], [-78, 80, 3], [-20, 84, 4.6], [48, 80, 3.6], [-96, -72, 4.4], [-40, -84, 4], [6, -82, 3.2], [58, -80, 4.2], [-60, 52, 2.6], [80, -64, 2.2]] as const) out.push(ball({ look: 'sand', colour: 0x8d8a84, draw: 'rock' }, on(x, y, r * 0.15), r), ball({ look: 'plaster', colour: 0xf4f8fb, draw: 'rock' }, on(x + 0.2, y, r * 0.55), r * 0.78));
  // A snowman beside the pilot.
  const [x, y] = [-104, 20];
  for (const [z, r] of [[0.5, 0.6], [1.35, 0.42], [1.95, 0.28]] as const) out.push(ball(SNOW, on(x, y, z), r));
  out.push(bar({ look: 'gloss', colour: 0xe07a2c }, on(x + 0.26, y, 1.95), on(x + 0.6, y, 1.92), 0.04), bar({ look: 'fabric', colour: 0x24262b }, on(x, y, 2.2), on(x, y, 2.45), 0.2));
  // Poles along the road.
  for (let v = -84; v <= 84; v += 12) if (Math.abs(v - 18) > 20 && Math.abs(v - CABLE.y) > 6 && Math.abs(v + 58) > 6) out.push(bar({ look: 'gloss', colour: 0xe07a2c }, on(GALLERY.x + 9, v, -0.2), on(GALLERY.x + 9, v, 1.6), 0.06));
  return out;
}
const WHITE_ROOF = 0xeef4f7;
const village = houses(ground, [
  { x: -118, y: -4, yaw: 1.57, long: 4.6, wide: 3, high: 3, wall: 0x9c6b45, roof: WHITE_ROOF, wood: true },
  { x: 96, y: 66, yaw: 0.2, long: 5, wide: 3.2, high: 3.4, wall: 0xe9dcc0, roof: WHITE_ROOF },
  { x: 112, y: 70, yaw: -0.3, long: 4.4, wide: 3, high: 3, wall: 0x9c6b45, roof: WHITE_ROOF, wood: true },
  { x: 84, y: 76, yaw: 0.9, long: 4.2, wide: 2.8, high: 3, wall: 0xd9b48c, roof: WHITE_ROOF },
  { x: 102, y: 82, yaw: 0, long: 5.5, wide: 3.2, high: 3.6, wall: 0xf1ead9, roof: WHITE_ROOF, tower: true },
  { x: 120, y: 54, yaw: 1.3, long: 4, wide: 2.8, high: 2.8, wall: 0xa8604c, roof: WHITE_ROOF }
]);

const disc = (r: number, n: number): (readonly [number, number])[] => Array.from({ length: n + 1 }, (_, k) => [LAKE.x + r * Math.cos((k / n) * 2 * Math.PI), LAKE.y + r * Math.sin((k / n) * 2 * Math.PI)]);
const strips: readonly Strip[] = [
  // The ice in rings, the piste, the road through the gallery.
  ...[2.5, 7.5, 12.5, 17.5, 22.5].map((r): Strip => ({ look: 'gloss', colour: 0xa9cbdc, width: 5.1, z: ICE + 0.04, points: disc(r, 28) })),
  { look: 'plaster', colour: 0xe3ecf4, width: 13, points: Array.from({ length: 27 }, (_, k): readonly [number, number] => [-94 + k * 5.4, pisteAt(-94 + k * 5.4)]) },
  { look: 'asphalt', colour: 0x9aa0a4, width: 5.5, points: Array.from({ length: 96 }, (_, k): readonly [number, number] => [GALLERY.x + 0.6, -238 + k * 5]) }
];

const everything = once((): Thing[] => [...gallery(), ...cableCar(), ...piste(), ...around(), ...village, ...forest(), ...wider()]);
export const winter: PlaceDef = {
  id: 'winter',
  half: [200, 150],
  ceiling: 115,
  ground,
  water: -20,
  get things() {
    return everything();
  },
  movers: [...Array.from({ length: CABINS }, (_, n) => cabin(n)), iceYacht],
  strips,
  green: () => false,
  stone: 0x8d8a84,
  snow: true,
  rise: riseAt,
  round: [-10, 6, 42],
  wind: [FLOW, 0.3, 0],
  gust: 0.6,
  course,
  edition: 1,
  passages: [
    { p: on(GALLERY.x, 18, 3.9), h: N, r: 4.4 },
    { p: on(-44, CABLE.y, 7), h: S, r: 7 },
    { p: on(0, CABLE.y, 7), h: S, r: 7 }
  ],
  view: { from: [128, -86, 52], to: [-6, 4, 24] },
  pilot: PILOT,
  sock: [-106, 26],
  start
};
