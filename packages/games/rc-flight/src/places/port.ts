/**
 * Container port: lanes between stacks, a ship at the quay, tall cranes over it, a shed one flies through. Two cranes move containers by the
 * flight's clock, so that ways open and narrow. Own design, after no real port; containers and ship bear no names.
 */
import { createRng } from '@wp/game-core';
import type { Gate } from '../course';
import { once } from '../lazy';
import { clamp, type Vec3 } from '../math';
import type { Mover, PlaceDef, Strip, Thing } from '../place';
import { along, ball, bar, box, sail, tree } from './build';

type Span = readonly [number, number];
/** Height of the yard above the sea, and where the quay ends. */
export const YARD = 2;
export const QUAY = -30;
const DEEP = -6;

/** One container: length, width, height, m. */
export const CONTAINER = [12.2, 2.44, 2.6] as const;
const [LONG, WIDE, HIGH] = CONTAINER;
/** Blocks of containers: three long and five wide; between them lanes along x and y. */
export const COLS: readonly Span[] = [[-104, -66], [-50, -12], [12, 50], [66, 104]];
export const ROWS: readonly Span[] = [[10, 22.4], [36, 48.4], [62, 74.4]];
const PITCH = [12.9, 2.5] as const;

const COLOURS = [0xb8452f, 0x2f6690, 0x3d7f5a, 0xd08a2c, 0x7d8790, 0x8a3f55, 0xd9d3c2, 0x2f8a8f] as const;
const STEEL = { look: 'metal', colour: 0x8d979d } as const;
const WHITE = { look: 'gloss', colour: 0xeeeae0 } as const;
const DARK = { look: 'gloss', colour: 0x24384a, soft: true } as const;
const TEAL = { look: 'gloss', colour: 0x2a7f86 } as const;
const ORANGE = { look: 'gloss', colour: 0xe07a2c } as const;
const RUBBER = { look: 'rubber', colour: 0x24262b } as const;

const darker = (c: number): number => [16, 8, 0].reduce((out, k) => out | (Math.round(((c >> k) & 255) * 0.8) << k), 0);
/** Containers side by side and on top of each other: one solid for each group of equal height, a coloured skin for each container. */
function stack(x: number, y: number, z: number, heights: readonly number[], colour: () => number): Thing[] {
  const out: Thing[] = [];
  const e = 0.03;
  const tints = heights.map((n) => Array.from({ length: n }, () => COLOURS[Math.floor(colour() * COLOURS.length)]!));
  for (let j = 0; j < heights.length; ) {
    let k = j;
    while (heights[k] === heights[j]) k++;
    if (heights[j]) out.push(box({ look: 'metal', colour: darker(darker(tints[j]![0]!)), deck: true }, [x, x + LONG], [y + j * PITCH[1], y + (k - 1) * PITCH[1] + WIDE], [z, z + heights[j]! * HIGH]));
    j = k;
  }
  heights.forEach((n, j) => {
    const [y0, y1] = [y + j * PITCH[1], y + j * PITCH[1] + WIDE];
    for (let k = 0; k < n; k++) {
      const paint = { look: 'gloss', colour: tints[j]![k]!, soft: true } as const;
      const [z0, z1] = [z + k * HIGH + 0.05, z + (k + 1) * HIGH - (k === n - 1 ? -e : 0.05)];
      out.push(box(paint, [x - e, x + LONG + e], [y0 - e, y1 + e], [z0, z1]));
      // Ribs and doors where one sees them: at the outer rows.
      if (j > 0 && j < heights.length - 1) continue;
      const shade = { ...paint, colour: darker(paint.colour) };
      for (const [a] of along(x + 0.6, x + LONG - 0.6, 7).slice(1)) out.push(box(shade, [a - 0.16, a + 0.16], [y0 - 0.08, y1 + 0.08], [z0 + 0.2, z1 - 0.25]));
      for (const v of [y0 + 0.25, (y0 + y1) / 2, y1 - 0.25]) out.push(box(shade, [x - 0.08, x + LONG + 0.08], [v - 0.05, v + 0.05], [z0 + 0.15, z1 - 0.15]));
    }
  });
  return out;
}

