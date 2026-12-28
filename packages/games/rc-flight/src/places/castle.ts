/**
 * Castle ruin: gatehouse, broken walls and towers on a hill, a keep one flies round in a spiral, an abbey without a roof and an aqueduct
 * from a spring to its wall, mist on the ground, wind that rises before the hill and sinks behind it. Own design after no real castle.
 */
import { createRng } from '@wp/game-core';
import { lineOf, type Gate } from '../course';
import { once } from '../lazy';
import { clamp, type Vec3 } from '../math';
import type { Mover, PlaceDef, Strip, Thing } from '../place';
import { along, ball, bar, box, tree, woods } from './build';
import { houses } from './village';

type Paint = Omit<Thing, 'solid'>;
type Span = readonly [number, number];
const STONE: Paint = { look: 'brick', colour: 0xb9ad98 };
const OLD: Paint = { look: 'brick', colour: 0xa39a89 };
const DARK: Paint = { look: 'brick', colour: 0x8d8578 };
const RUBBLE: Paint = { look: 'concrete', colour: 0xaaa08e, draw: 'rock' };
const WOOD: Paint = { look: 'wood', colour: 0x8a6a48 };
const PLANKS: Paint = { look: 'boards', colour: 0xa98a5f };
const ROPE: Paint = { look: 'plain', colour: 0x5b4c3a };

const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
const rough = (x: number, y: number): number => Math.sin(x * 0.11 + 1.2 * Math.sin(y * 0.07)) * 0.5 + Math.sin(y * 0.13 + 1.4 * Math.sin(x * 0.09 + 2)) * 0.5;

/** Height of the castle's court, and of the level ground in the valley where the abbey and the aqueduct stand. */
export const COURT = 21;
export const VALLEY = 3;
export const WATER = 0;
/** The pond, and the ditch before the gatehouse. */
export const POND = { x: 112, y: -84, a: 40, b: 27 } as const;
export const DITCH = { x: -80, wide: 9 } as const;
/** Level pieces: middle, half sizes, height. */
const LEVEL: readonly (readonly [number, number, number, number, number])[] = [[22, 104, 34, 17, VALLEY], [-104, 92, 11, 42, VALLEY], [-178, 0, 26, 14, 4]];
/** The hill with the spring that feeds the aqueduct: middle, top, how far it reaches. */
export const SPRING = { x: -161, y: 116, top: VALLEY + 20.6, r: 32 } as const;
export function ground(x: number, y: number): number {
  const e = Math.hypot(x / 104, y / 76) + 0.03 * rough(x * 1.6, y * 1.6);
  let z = 3.6 + 1.8 * rough(x * 0.45, y * 0.45);
  z += (COURT - z) * smooth((1 - e) * 2.75);
  // The ditch is cut into the hill; the way to the gate crosses it on a bridge.
  z -= Math.max(0, z - 9) * Math.exp(-(((x - DITCH.x) / DITCH.wide) ** 4)) * smooth((58 - Math.abs(y)) / 14);
  for (const [u, v, a, b, high] of LEVEL) z += (high - z) * smooth(2.2 - Math.max(Math.abs(x - u) / a, Math.abs(y - v) / b) * 1.2);
  z += Math.max(0, SPRING.top - z) * smooth((1 - Math.hypot(x - SPRING.x, y - SPRING.y) / SPRING.r) * 1.4);
  const p = Math.hypot((x - POND.x) / POND.a, (y - POND.y) / POND.b) + 0.07 * rough(x * 2, y * 2);
  return z + (-2.6 - z) * smooth((1.25 - p) * 2.4);
}

/** A wall along x or y in upright slices, with a broken top and round arches cut out. */
interface Opening {
  readonly at: number;
  readonly half: number;
  /** Height at which its round top begins. */
  readonly spring: number;
}
function wall(paint: Paint, flat: boolean, at: number, [from, to]: Span, thick: number, low: number, top: (s: number) => number, openings: readonly Opening[] = [], slice = 1.1): Thing[] {
  const out: Thing[] = [];
  const put = (a: number, b: number, z0: number, z1: number) => {
    if (z1 - z0 < 0.15) return;
    out.push(flat ? box(paint, [a, b], [at - thick, at + thick], [z0, z1]) : box(paint, [at - thick, at + thick], [a, b], [z0, z1]));
  };
  // Whole pieces between the openings, thin slices where a round top is.
  const cuts = [from, ...openings.flatMap((o) => [o.at - o.half, o.at + o.half]), to];
  for (let k = 0; k + 1 < cuts.length; k++) {
    const [a, b] = [cuts[k]!, cuts[k + 1]!];
    if (b - a < 0.05) continue;
    const o = k % 2 ? openings[(k - 1) / 2]! : null;
    for (const [s, e] of along(a, b, Math.max(1, Math.round((b - a) / (o ? slice : 3.2))))) {
      const m = (s + e) / 2;
      put(s, e, o ? o.spring + Math.sqrt(Math.max(0, o.half ** 2 - (m - o.at) ** 2)) : low, top(m));
    }
  }
  return out;
}
/** Teeth along a wall's top. */
const teeth = (paint: Paint, flat: boolean, at: number, [from, to]: Span, thick: number, z: number): Thing[] =>
  along(from, to, Math.max(1, Math.round((to - from) / 2.6))).map(([a]) => (flat ? box(paint, [a, a + 1.4], [at - thick, at + thick], [z, z + 1.1]) : box(paint, [at - thick, at + thick], [a, a + 1.4], [z, z + 1.1])));
/** A tower of eight sides, solid, or hollow with a broken rim. */
function tower(paint: Paint, x: number, y: number, r: number, low: number, top: number, broken?: (side: number) => number): Thing[] {
  const [deep, half] = [r * Math.cos(Math.PI / 8), r * Math.sin(Math.PI / 8)];
  if (!broken) return [0, 1, 2, 3].map((k) => box(paint, [x - deep, x + deep], [y - half, y + half], [low, top], (k * Math.PI) / 4));
  return Array.from({ length: 8 }, (_, k): Thing => {
    const a = (k * Math.PI) / 4;
    const [u, v] = [x + Math.cos(a) * (deep - 0.55), y + Math.sin(a) * (deep - 0.55)];
    return box(paint, [u - 0.55, u + 0.55], [v - half - 0.1, v + half + 0.1], [low, top + broken(k)], a);
  });
}

/* ---------- The castle ---------- */
export const GATE = { x: -60, half: 5.6, spring: COURT + 4.6 } as const;
export const KEEP = { x: 4, y: 0, half: 11, top: COURT + 38 } as const;
/** The postern in the east wall, with a grating that goes up and down. */
export const POSTERN = { x: 57, y: -12, half: 4.4, spring: COURT + 4 } as const;
/** Corners of the wall round the court; the gatehouse stands between the last and the first. */
const RING: readonly (readonly [number, number])[] = [[-57, -9], [-46, -30], [-16, -40], [22, -40], [48, -29], [57, -17], [57, 13], [44, 31], [14, 40], [-20, 39], [-46, 28], [-57, 9]];
function stronghold(): Thing[] {
  const out: Thing[] = [];
  const base = COURT - 6;
  // The gatehouse: a passage between two towers, a room above it, a broken roof.
  out.push(
    { ...STONE, solid: { kind: 'arches', at: [GATE.x, 0, COURT + 3.5], half: [4, 9, 9.5], openings: [{ y: 0, r: GATE.half, z: GATE.spring }] } },
    ...tower(STONE, GATE.x - 2, -11.5, 4.4, base, COURT + 15.5), ...tower(STONE, GATE.x - 2, 11.5, 4.4, base, COURT + 12.5),
    ...teeth(STONE, false, GATE.x - 3.6, [-8, 8], 0.35, COURT + 13)
  );
  for (const [y, z] of [[-11.5, COURT + 15.5], [11.5, COURT + 12.5]] as const) for (let k = 0; k < 8; k++) if (y < 0 || k % 3) out.push(box(STONE, [GATE.x - 2 + 3.6 * Math.cos(k * 0.785) - 0.45, GATE.x - 2 + 3.6 * Math.cos(k * 0.785) + 0.45], [y + 3.6 * Math.sin(k * 0.785) - 0.6, y + 3.6 * Math.sin(k * 0.785) + 0.6], [z, z + 1], k * 0.785));
  // The wall: whole in the south, broken in the north; towers at its corners.
  for (let k = 0; k + 1 < RING.length; k++) {
    const [[ax, ay], [bx, by]] = [RING[k]!, RING[k + 1]!];
    const [far, yaw] = [Math.hypot(bx - ax, by - ay), Math.atan2(by - ay, bx - ax)];
    if (k === 5) {
      // Straight along y, with the postern under a tower of its own that holds the grating.
      out.push(...teeth(STONE, false, 57, [POSTERN.y - 5, POSTERN.y + 5], 0.9, COURT + 18), box(OLD, [57.9, 59.6], [POSTERN.y - 5.6, POSTERN.y - 4.5], [base, COURT + 18]), box(OLD, [57.9, 59.6], [POSTERN.y + 4.5, POSTERN.y + 5.6], [base, COURT + 18]));
      out.push(...wall(OLD, false, 57, [ay, by], 0.9, base, (s) => COURT + (Math.abs(s - POSTERN.y) < 5.2 ? 18 : s < 0 ? 11 : 9 - 4 * smooth((s - 2) / 9)), [{ at: POSTERN.y, half: POSTERN.half, spring: POSTERN.spring }]));
      continue;
    }
    const n = Math.max(2, Math.round(far / 4));
    for (const [i, [s, e]] of along(0, 1, n).entries()) {
      const t = (s + e) / 2;
      const ruin = k > 6 && k < 10 ? 5.5 * Math.abs(Math.sin(i * 1.7 + k * 2.3)) + (k === 8 && Math.abs(t - 0.5) < 0.3 ? 5 : 0) : k === 1 ? 2.5 * Math.abs(Math.sin(i * 2.1)) : 0;
      const [x, y, high] = [ax + (bx - ax) * t, ay + (by - ay) * t, COURT + 9 - ruin];
      out.push(box(OLD, [x - (far / n) * 0.5, x + (far / n) * 0.5], [y - 0.95, y + 0.95], [Math.min(base, ground(x, y) - 1), high], yaw));
      if (!ruin) for (const d of [-0.25, 0.25]) out.push(box(OLD, [x + Math.cos(yaw) * d * (far / n) - 0.65, x + Math.cos(yaw) * d * (far / n) + 0.65], [y + Math.sin(yaw) * d * (far / n) - 0.95, y + Math.sin(yaw) * d * (far / n) - 0.35], [high, high + 1.1], yaw));
    }
  }
  const low = (x: number, y: number): number => Math.min(base, ground(x, y) - 2);
  for (const [k, r, high] of [[1, 4.6, 14], [2, 4, 11], [3, 4.6, 15], [4, 4.2, 12]] as const) {
    const [x, y] = RING[k]!;
    out.push(...tower(STONE, x, y, r, low(x, y), COURT + high), ...tower(STONE, x, y, r + 0.45, COURT + high, COURT + high + 0.7));
  }
  for (const [k, r, high] of [[7, 4.8, 12], [8, 4.2, 6], [9, 5, 13], [10, 4.4, 9]] as const) {
    const [x, y] = RING[k]!;
    out.push(...tower(OLD, x, y, r, low(x, y), COURT + high, (side) => -4.5 * Math.abs(Math.sin(side * 1.3 + k))));
  }
  // The keep: four thick walls, open above, a breach in the east, windows one can fly through along x.
  const { x, y, half, top } = KEEP;
  const window: Opening = { at: y, half: 4, spring: COURT + 14 };
  out.push(...wall(STONE, false, x - half + 1, [y - half, y + half], 1, base, (s) => top - 3 * Math.abs(Math.sin(s * 0.7)), [window], 0.9));
  out.push(...wall(STONE, false, x + half - 1, [y - half, y + half], 1, base, (s) => (Math.abs(s) < 5 ? COURT + 24 : top - 6 - 2 * Math.abs(Math.sin(s))), [window], 0.9));
  for (const s of [-1, 1]) out.push(...wall(STONE, true, y + s * (half - 1), [x - half + 2, x + half - 2], 1, base, (u) => top - (s > 0 ? 7 * smooth((u - x + 2) / 8) : 1) - Math.abs(Math.sin(u * 0.9))));
  for (const u of [-1, 1]) for (const v of [-1, 1]) out.push(box(DARK, [x + u * half - 1.6, x + u * half + 1.6], [y + v * half - 1.6, y + v * half + 1.6], [base, u > 0 && v > 0 ? COURT + 25 : top + (u < 0 ? 2 : -2)]));
  // Floors are gone: only beams are left; slits and a chimney are painted on.
  for (const z of [COURT + 9, COURT + 26]) for (const v of [-6, 6]) out.push(bar(WOOD, [x - half + 1, y + v, z], [x + half - 1, y + v, z], 0.25));
  for (const z of [COURT + 8, COURT + 18, COURT + 26.5]) for (const u of [-4.5, 4.5]) for (const v of [-1, 1]) out.push(box({ look: 'plain', colour: 0x2e2a28, soft: true }, [x + u - 0.35, x + u + 0.35], [y + v * (half - 1) - 1.05, y + v * (half - 1) + 1.05], [z, z + 2.4]));
  // In the court: a well, foundations of the stables, a hall without a roof along the east wall, rubble.
  out.push(...tower(DARK, -30, 16, 1.6, COURT - 1, COURT + 1.1), bar(WOOD, [-31.4, 16, COURT + 1], [-31.4, 16, COURT + 3.2], 0.12), bar(WOOD, [-28.6, 16, COURT + 1], [-28.6, 16, COURT + 3.2], 0.12), { look: 'tiles', colour: 0x8f4632, solid: { kind: 'gable', at: [-30, 16, COURT + 3.1], half: [2, 1.5, 1] } });
  out.push(...wall(DARK, true, -31, [-34, -6], 0.5, COURT - 1, (s) => COURT + 1.2 + 1.2 * Math.abs(Math.sin(s))), ...wall(DARK, true, -23, [-34, -12], 0.5, COURT - 1, (s) => COURT + 0.8 + Math.abs(Math.sin(s * 1.4))), ...wall(DARK, true, 32, [18, 38], 0.5, COURT - 1, (s) => COURT + 2 + 2 * Math.abs(Math.sin(s * 0.8))));
  out.push(...wall(DARK, false, 45, [2, 22], 0.6, COURT - 1, (s) => COURT + 5.5 - 2 * Math.abs(Math.sin(s * 0.6)), [{ at: 7, half: 1.3, spring: COURT + 2 }, { at: 12, half: 1.3, spring: COURT + 2 }, { at: 17, half: 1.3, spring: COURT + 2 }], 0.7));
  const rng = createRng(9011);
  for (let k = 0; k < 26; k++) {
    const [u, v] = [18 + rng.next() * 24, 24 + rng.next() * 16];
    out.push(ball(RUBBLE, [k % 2 ? u : -u - 4, v + (k % 3 ? 0 : 12), Math.max(ground(k % 2 ? u : -u - 4, v + (k % 3 ? 0 : 12)), 0)], 0.5 + rng.next() * 0.9));
  }
  return out;
}