/** The alley through the middle block: here the yard crane builds a wall and takes it down again. `from` and `to`: feet of its two stacks. */
export const ALLEY = { x: (COLS[1]![0] + COLS[1]![1]) / 2, y: ROWS[1]![0] + 2 * PITCH[1] + WIDE / 2, from: COLS[1]![0] + LONG / 2, boxes: 3 } as const;
/** The container the ship's crane carries: over the ship and over the quay. */
export const LOAD = { x: -47.9, ship: -46, shore: -20, up: 8 + 2 * HIGH, down: YARD + 1.4 } as const;

const rng = createRng(41);
const pick = () => rng.next();
function yard(): Thing[] {
  const out: Thing[] = [];
  COLS.forEach((c, i) =>
    ROWS.forEach((r, j) => {
      // The shed stands in one block's place.
      if (i === 3 && j === 0) return;
      for (let k = 0; k < 3; k++) {
        const middle = i === 1 && j === 1;
        if (middle && k === 1) continue;
        const most = [3, 4, 5][j]!;
        const heights = Array.from({ length: 5 }, () => (middle ? 4 : 1 + Math.floor(pick() ** 0.7 * most)));
        // The place where the yard crane keeps its containers.
        if (middle && k === 0) heights[2] = 0;
        out.push(...stack(c[0] + k * PITCH[0], r[0], YARD, heights, pick));
      }
    })
  );
  return out;
}

/** A gate of containers across the northern lane: two walls with two containers laid over them. */
export const TUNNEL = { x: -84, y: 55.5, half: 4.1, top: YARD + 3 * HIGH } as const;
function tunnel(): Thing[] {
  const { x, y, half, top } = TUNNEL;
  const out = [...stack(x - LONG / 2, y - half - WIDE, YARD, [3], pick), ...stack(x - LONG / 2, y + half, YARD, [3], pick)];
  for (const s of [-1.3, 1.3]) out.push(box({ look: 'gloss', colour: s < 0 ? 0xd08a2c : 0x2f6690, deck: true }, [x + s - WIDE / 2, x + s + WIDE / 2], [y - LONG / 2, y + LONG / 2], [top, top + HIGH]));
  return out;
}

/** A crane at the quay: two pairs of legs on rails, a boom over the ship, stays from a tall frame. */
const BOOM = 28;
export const CRANES = [LOAD.x, -16, 26] as const;
function quayCrane(x: number, paint: Pick<Thing, 'look' | 'colour'>): Thing[] {
  const out: Thing[] = [];
  const [sea, land] = [-28, -12.5];
  for (const s of [-1, 1]) {
    for (const y of [sea, land]) {
      out.push(box(paint, [x + s * 8 - 0.6, x + s * 8 + 0.6], [y - 0.6, y + 0.6], [YARD + 0.8, BOOM]), box(RUBBER, [x + s * 8 - 1.6, x + s * 8 + 1.6], [y - 0.5, y + 0.5], [YARD, YARD + 0.8]));
      out.push(bar(paint, [x + s * 1.8, y, BOOM + 14 - (y === land ? 5 : 0)], [x + s * 8, y, BOOM], 0.35));
    }
    out.push(box(paint, [x + s * 8 - 0.4, x + s * 8 + 0.4], [sea, land], [17, 18]), bar(paint, [x + s * 8, sea, 18], [x + s * 8, land, BOOM], 0.25));
    // Girders of the boom, in pieces.
    for (const y of along(-66, -4, 4)) out.push(box(paint, [x + s * 1.9 - 0.35, x + s * 1.9 + 0.35], y, [BOOM, BOOM + 1.4]));
    out.push(bar(STEEL, [x + s * 1.8, sea, BOOM + 14], [x + s * 1.9, -62, BOOM + 1.4], 0.1), bar(STEEL, [x + s * 1.8, sea, BOOM + 14], [x + s * 1.9, -46, BOOM + 1.4], 0.1), bar(STEEL, [x + s * 1.8, sea, BOOM + 14], [x + s * 1.8, land, BOOM + 9], 0.2));
  }
  for (const y of [sea, land]) out.push(box(paint, [x - 8, x + 8], [y - 0.4, y + 0.4], [BOOM - 1, BOOM]));
  for (const y of [-65.6, -36, -4.4]) out.push(box(paint, [x - 1.9, x + 1.9], [y - 0.3, y + 0.3], [BOOM, BOOM + 1]));
  out.push(box(paint, [x - 2.2, x + 2.2], [sea - 0.4, sea + 0.4], [BOOM + 13.6, BOOM + 14.4]), box(WHITE, [x - 3.4, x + 3.4], [-10.5, -5], [BOOM + 1.4, BOOM + 4.6]), box(DARK, [x - 3.45, x + 3.45], [-9.5, -6], [BOOM + 2.6, BOOM + 3.6]));
  return out;
}