/** The bridge over the ditch: one round arch, seen from the side. */
export const BRIDGE = { from: -122, to: -66, half: 3.4 } as const;
function bridge(): Thing[] {
  const deck = (x: number): number => COURT - 0.4 + (ground(BRIDGE.from - 3, 0) + 0.4 - COURT) * smooth((BRIDGE.from + 30 - x) / 30);
  const out: Thing[] = [];
  for (const [a, b] of along(BRIDGE.from, BRIDGE.to, 56)) {
    const m = (a + b) / 2;
    const off = m - DITCH.x;
    const under = Math.abs(off) < 9.5 ? COURT - 12.5 + Math.sqrt(9.5 ** 2 - off ** 2) : Math.min(ground(m, 0), COURT - 8) - 1;
    out.push({ ...OLD, deck: true, solid: { kind: 'box', at: [m, 0, (under + deck(m)) / 2], half: [(b - a) / 2, BRIDGE.half, (deck(m) - under) / 2] } });
    for (const s of [-1, 1]) out.push(box(STONE, [a, b], [s * BRIDGE.half - 0.25, s * BRIDGE.half + 0.25], [deck(m), deck(m) + 0.9]));
  }
  return out;
}

/* ---------- In the valley ---------- */
/** The abbey church without its roof: one flies through it lengthways. */
export const ABBEY = { x: [0, 46], y: 104, half: 9, open: 6.4, spring: VALLEY + 5 } as const;
function abbey(): Thing[] {
  const out: Thing[] = [];
  const { x, y, half, open, spring } = ABBEY;
  for (const [u, thick] of [[x[0], 0.9], [x[1], 0.9], [15, 0.5], [31, 0.5]] as const) {
    const whole = thick > 0.8;
    out.push({ ...STONE, solid: { kind: 'arches', at: [u, y, VALLEY + 5.4], half: [thick, half + 0.5, whole ? 6.8 : 7], openings: [{ y, r: whole ? open : open + 0.9, z: spring }] } });
    if (whole) out.push({ ...STONE, solid: { kind: 'gable', at: [u, y, VALLEY + 12.2], half: [thick, half + 0.5, 6.5] } });
  }
  // Side walls with a row of windows; the north one has fallen in half-way.
  const row = [4, 11, 19, 27, 35, 42].map((at): Opening => ({ at, half: 1.7, spring: VALLEY + 6 }));
  for (const s of [-1, 1]) {
    out.push(...wall(OLD, true, y + s * half, x, 0.6, VALLEY - 1.5, (u) => VALLEY + 11 - (s > 0 ? 7 * smooth(1 - Math.abs(u - 24) / 13) : 0.8 * Math.abs(Math.sin(u))), s > 0 ? row.filter((o) => Math.abs(o.at - 23) > 9) : row, 0.6));
    for (const u of [0, 7.5, 15, 23, 31, 38.5, 46]) if (s < 0 || Math.abs(u - 23) > 9) out.push(box(STONE, [u - 0.6, u + 0.6], s > 0 ? [y + half + 0.4, y + half + 2] : [y - half - 2, y - half - 0.4], [VALLEY - 1, VALLEY + 7.5]));
  }
  // The bell tower beside its west end.
  out.push(...tower(STONE, -6, y + 15, 4.2, VALLEY - 1, VALLEY + 21), ...tower(OLD, -6, y + 15, 4.6, VALLEY + 21, VALLEY + 21.7), ...tower(STONE, -6, y + 15, 3.4, VALLEY + 21.7, VALLEY + 26, (k) => -2.6 * (k % 2)));
  return out;
}
/** The aqueduct: from the spring on its hill through the valley and over the ditch to a tower of the castle's wall. */
interface Leg {
  readonly from: readonly [number, number];
  readonly to: readonly [number, number];
  /** Its arches: way from the leg's start, radius, height at which the round top begins. */
  readonly arcs: readonly (readonly [number, number, number])[];
}
const [BEND, TURN] = [[-104, 131], [-104, 25]] as const;
export const AQUEDUCT = { x: -104, ys: [120, 102, 84, 66, 48], r: 7, spring: VALLEY + 10, water: VALLEY + 20.7 } as const;
export const LEGS: readonly Leg[] = [
  { from: [SPRING.x + 6, SPRING.y + 1.6], to: BEND, arcs: [[17.6, 4, VALLEY + 13], [30.6, 6, VALLEY + 11], [45, 6.4, VALLEY + 10.6]] },
  { from: BEND, to: TURN, arcs: [...AQUEDUCT.ys.map((y) => [BEND[1] - y, AQUEDUCT.r, AQUEDUCT.spring] as const), [97.2, 4.8, VALLEY + 12.4]] },
  { from: TURN, to: [-48, 25], arcs: [[10.5, 6.4, VALLEY + 10.6], [26, 7, AQUEDUCT.spring]] }
];
/** A point beside a leg, `s` along it and `side` to its left, and how far it is turned (its walls lie across their own x). */
export const besideLeg = ({ from: [ax, ay], to: [bx, by] }: Leg, s: number, side = 0): { readonly x: number; readonly y: number; readonly long: number; readonly yaw: number } => {
  const long = Math.hypot(bx - ax, by - ay);
  const [u, v] = [(bx - ax) / long, (by - ay) / long];
  return { x: ax + u * s - v * side, y: ay + v * s + u * side, long, yaw: Math.atan2(-u, v) };
};
function aqueduct(): Thing[] {
  const out: Thing[] = [];
  const [low, high] = [-1, AQUEDUCT.water - 0.4];
  for (const leg of LEGS) {
    const { long } = besideLeg(leg, 0);
    // A block along the leg: from … to, how far it reaches to the left and right of `side`, its heights.
    const block = (paint: Paint, a: number, b: number, side: number, wide: number, z: Span): void => {
      const { x, y, yaw } = besideLeg(leg, (a + b) / 2, side);
      out.push(box(paint, [x - wide, x + wide], [y - (b - a) / 2, y + (b - a) / 2], z, yaw));
    };
    const { x, y, yaw } = besideLeg(leg, long / 2);
    out.push({ ...OLD, solid: { kind: 'arches', at: [x, y, (low + high) / 2], half: [1.7, long / 2, (high - low) / 2], openings: leg.arcs.map(([s, r, z]) => ({ y: y + s - long / 2, r, z })), ...(yaw ? { yaw } : {}) } });
    // A ledge all along, the channel with its water between two low walls.
    block(STONE, 0, long, 0, 2.05, [high - 0.7, high]);
    block({ look: 'gloss', colour: 0x6fb2cf }, 0, long, 0, 1.1, [high, AQUEDUCT.water]);
    for (const s of [-1, 1]) block(OLD, 0, long, s * 1.45, 0.35, [high, high + 1.1]);
    // Piers with a broad foot and a ledge where the arches begin.
    const ends = leg.arcs.map(([s, r]) => [s - r, s + r] as const);
    for (const [k, [, a]] of ends.slice(0, -1).entries()) {
      const b = ends[k + 1]![0];
      const m = besideLeg(leg, (a + b) / 2);
      const floor = ground(m.x, m.y);
      block(STONE, a, b, 0, 2.25, [floor - 1.2, floor + 2.6]);
      block(STONE, a, b, 0, 1.95, [Math.min(leg.arcs[k]![2], leg.arcs[k + 1]![2]) - 0.6, Math.min(leg.arcs[k]![2], leg.arcs[k + 1]![2])]);
    }
  }
  // Towers where it bends; a house of stone over the spring, rocks around it.
  for (const [x, y] of [BEND, TURN]) out.push(...tower(STONE, x, y, 3.3, low, high + 1.5), ...tower(OLD, x, y, 3.7, high + 1.5, high + 2.2), { look: 'tiles', colour: 0x8f4632, draw: 'fir', solid: { kind: 'ball', at: [x, y, high + 4.4], r: 2.6 } });
  const { yaw } = besideLeg(LEGS[0]!, 0);
  out.push(box(STONE, [SPRING.x - 3.4, SPRING.x + 3.4], [SPRING.y - 4.4, SPRING.y + 4.4], [SPRING.top - 2, SPRING.top + 4], yaw), { look: 'tiles', colour: 0x8f4632, solid: { kind: 'gable', at: [SPRING.x, SPRING.y, SPRING.top + 4], half: [3.9, 4.9, 2.6], yaw } });
  for (let k = 0; k < 6; k++) {
    const a = 1.7 + k * 0.62;
    const [x, y] = [SPRING.x + Math.cos(a) * 6.5, SPRING.y + Math.sin(a) * (9 + (k % 3) * 2)];
    out.push(ball(RUBBLE, [x, y, ground(x, y)], 1 + 0.35 * (k % 4)));
  }
  return out;
}