/** The ship at the quay: bays of containers with a gap wide enough to fly through, a bridge, a funnel. */
export const SHIP = { from: -80, to: 42, y: -46, half: 9, deck: 8, gap: [-28.4, -6.6] } as const;
function ship(): Thing[] {
  const { from, to, y, half, deck } = SHIP;
  const HULL = { look: 'metal', colour: 0x31506b } as const;
  const RED = { look: 'metal', colour: 0x8a3b32 } as const;
  const out: Thing[] = [];
  const slice = (x: Span, h: number, top: number) => out.push(box({ ...HULL, deck: true }, x, [y - h, y + h], [1.2, top]), box(RED, x, [y - h + 0.1, y + h - 0.1], [-4, 1.2]), box({ ...WHITE, soft: true }, x, [y - h - 0.03, y + h + 0.03], [top - 1.1, top - 0.7]));
  for (const x of along(from, to, 10)) slice(x, half, deck);
  // The bow gets slimmer and higher.
  [7.6, 5.8, 3.8, 1.6].forEach((h, i) => slice([to + i * 3, to + (i + 1) * 3], h, deck + 1));
  const bays = [LOAD.x - LONG / 2, -40.6, -5, 8, 21];
  bays.forEach((x, i) => {
    const heights = Array.from({ length: 7 }, (_, j) => (j === 0 || j === 6 ? 2 : 2 + Math.floor(pick() * 2.4)));
    // The slot below the crane: two deep, the third comes and goes.
    if (i === 0) heights[3] = 2;
    out.push(...stack(x, y - 3 * PITCH[1] - WIDE / 2, deck, heights, pick));
  });
  out.push(
    box(WHITE, [-67, -59], [y - 8, y + 8], [deck, 21]), box(WHITE, [-66, -60], [y - 9, y + 9], [21, 24]), box(DARK, [-66.05, -59.95], [y - 9.05, y + 9.05], [22, 23.2]),
    ...[10.5, 13.5, 16.5, 19].map((z) => box(DARK, [-67.05, -58.95], [y - 7, y + 7], [z, z + 1])),
    bar(STEEL, [-63, y, 24], [-63, y, 31], 0.15), bar(STEEL, [-63, y - 2.4, 28], [-63, y + 2.4, 28], 0.08),
    box({ look: 'gloss', colour: 0x31506b }, [-76, -71], [y - 2.2, y + 2.2], [deck, 20]), box({ ...ORANGE, soft: true }, [-76.05, -70.95], [y - 2.25, y + 2.25], [16.5, 18.5]),
    bar(STEEL, [to + 7, y, deck + 1], [to + 7, y, deck + 8], 0.14)
  );
  return out;
}

/** The shed: open at both ends, one flies through it along x. */
export const SHED = { x: [68, 104], y: 16.2, half: 7.2, high: 9.6 } as const;
function shed(): Thing[] {
  const { x, y, half, high } = SHED;
  const out: Thing[] = [];
  for (const s of along(x[0], x[1], 3)) {
    out.push(...[-1, 1].map((k) => box({ look: 'boards', colour: 0x9db0b5 }, s, [y + k * half - 0.25, y + k * half + 0.25], [YARD, YARD + high])));
    out.push({ look: 'metal', colour: 0x5f7a80, solid: { kind: 'gable', at: [(s[0] + s[1]) / 2, y, YARD + high], half: [(s[1] - s[0]) / 2, half + 0.6, 3] } });
  }
  for (const s of along(x[0], x[1], 6)) out.push(box({ look: 'glow', colour: 0xfff1c4, soft: true }, [s[0] + 1.6, s[0] + 4.4], [y - 0.2, y + 0.2], [YARD + high - 0.14, YARD + high - 0.04]));
  // Pallets along the walls.
  for (const [px, k, h] of [[73, -1, 1.6], [80, 1, 2.2], [88, -1, 1.2], [97, 1, 1.7]] as const) out.push(box({ look: 'plywood', colour: 0xc99a5e }, [px - 1.4, px + 1.4], [y + k * (half - 1.4) - 0.8, y + k * (half - 1.4) + 0.8], [YARD, YARD + h]));
  return out;
}

function quay(): Thing[] {
  const out: Thing[] = [];
  for (const x of along(-320, 320, 32)) out.push(box({ look: 'concrete', colour: 0xb3aea2, deck: true }, x, [QUAY - 2, QUAY + 1], [DEEP, YARD + 0.05]));
  for (let x = -120; x <= 120; x += 12) out.push(bar(RUBBER, [x, QUAY - 2.3, -0.5], [x, QUAY - 2.3, 1.5], 0.45), bar({ look: 'gloss', colour: 0xe3b02e }, [x + 6, QUAY - 0.8, YARD], [x + 6, QUAY - 0.8, YARD + 0.7], 0.25));
  // Lamps on tall masts at the ends of the lanes.
  for (const [x, y] of [[-110, 42], [118, 44], [-110, 81], [118, 81], [-110, -14], [118, -14]] as const) {
    out.push(bar(STEEL, [x, y, YARD], [x, y, 27], 0.22), box(STEEL, [x - 1.5, x + 1.5], [y - 0.3, y + 0.3], [27, 27.4]), box({ look: 'glow', colour: 0xfff6d8, soft: true }, [x - 1.4, x + 1.4], [y - 0.25, y + 0.25], [26.85, 27]));
  }
  // The flat truck that waits below the ship's crane.
  const { x, shore, down } = LOAD;
  out.push(box(ORANGE, [x - 6.6, x + 6.6], [shore - 1.3, shore + 1.3], [down - 0.5, down]), ...[-5, -3.4, 3.4, 5].map((u) => bar(RUBBER, [x + u, shore - 1.1, YARD + 0.5], [x + u, shore + 1.1, YARD + 0.5], 0.5)));
  // Buoys, and trees behind the yard.
  for (const [bx, by, colour] of [[-100, -74, 0xb8423a], [-30, -78, 0x2f7d4f], [70, -76, 0xb8423a], [104, -50, 0x2f7d4f]] as const) out.push(ball({ look: 'gloss', colour }, [bx, by, 0.2], 0.8), bar({ look: 'gloss', colour }, [bx, by, 0.8], [bx, by, 2.4], 0.12));
  for (let k = 0; k < 34; k++) out.push(...tree([-158 + k * 9.2 + pick() * 4, 111 + pick() * 8, YARD], 2 + pick(), k % 4 === 1, k % 4));
  return out;
}

/** The port goes on: more blocks to the north and the west, tanks, a second ship at anchor, goods wagons. */
const far = createRng(77);
function wider(): Thing[] {
  const out: Thing[] = [];
  const block = (x: number, y: number, most: number) => {
    for (let k = 0; k < 3; k++) out.push(...stack(x + k * PITCH[0], y, YARD, Array.from({ length: 5 }, () => 1 + Math.floor(far.next() ** 0.7 * most)), () => far.next()));
  };
  for (const [x] of COLS) block(x, 88, 3);
  for (const y of [10, 36, 62, 88]) block(-162, y, 4);
  block(122, 88, 3);
  block(122, 62, 3);
  for (const [x, y, r] of [[152, -8, 8], [152, 14, 8], [152, 36, 7]] as const) out.push(bar({ look: 'gloss', colour: 0xe4e2da }, [x, y, YARD - r], [x, y, YARD + 7], r), bar(ORANGE, [x - r - 0.3, y, YARD], [x - r - 0.3, y, YARD + 9], 0.15));
  // A tanker waits at anchor.
  const [ax, ay] = ANCHOR;
  const HULL = { look: 'metal', colour: 0x7a3b34, deck: true } as const;
  for (const x of along(ax - 34, ax + 30, 6)) out.push(box(HULL, x, [ay - 7, ay + 7], [-3, 5]));
  [5.6, 3.8, 1.6].forEach((h, i) => out.push(box(HULL, [ax + 30 + i * 3.4, ax + 33.4 + i * 3.4], [ay - h, ay + h], [-3, 5.6])));
  out.push(box(WHITE, [ax - 32, ax - 24], [ay - 6, ay + 6], [5, 14]), box(DARK, [ax - 32.05, ax - 23.95], [ay - 6.05, ay + 6.05], [11.6, 12.8]), box(TEAL, [ax - 33.4, ax - 32], [ay - 1.6, ay + 1.6], [5, 16]));
  for (const x of [-14, -4, 6, 16]) out.push(bar(STEEL, [ax + x, ay - 5, 5.7], [ax + x, ay + 5, 5.7], 0.35));
  out.push(bar(STEEL, [ax - 22, ay, 6], [ax + 28, ay, 6], 0.45), bar(STEEL, [ax + 24, ay, 5], [ax + 24, ay, 13], 0.18));
  return out;
}
/** Middle of the tanker. */
export const ANCHOR = [-96, -108] as const;