export const MILL = { x: 128, y: 22, r: 8.4 } as const;
const MILL_FOOT = ground(MILL.x, MILL.y);
const HUB: Vec3 = [MILL.x - 4.4, MILL.y, MILL_FOOT + 11.2];
function valley(): Thing[] {
  const out: Thing[] = [];
  out.push(...tower({ look: 'plaster', colour: 0xefe8d8 }, MILL.x, MILL.y, 3.7, MILL_FOOT - 1, MILL_FOOT + 6), ...tower({ look: 'plaster', colour: 0xefe8d8 }, MILL.x, MILL.y, 3.1, MILL_FOOT + 6, MILL_FOOT + 10), { look: 'boards', colour: 0x7a4a32, draw: 'fir', solid: { kind: 'ball', at: [MILL.x, MILL.y, MILL_FOOT + 12.6], r: 2.9 } }, bar(WOOD, HUB, [MILL.x, MILL.y, HUB[2]], 0.35));
  out.push(...houses(ground, [
    { x: -140, y: -92, yaw: 0.2, long: 4.6, wide: 3.2, high: 3.4, wall: 0xf0e4cc, roof: 0x8f4632 }, { x: -122, y: -104, yaw: 1.3, long: 5, wide: 3.4, high: 3.8, wall: 0xe6d3a8, roof: 0xa8472f }, { x: -104, y: -90, yaw: -0.2, long: 4.4, wide: 3, high: 3.2, wall: 0xc9d3d0, roof: 0x59636b }, { x: -88, y: -108, yaw: 0.4, long: 5.4, wide: 3.6, high: 3.6, wall: 0xf0e4cc, roof: 0x8f4632 },
    { x: -112, y: -120, yaw: 0.1, long: 6.4, wide: 3.8, high: 5, wall: 0xefe8d8, roof: 0x59636b, tower: true }, { x: -70, y: -94, yaw: 1.6, long: 4.4, wide: 3, high: 3.2, wall: 0xb4714f, roof: 0x8f4632 }, { x: -148, y: -116, yaw: 1.5, long: 4.8, wide: 3.2, high: 3.4, wall: 0xc9a27e, roof: 0xa8472f }, { x: 70, y: -112, yaw: 0.3, long: 5.4, wide: 3.4, high: 3, wall: 0x8a6a48, roof: 0x7a4a32, wood: true }, { x: 148, y: 44, yaw: 1.2, long: 5, wide: 3.4, high: 3.4, wall: 0xf0e4cc, roof: 0x8f4632 }
  ]));
  // Sheep on the meadows, a fence, a jetty at the pond.
  const rng = createRng(9012);
  for (let k = 0; k < 16; k++) {
    const [x, y] = [-20 + rng.next() * 60, -118 + rng.next() * 24];
    const z = ground(x, y);
    out.push(ball({ look: 'plaster', colour: 0xf1ede2, draw: 'rock' }, [x, y, z + 0.6], 0.5), ball({ look: 'plaster', colour: 0x3a3532 }, [x + 0.5, y, z + 0.75], 0.2));
  }
  for (let k = 0; k < 14; k++) out.push(bar(WOOD, [-26 + k * 5.4, -90, ground(-26 + k * 5.4, -90) - 0.2], [-26 + k * 5.4, -90, ground(-26 + k * 5.4, -90) + 1.2], 0.08), ...(k < 13 ? [bar(WOOD, [-26 + k * 5.4, -90, ground(-26 + k * 5.4, -90) + 1], [-20.6 + k * 5.4, -90, ground(-20.6 + k * 5.4, -90) + 1], 0.05)] : []));
  out.push(box(PLANKS, [76, 86], [-85, -83], [WATER + 0.1, WATER + 0.4]));
  // Rock looks out of the southern slope.
  for (let k = 0; k < 20; k++) {
    const x = -52 + k * 5.6;
    const y = -52 - 7 * Math.abs(Math.sin(k * 1.9));
    out.push(ball(RUBBLE, [x, y, ground(x, y)], 1.4 + 1.2 * Math.abs(Math.sin(k * 2.7))));
  }
  return out;
}