const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
/** Seconds of one container's way, and until the crane has the next one. */
export const CARRY = 14;
export const EACH = 22;
interface Move {
  readonly from: Vec3;
  readonly to: Vec3;
}
/** Up, across, down: where a load hangs after `t` seconds of its way. `top`: height at which it goes across. */
function hoisted({ from, to }: Move, top: number, t: number): Vec3 {
  const k = t / CARRY;
  const [up, over, down] = [smooth(k / 0.34), smooth((k - 0.26) / 0.48), smooth((k - 0.66) / 0.34)];
  return [from[0] + (to[0] - from[0]) * over, from[1] + (to[1] - from[1]) * over, from[2] + (top - from[2]) * up + (to[2] - top) * down];
}
/** A crane that carries out its moves in turn and begins anew after the last: where its hook is, and where every load. */
function works(moves: readonly (Move & { readonly load: number })[], top: number) {
  const at = (t: number) => {
    const turn = ((t % (moves.length * EACH)) + moves.length * EACH) % (moves.length * EACH);
    const n = Math.floor(turn / EACH);
    return { n, rest: turn - n * EACH };
  };
  const hook = (t: number): Vec3 => {
    const { n, rest } = at(t);
    if (rest <= CARRY) return hoisted(moves[n]!, top, rest);
    return hoisted({ from: moves[n]!.to, to: moves[(n + 1) % moves.length]!.from }, top, ((rest - CARRY) / (EACH - CARRY)) * CARRY);
  };
  const load = (i: number, t: number): Vec3 => {
    const { n, rest } = at(t);
    if (moves[n]!.load === i && rest <= CARRY) return hook(t);
    // Where its last move before now ended.
    for (let k = rest > CARRY ? 0 : 1; k <= moves.length; k++) {
      const m = moves[(n - k + 2 * moves.length) % moves.length]!;
      if (m.load === i) return m.to;
    }
    return moves[0]!.from;
  };
  return { hook, load };
}
/** The yard crane takes three containers from its stack into the alley, one on top of the other, and back. Positions are their undersides. */
const spot = (x: number, n: number): Vec3 => [x, ALLEY.y, YARD + n * HIGH];
const shifts = [0, 1, 2].map((i) => ({ load: i, from: spot(ALLEY.from, 2 - i), to: spot(ALLEY.x, i) }));
export const yardCrane = works([...shifts, ...[...shifts].reverse().map((m) => ({ load: m.load, from: m.to, to: m.from }))], YARD + 11.6);
/** The ship's crane takes one ashore and brings it back. */
const ashore = { load: 0, from: [LOAD.x, LOAD.ship, LOAD.up], to: [LOAD.x, LOAD.shore, LOAD.down] } as const;
export const shipCrane = works([ashore, { load: 0, from: ashore.to, to: ashore.from }], 21);

const container = (id: string, colour: number, pose: (t: number) => Vec3): Mover => ({
  id,
  things: [box({ look: 'gloss', colour }, [-LONG / 2, LONG / 2], [-WIDE / 2, WIDE / 2], [0.03, HIGH]), ...[-1, 1].map((s) => box({ ...STEEL, soft: true }, [s * (LONG / 2 - 0.15) - 0.18, s * (LONG / 2 - 0.15) + 0.18], [-WIDE / 2 - 0.03, WIDE / 2 + 0.03], [0, HIGH + 0.03]))],
  pose: (t) => ({ p: pose(t), h: 0 })
});
/** What grips a container; ropes above it in pieces, each seen only while the hook is below it. */
function hook(id: string, at: (t: number) => Vec3, beam: number): Mover[] {
  const piece = 2.5;
  const lowest = YARD + HIGH;
  return [
    { id: `${id}-hook`, things: [box({ look: 'gloss', colour: 0xe3b02e }, [-LONG / 2, LONG / 2], [-0.9, 0.9], [HIGH + 0.03, HIGH + 0.4]), box(STEEL, [-1.2, 1.2], [-0.7, 0.7], [HIGH + 0.4, HIGH + 1])], pose: (t) => ({ p: at(t), h: 0 }) },
    ...Array.from({ length: Math.ceil((beam - lowest) / piece) }, (_, k): Mover => {
      const z = beam - (k + 1) * piece;
      return {
        id: `${id}-rope-${k}`,
        things: [-1, 1].flatMap((s) => [-0.6, 0.6].map((v) => bar({ look: 'plain', colour: 0x30363b, soft: true }, [s * 1.1, v, 0], [s * 1.1, v, piece], 0.04))),
        pose: (t) => {
          const p = at(t);
          return p[2] + HIGH + 0.6 <= z + piece ? { p: [p[0], p[1], Math.max(z, p[2] + HIGH + 0.4 - piece * 0.2)], h: 0 } : null;
        }
      };
    })
  ];
}
/** The yard crane itself: it straddles the block and rolls along it. */
const TOP = YARD + 16.4;
const gantry: Mover = {
  id: 'gantry',
  things: [-6.7, 6.7].flatMap((x): Thing[] => [
    ...[-7.8, 7.8].flatMap((y) => [box(ORANGE, [x - 0.35, x + 0.35], [y - 0.35, y + 0.35], [YARD + 0.9, TOP]), bar(RUBBER, [x - 0.6, y, YARD + 0.5], [x + 0.6, y, YARD + 0.5], 0.5)]),
    box(ORANGE, [x - 0.4, x + 0.4], [-8.4, 8.4], [TOP, TOP + 1.2])
  ]).concat([-7.8, 7.8].map((y) => box(ORANGE, [-6.7, 6.7], [y - 0.25, y + 0.25], [YARD + 0.9, YARD + 1.6])), [box(WHITE, [-2, 2], [-1.6, 1.6], [TOP + 1.2, TOP + 2.6]), box(STEEL, [-7, 7], [-1.3, -0.9], [TOP + 0.9, TOP + 1.2]), box(STEEL, [-7, 7], [0.9, 1.3], [TOP + 0.9, TOP + 1.2])]),
  pose: (t) => ({ p: [yardCrane.hook(t)[0], ALLEY.y, 0], h: 0 })
};
const trolley: Mover = {
  id: 'trolley',
  things: [box(ORANGE, [-2.6, 2.6], [-1.8, 1.8], [BOOM + 1.4, BOOM + 2.2]), box(WHITE, [2.7, 4.3], [-1, 1], [BOOM - 1.4, BOOM + 0.8]), box(DARK, [2.68, 4.32], [-1.02, 0.4], [BOOM - 0.9, BOOM + 0.3])],
  pose: (t) => ({ p: [LOAD.x, shipCrane.hook(t)[1], 0], h: 0 })
};
/** Flat vehicles without a driver go to and fro along the quay road. */
const cart = (id: string, y: number, colour: number, ahead: number): Mover => ({
  id,
  things: [
    box(TEAL, [-6.8, 6.8], [-1.3, 1.3], [0.6, 1.3]), ...[-5, 5].map((x) => bar(RUBBER, [x, -1.15, 0.5], [x, 1.15, 0.5], 0.5)), box({ look: 'gloss', colour }, [-LONG / 2, LONG / 2], [-WIDE / 2, WIDE / 2], [1.35, 1.35 + HIGH]),
    ...[-6.5, 6.5].map((x) => box({ look: 'glow', colour: 0xffb347, soft: true }, [x - 0.2, x + 0.2], [-0.9, 0.9], [1.3, 1.5]))
  ],
  pose: (t) => ({ p: [92 * Math.sin(t * 0.05 + ahead), y, YARD], h: 0 })
});