/* ---------- What moves ---------- */
/** The sails of the windmill turn in the wind; they stand across x. */
const sails: Mover = {
  id: 'sails',
  things: [0, 1, 2, 3].flatMap((k): Thing[] => {
    const a = (k * Math.PI) / 2;
    const at = (r: number, side: number): Vec3 => [0, Math.cos(a) * r - Math.sin(a) * side, Math.sin(a) * r + Math.cos(a) * side];
    const [m, u, v] = [at(5.1, 0.75), at(3, 0), at(0, 0.8)];
    return [bar(WOOD, [0, 0, 0], at(MILL.r, 0), 0.13), { look: 'fabric', colour: 0xf1ead8, solid: { kind: 'pane', at: m, u, v, thick: 0.05 } }];
  }),
  pose: (t) => ({ p: HUB, h: 0, roll: t * 0.7 })
};
/** The grating of the postern: open for a while, then slowly down and up again. 0 = down, 1 = up. */
export const ROUND = 30;
export function gratingAt(seconds: number): number {
  const t = seconds % ROUND;
  return t < 12 ? 1 : t < 16 ? 1 - smooth((t - 12) / 4) : t < 24 ? 0 : smooth((t - 24) / 6);
}
const grating: Mover = {
  id: 'grating',
  things: [
    ...[-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6].map((v) => bar({ look: 'metal', colour: 0x4a4540 }, [0, v, 0.1], [0, v, 8.2], 0.11)), ...[1, 2.8, 4.6, 6.4, 8].map((z) => bar({ look: 'metal', colour: 0x4a4540 }, [0, -4.1, z], [0, 4.1, z], 0.1))
  ],
  pose: (t) => ({ p: [POSTERN.x + 1.2, POSTERN.y, COURT + 8.4 * gratingAt(t)], h: 0 })
};
/** The masons' crane in the court: a mast, an arm that turns, a stone on its rope. */
const CRANE: Vec3 = [34, 14, COURT];
const crane: Mover = {
  id: 'crane',
  things: [bar(WOOD, [0, 0, 9.4], [6.6, 0, 11], 0.16), bar(WOOD, [0, 0, 9.4], [-2.6, 0, 8.8], 0.16), bar(ROPE, [6.4, 0, 10.8], [6.4, 0, 5.2], 0.04), box(STONE, [5.9, 6.9], [-0.4, 0.4], [4.4, 5.2])],
  pose: (t) => ({ p: CRANE, h: 2.2 + 0.8 * Math.sin(t * 0.13) })
};
/** Flags on the towers: only drawn. */
const flag = (id: string, p: Vec3, colour: number, phase: number): Mover => ({
  id,
  things: [0, 1, 2].map((k): Thing => ({ look: 'plain', colour: k % 2 ? 0xf3ead4 : colour, soft: true, solid: { kind: 'pane', at: [0.5 + k * 0.9, 0.12 * Math.sin(k * 2), 0], u: [0.45, 0, 0], v: [0, 0, 0.6], thick: 0.02 } })),
  pose: (t) => ({ p, h: 0.3 + 0.25 * Math.sin(t * 1.7 + phase), roll: 0.12 * Math.sin(t * 2.3 + phase) })
});
/** Ravens round the keep: only drawn. */
const ravens = (id: string, r: number, z: number, pace: number, n: number): Mover => ({
  id,
  things: Array.from({ length: n }, (_, k): Thing[] => {
    const a = (k / n) * 6.28 + k * 0.3;
    const at: Vec3 = [Math.cos(a) * (r + (k % 3) * 2), Math.sin(a) * (r + (k % 3) * 2), ((k * 5) % 4) * 1.3];
    return [-1, 1].map((s): Thing => ({ look: 'plain', colour: 0x23232a, soft: true, solid: { kind: 'pane', at: [at[0] + Math.cos(a) * s * 0.36, at[1] + Math.sin(a) * s * 0.36, at[2] + 0.1], u: [Math.cos(a) * 0.38, Math.sin(a) * 0.38, s * 0.12], v: [-Math.sin(a) * 0.15, Math.cos(a) * 0.15, 0], thick: 0.01 } }));
  }).flat(),
  pose: (t) => ({ p: [KEEP.x, KEEP.y, z + 2 * Math.sin(t * 0.21)], h: t * pace })
});
const masts = (): Thing[] => [
  bar(WOOD, [CRANE[0], CRANE[1], COURT - 0.5], [CRANE[0], CRANE[1], COURT + 9.6], 0.28), bar(WOOD, [GATE.x - 2, -11.5, COURT + 15.5], [GATE.x - 2, -11.5, COURT + 21], 0.09), bar(WOOD, [KEEP.x - KEEP.half, -KEEP.half, KEEP.top + 2], [KEEP.x - KEEP.half, -KEEP.half, KEEP.top + 8], 0.1), bar(WOOD, [22, -40, COURT + 15.7], [22, -40, COURT + 21], 0.09)
];

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const course: readonly Gate[] = [
  { p: [-126, 0, 18], h: E, r: 4.2 },
  { p: [GATE.x, 0, COURT + 5.2], h: E, r: 4.2 },
  { p: [KEEP.x, -26, COURT + 7], h: E, r: 4.2 },
  { p: [KEEP.x + 25, 0, COURT + 11], h: N, r: 4.2 },
  { p: [KEEP.x, 25, COURT + 15], h: W, r: 4.2 },
  { p: [KEEP.x - 25, 0, COURT + 19], h: S, r: 4.2 },
  { p: [KEEP.x, -26, COURT + 23], h: E, r: 4.2 },
  { p: [KEEP.x + 27, 0, COURT + 26], h: N, r: 4.2 },
  { p: [74, 40, 37], h: 0.3, r: 4.2 },
  { p: [114, 52, 23], h: 0.15, r: 4.2 },
  { p: [106, ABBEY.y, 11.5], h: W, r: 4.2 },
  { p: [56, ABBEY.y, 9.4], h: W, r: 4.2 },
  { p: [-14, ABBEY.y, 9.8], h: W, r: 4.2 },
  { p: [AQUEDUCT.x, 84, 12], h: W, r: 4.2 },
  { p: [-150, 48, 23], h: S, r: 4.2 },
  { p: [-106, 2, 32], h: E, r: 4.2 },
  { p: [GATE.x, 0, 41], h: E, r: 4.2 }
];
const start = { p: [-188, 0, ground(-188, 0) + 1.9], h: E } as const;

/** Beside the aqueduct and at its spring nothing grows. */
const byWater = (x: number, y: number): boolean =>
  Math.hypot(x - SPRING.x, y - SPRING.y) < 17 || LEGS.some((leg) => {
    const { x: ax, y: ay, long, yaw } = besideLeg(leg, 0);
    const [along, across] = [(y - ay) * Math.cos(yaw) - (x - ax) * Math.sin(yaw), (x - ax) * Math.cos(yaw) + (y - ay) * Math.sin(yaw)];
    return along > -9 && along < long + 9 && Math.abs(across) < 12;
  });
function trees(): Thing[] {
  const line = lineOf(start, course);
  const free = (x: number, y: number): boolean =>
    ground(x, y) > WATER + 1 && Math.hypot(x / 70, y / 52) > 1.05 && !line.some((p) => p[2] - ground(x, y) < 14 && Math.hypot(p[0] - x, p[1] - y) < 11) && !(Math.abs(x - 22) < 36 && Math.abs(y - 106) < 22) && !byWater(x, y) && Math.hypot(x - MILL.x, y - MILL.y) > 16 &&
    !(x < -58 && x > -156 && y < -80) && !(Math.abs(y) < 9 && x < -60) && !(y < -86 && x > -30 && x < 86) && Math.hypot(x - 148, y - 44) > 10 && Math.abs(x - DITCH.x) > 12;
  return [...woods(9013, 100, [-166, 166], [-130, 130], ground, free), ...tree([-38, 6, COURT], 2.6, false, 1), ...tree([20, 24, COURT], 1.9, false, 3)];
}