const LINE = { look: 'plain', colour: 0xe8e2cf, z: YARD + 0.03 } as const;
const strips: readonly Strip[] = [
  { look: 'asphalt', colour: 0x8b8f90, width: 640, z: YARD, points: [[0, QUAY], [0, 108]] },
  // Lanes with dashes, frames around the blocks, rails of the quay cranes.
  ...[-1, 29, 55.2].map((y): Strip => ({ ...LINE, colour: 0xe3b84a, width: 0.3, dash: 3, points: [[-124, y], [124, y]] })),
  ...[-58, 0, 58].map((x): Strip => ({ ...LINE, colour: 0xe3b84a, width: 0.3, dash: 3, points: [[x, 6], [x, 82]] })),
  ...COLS.flatMap(([a, b]) => ROWS.map(([c, d]): Strip => ({ ...LINE, width: 0.2, points: [[a - 0.7, c - 0.7], [b + 0.7, c - 0.7], [b + 0.7, d + 0.7], [a - 0.7, d + 0.7], [a - 0.7, c - 0.7]] }))),
  ...[-28, -12.5].map((y): Strip => ({ look: 'metal', colour: 0x6b6f72, z: YARD + 0.03, width: 0.3, points: [[-124, y], [124, y]] }))
];

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const course: readonly Gate[] = [
  { p: [-66, -1, 10], h: E, r: 4 },
  { p: [-24, -1, 11], h: E, r: 4 },
  { p: [3, 34, 11], h: N, r: 4 },
  { p: [-30, 55.8, 11], h: W, r: 4 },
  { p: [TUNNEL.x, TUNNEL.y, YARD + 4], h: W, r: 2.9 },
  { p: [-116, 42, 13], h: S, r: 4 },
  { p: [-84, 28.4, 9], h: E, r: 4 },
  { p: [-12, 28.4, 9], h: E, r: 4 },
  { p: [58, 10, 11], h: S, r: 4 },
  { p: [66, -44, 11], h: S, r: 4 },
  { p: [22, -72, 14], h: W, r: 4 },
  { p: [-17.5, SHIP.y, 13.4], h: N, r: 4 },
  { p: [24, -1, 11], h: E, r: 4 },
  { p: [88, SHED.y, YARD + 5], h: E, r: 3.6 }
];

const everything = once((): Thing[] => [...quay(), ...ship(), ...CRANES.flatMap((x, i) => quayCrane(x, i === 1 ? ORANGE : TEAL)), ...yard(), ...tunnel(), ...shed(), ...wider()]);
export const port: PlaceDef = {
  id: 'port',
  half: [205, 165],
  ceiling: 95,
  ground: (_x, y) => (y > QUAY - 1 ? YARD : DEEP),
  water: 0,
  sea: true,
  get things() {
    return everything();
  },
  movers: [
    gantry, trolley, ...shifts.map((_, i) => container(`box-${i}`, [0xd9d3c2, 0xb8452f, 0x2f8a8f][i]!, (t) => yardCrane.load(i, t))), container('box-ship', 0xe3b02e, (t) => shipCrane.load(0, t)),
    ...hook('yard', yardCrane.hook, TOP), ...hook('ship', shipCrane.hook, BOOM + 1.4),
    cart('cart-near', -8, 0x3d7f5a, 0), cart('cart-far', 5, 0x8a3f55, 2.4), sail('sail-port', 30, -82, 50, 0.022, 0xc9584a)
  ],
  strips,
  green: (_x, y) => y > 109,
  // Between the stacks the sea breeze hardly blows.
  shelter: ([, y, z]) => (y > 8 && y < 76 && z < 12 ? 0.4 : 1),
  round: [0, 40, 26],
  wind: [0.6, 1.9, 0],
  gust: 0.6,
  course,
  edition: 1,
  passages: [
    { p: [TUNNEL.x, TUNNEL.y, YARD + 3.9], h: W, r: 4 },
    { p: [(SHED.x[0] + SHED.x[1]) / 2, SHED.y, YARD + 5], h: E, r: 6.5 },
    { p: [ALLEY.x, ALLEY.y, YARD + 6], h: N, r: 5.8 },
    { p: [-17.5, SHIP.y, 13], h: N, r: 9 }
  ],
  view: { from: [-96, -92, 52], to: [-8, 0, 6] },
  pilot: [-108, 5],
  sock: [-106, -9],
  start: { p: [-112, -1, YARD + 1.9], h: E }
};