const strips: readonly Strip[] = [
  { look: 'gravel', colour: 0xc2b291, width: 4.5, points: [[-212, 0], [-140, 0], [-104, 0]] }, { look: 'gravel', colour: 0xc2b291, width: 4, points: [[-65, 0], [-40, 0], [-20, -16], [4, -19]] }, { look: 'gravel', colour: 0xc2b291, width: 3.4, points: [[-140, 0], [-132, -50], [-118, -96], [-90, -98], [-40, -104], [60, -104]] },
  { look: 'gravel', colour: 0xc2b291, width: 3, points: [[59, -12], [84, -4], [110, 14], [122, 30], [98, 78], [60, 98], [47, 104]] }, { look: 'paving', colour: 0xb7ae9c, width: 14, points: [[1, 104], [45, 104]] }, { look: 'gravel', colour: 0xc2b291, width: 3, points: [[-1, 104], [-60, 98], [-120, 60], [-140, 0]] }
];

/** Wind from the west: before the hill and before walls it rises, behind them it sinks and swirls. */
const WIND: Vec3 = [2.1, 0.5, 0];
const rise = ([x, y, z]: Vec3): number => {
  const over = z - ground(x, y);
  if (over < 0 || over > 45) return 0;
  const e = 9;
  const slope = ((ground(x + e, y) - ground(x - e, y)) * WIND[0] + (ground(x, y + e) - ground(x, y - e)) * WIND[1]) / (2 * e);
  // The keep throws it up in front and lets it fall behind.
  const [u, v] = [x - KEEP.x, y - KEEP.y];
  const lee = z > COURT && z < KEEP.top + 6 ? Math.exp(-(((Math.abs(u) - 17) / 7) ** 2) - (v / 10) ** 2) * (u < 0 ? 0.8 : -1) : 0;
  return clamp(slope * 4.2, -1.7, 2.6) * smooth(over / 4) * (1 - smooth((over - 14) / 30)) + lee;
};
/** Inside the walls less of it is left, in the keep and between the walls of the abbey hardly any. */
const shelter = ([x, y, z]: Vec3): number => {
  if (Math.abs(x - KEEP.x) < KEEP.half && Math.abs(y - KEEP.y) < KEEP.half && z < KEEP.top) return 0.15;
  if (x > ABBEY.x[0] && x < ABBEY.x[1] && Math.abs(y - ABBEY.y) < ABBEY.half && z < VALLEY + 11) return 0.3;
  return Math.hypot(x / 57, y / 40) < 1 && z < COURT + 9 ? 0.5 : 1;
};
/** Patches of mist on low ground: middle, height, radius. */
export const MIST: readonly (readonly [number, number, number, number])[] = (() => {
  const rng = createRng(9014);
  const out: (readonly [number, number, number, number])[] = [];
  for (let tries = 0; out.length < 44 && tries < 900; tries++) {
    const [x, y] = [-180 + rng.next() * 360, -150 + rng.next() * 300];
    const z = Math.max(WATER, ground(x, y));
    if (z < 7) out.push([x, y, z + 0.8 + rng.next() * 1.2, 16 + rng.next() * 16]);
  }
  for (const y of [-44, -22, 22, 44]) out.push([DITCH.x, y, ground(DITCH.x, y) + 1.5, 15]);
  return out;
})();

const everything = once((): Thing[] => [...stronghold(), ...bridge(), ...abbey(), ...aqueduct(), ...valley(), ...masts(), ...trees()]);
export const castle: PlaceDef = {
  id: 'castle',
  half: [212, 176],
  ceiling: 105,
  ground,
  water: WATER,
  lake: true,
  mist: MIST,
  get things() {
    return everything();
  },
  movers: [sails, grating, crane, flag('flag-1', [GATE.x - 2, -11.5, COURT + 20.2], 0xb8423a, 0), flag('flag-2', [KEEP.x - KEEP.half, -KEEP.half, KEEP.top + 7.2], 0x2c6fa6, 2), flag('flag-3', [22, -40, COURT + 20.2], 0xd9a02c, 4), ravens('ravens-1', 16, COURT + 44, 0.24, 7), ravens('ravens-2', 34, COURT + 34, -0.15, 6)],
  strips,
  stone: 0x9d9484,
  shelter,
  rise,
  round: [-64, 46, 58],
  wind: WIND,
  gust: 1,
  course,
  edition: 1,
  passages: [
    { p: [GATE.x, 0, COURT + 4.6], h: E, r: 5 }, { p: [KEEP.x - KEEP.half + 1, 0, COURT + 14], h: E, r: 3.4 }, { p: [KEEP.x + KEEP.half - 1, 0, COURT + 14], h: E, r: 3.4 }, { p: [POSTERN.x, POSTERN.y, COURT + 4], h: E, r: 3.8 },
    { p: [ABBEY.x[0], ABBEY.y, ABBEY.spring], h: E, r: 5.6 }, { p: [ABBEY.x[1], ABBEY.y, ABBEY.spring], h: E, r: 5.6 }, { p: [DITCH.x, 0, COURT - 8.5], h: N, r: 4.4 }, ...LEGS.flatMap((leg) => leg.arcs.filter(([, r]) => r > 6).map(([s, r, z]): Gate => {
      const { x, y, yaw } = besideLeg(leg, s);
      return { p: [x, y, z - 2], h: yaw, r: r - 1 };
    }))
  ],
  view: { from: [-150, -66, 34], to: [-6, 0, 28] },
  pilot: [-190, -8],
  sock: [-196, -12],
  start
};
