/**
 * The plain game (pure, no DOM): threads that never stop, on a cloth with an edge. Fixed steps at 60 Hz; everything in the state
 * is a whole number, so that the same inputs give the same round on every device and a save is exact.
 *
 * What is drawn is what counts: a trail is a row of straight pieces with round ends, a head is a disc of the same width, and
 * somebody is out as soon as the disc touches a piece. Every step is tested along its whole way, so no speed jumps over a trail.
 */
import { createRng, createRngFromState, isArrayOf, isInt, isOneOf, isRecord, isUint32, normalizeSeed } from '@wp/game-core';

export const HZ = 60;
/** Whole numbers per unit of length. A field is about 100 units wide; a full circle has 36000 parts. */
export const FINE = 1000;
export const CIRCLE = 36000;
/** Half the width of a thread, units. */
export const RADIUS = 0.85;
/** Tightest bend, units; the same at every speed, so that the same gaps can be reached. */
export const BEND = 7;
/** A trail gets a point every so many steps. */
export const STITCH = 3;
/** Area of every field, square units: another shape on another device is not more or less room. */
export const AREA = 14000;
export const ASPECTS = [1, 1.7] as const;
/** Clear width of a gap between its two round ends, and length of a trail between gaps, units. */
export const GAP = [6, 8] as const;
export const RUN = [26, 48] as const;

export const SPEEDS = ['calm', 'even', 'quick'] as const;
export type Speed = (typeof SPEEDS)[number];
/** Units per second. */
export const PACE: Readonly<Record<Speed, number>> = { calm: 14, even: 18, quick: 23 };
export const SKILLS = ['gentle', 'even', 'keen'] as const;
export type Skill = (typeof SKILLS)[number];
export const GOALS = ['short', 'long', 'fun'] as const;
export type Goal = (typeof GOALS)[number];
export const STEERINGS = ['point', 'slide'] as const;
export type Steering = (typeof STEERINGS)[number];
export const PHASES = ['setup', 'ready', 'running', 'over', 'done'] as const;
export type Phase = (typeof PHASES)[number];
export const SEATS = 4;
/** `Hit.by` for the edge of the cloth. */
export const EDGE = -1;

/** A piece of trail without gap: step of its first point, then points x, y, one every `STITCH` steps; the last may come earlier. */
export interface Stroke {
  readonly t: number;
  readonly p: number[];
}
export interface Line {
  x: number;
  y: number;
  /** Direction, 0 along x, growing towards y. */
  h: number;
  alive: boolean;
  /** Does it leave a trail now, and for how many steps more is that so? */
  drawing: boolean;
  left: number;
  strokes: Stroke[];
}
export interface Hit {
  readonly seat: number;
  readonly t: number;
  /** Whose trail, or `EDGE`. */
  readonly by: number;
  /** The place on that trail or edge that was touched. */
  readonly x: number;
  readonly y: number;
}
/** What a computer player does now, for how many more steps, and what it will do from step `at` on. */
export interface Mind {
  turn: number;
  left: number;
  next: number;
  span: number;
  at: number;
}
export interface Choice {
  readonly people: readonly string[];
  readonly computers: number;
  readonly skill: Skill;
  readonly speed: Speed;
  readonly goal: Goal;
  readonly steering: Steering;
}
export interface TrailState extends Choice {
  readonly v: 1;
  readonly seed: number;
  rng: number;
  readonly field: { readonly w: number; readonly h: number };
  phase: Phase;
  round: number;
  /** Steps of this round. */
  t: number;
  /** People first, then computers. */
  lines: Line[];
  minds: Mind[];
  hits: Hit[];
  points: number[];
  /** Points of this round. */
  gained: number[];
}

/* ---------- Geometry ---------- */
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const turnOf = (h: number): number => ((h % CIRCLE) + CIRCLE) % CIRCLE;
/** Shortest way from one direction to another, -18000 … 17999. */
export const between = (from: number, to: number): number => turnOf(to - from + CIRCLE / 2) - CIRCLE / 2;
const radians = (h: number): number => (h * 2 * Math.PI) / CIRCLE;

/** Nearest point of the piece a–b to p, and its distance. */
export function nearest(px: number, py: number, ax: number, ay: number, bx: number, by: number): { x: number; y: number; d: number } {
  const [dx, dy] = [bx - ax, by - ay];
  const len = dx * dx + dy * dy;
  const k = len === 0 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / len, 0, 1);
  const [x, y] = [ax + k * dx, ay + k * dy];
  return { x, y, d: Math.hypot(px - x, py - y) };
}
const side = (ax: number, ay: number, bx: number, by: number, px: number, py: number): number => Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax));
/** Distance of two pieces a–b and c–d; 0 when they cross. */
export function apart(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): number {
  if (side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0 && side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0) return 0;
  return Math.min(nearest(ax, ay, cx, cy, dx, dy).d, nearest(bx, by, cx, cy, dx, dy).d, nearest(cx, cy, ax, ay, bx, by).d, nearest(dx, dy, ax, ay, bx, by).d);
}

/** One straight piece of a trail; `t` is the step at which it was finished. */
export interface Piece {
  readonly seat: number;
  readonly t: number;
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
}
/** Pieces by place, so that a step looks only at what is near. Made from the state, never saved. */
export class Trails {
  private readonly cells = new Map<number, Piece[]>();
  static readonly CELL = 6 * FINE;
  private static key(cx: number, cy: number): number {
    return (cx + 64) * 4096 + cy + 64;
  }
  add(p: Piece): void {
    const c = Trails.CELL;
    for (let x = Math.floor(Math.min(p.ax, p.bx) / c); x <= Math.floor(Math.max(p.ax, p.bx) / c); x++)
      for (let y = Math.floor(Math.min(p.ay, p.by) / c); y <= Math.floor(Math.max(p.ay, p.by) / c); y++) {
        const key = Trails.key(x, y);
        const cell = this.cells.get(key);
        if (cell) cell.push(p);
        else this.cells.set(key, [p]);
      }
  }
  /** Every piece that may be nearer than `reach` to the box around a–b (some twice, some farther away). */
  near(ax: number, ay: number, bx: number, by: number, reach: number, look: (p: Piece) => void): void {
    const c = Trails.CELL;
    for (let x = Math.floor((Math.min(ax, bx) - reach) / c); x <= Math.floor((Math.max(ax, bx) + reach) / c); x++)
      for (let y = Math.floor((Math.min(ay, by) - reach) / c); y <= Math.floor((Math.max(ay, by) + reach) / c); y++) this.cells.get(Trails.key(x, y))?.forEach(look);
  }
}
/** The finished pieces of one stroke. */
export function piecesOf(seat: number, s: Stroke): Piece[] {
  const out: Piece[] = [];
  for (let i = 2; i < s.p.length; i += 2) out.push({ seat, t: s.t + (i / 2) * STITCH, ax: s.p[i - 2] as number, ay: s.p[i - 1] as number, bx: s.p[i] as number, by: s.p[i + 1] as number });
  return out;
}
export function trailsOf(s: TrailState): Trails {
  const trails = new Trails();
  s.lines.forEach((line, seat) => line.strokes.forEach((stroke) => piecesOf(seat, stroke).forEach((p) => trails.add(p))));
  return trails;
}
/** The piece that still grows: from the last point to the head. */
export function growing(s: TrailState, seat: number): Piece | null {
  const line = s.lines[seat] as Line;
  const p = line.strokes.at(-1)?.p;
  if (!line.alive || !line.drawing || !p) return null;
  return { seat, t: s.t, ax: p[p.length - 2] as number, ay: p[p.length - 1] as number, bx: line.x, by: line.y };
}

/** Steps for a length at this speed. */
export const stepsFor = (length: number, speed: Speed): number => Math.round((length * HZ) / PACE[speed]);
/** Full bend in one step. */
export const bendPerStep = (speed: Speed): number => Math.round((PACE[speed] / HZ / BEND / (2 * Math.PI)) * CIRCLE);
/** A head cannot touch what it has only just laid; younger own pieces do not count. Never less than the newest piece. */
export const ownSkip = (speed: Speed): number => stepsFor(3.5, speed) + STITCH;

/* ---------- Rounds ---------- */
export const seatsOf = (s: Choice): number => s.people.length + s.computers;
export const isPerson = (s: Choice, seat: number): boolean => seat < s.people.length;
/** Points that end the game; none "just for fun". */
export const targetOf = (s: Choice): number => (s.goal === 'fun' ? Infinity : (s.goal === 'short' ? 4 : 10) * (seatsOf(s) - 1));

/** A field of the usual area in the shape of the room there is (long side: h). */
export function fieldFor(width: number, height: number): { w: number; h: number } {
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  const aspect = clamp(short > 0 ? long / short : 1, ASPECTS[0], ASPECTS[1]);
  const w = Math.round(Math.sqrt(AREA / aspect));
  return { w, h: Math.round(AREA / w) };
}
/** Where the threads begin, as shares of the field: near the person who steers them. */
export const STARTS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  2: [[0.5, 0.82], [0.5, 0.18]],
  3: [[0.24, 0.8], [0.5, 0.16], [0.76, 0.8]],
  4: [[0.24, 0.8], [0.76, 0.2], [0.76, 0.8], [0.24, 0.2]]
};
/** Farthest from "towards the middle" that a thread sets out. */
const ASKEW = 3000;

function lay(s: TrailState): void {
  const rng = createRngFromState(s.rng);
  const seats = seatsOf(s);
  s.lines = Array.from({ length: seats }, (_, seat) => {
    const [u, v] = (STARTS[seats] as (typeof STARTS)[number])[seat] as readonly [number, number];
    const [x, y] = [Math.round(u * s.field.w * FINE), Math.round(v * s.field.h * FINE)];
    const middle = Math.round((Math.atan2(s.field.h * (0.5 - v), s.field.w * (0.5 - u)) / (2 * Math.PI)) * CIRCLE);
    return { x, y, h: turnOf(middle + rng.int(-ASKEW, ASKEW)), alive: true, drawing: true, left: stepsFor(rng.int(RUN[0], RUN[1]), s.speed), strokes: [{ t: 0, p: [x, y] }] };
  });
  s.minds = Array.from({ length: s.computers }, () => ({ turn: 0, left: 0, next: 0, span: 0, at: 0 }));
  s.hits = [];
  s.gained = s.lines.map(() => 0);
  s.t = 0;
  s.rng = rng.state();
}

export const DEFAULT_CHOICE: Choice = { people: ['1'], computers: 2, skill: 'gentle', speed: 'calm', goal: 'short', steering: 'point' };
/** A table that can be played: at least two threads, at most four. */
export function fitChoice(c: Choice): Choice {
  const people = c.people.slice(0, SEATS);
  return { people, computers: clamp(c.computers, Math.max(0, 2 - people.length), SEATS - people.length), skill: c.skill, speed: c.speed, goal: c.goal, steering: c.steering };
}
export function newState(seed: number, choice: Choice = DEFAULT_CHOICE, field: { w: number; h: number } = fieldFor(10, 14)): TrailState {
  const c = fitChoice(choice);
  const s: TrailState = { v: 1, seed: normalizeSeed(seed), ...c, people: [...c.people], field: { w: field.w, h: field.h }, rng: createRng(seed).state(), phase: 'setup', round: 1, t: 0, lines: [], minds: [], hits: [], points: Array.from({ length: seatsOf(c) }, () => 0), gained: [] };
  lay(s);
  return s;
}
export const cloneState = (s: TrailState): TrailState => JSON.parse(JSON.stringify(s)) as TrailState;

/** The table is set: the first round waits for everybody. */
export function begin(s: TrailState): void {
  if (s.phase === 'setup') s.phase = 'ready';
}
/** All are there: the threads run. */
export function run(s: TrailState): void {
  if (s.phase === 'ready') s.phase = 'running';
}
/** Enough for now; the points stand. */
export function endGame(s: TrailState): void {
  if (s.phase !== 'setup') s.phase = 'done';
}
/** The next round is laid out and waits for everybody. */
export function nextRound(s: TrailState): void {
  if (s.phase !== 'over') return;
  s.round += 1;
  s.phase = 'ready';
  lay(s);
}

/** Closes the growing piece; it now counts as a finished one. */
function finishPiece(s: TrailState, trails: Trails, seat: number): void {
  const g = growing(s, seat);
  if (!g || (g.ax === g.bx && g.ay === g.by)) return;
  (s.lines[seat] as Line).strokes.at(-1)?.p.push(g.bx, g.by);
  trails.add(g);
}

/** Length of the parts in which the place of a touch is looked for. */
const PART = 0.02 * FINE;
/** Does the way from (x, y) to the head touch something? The first touch, with the share of the way until then. */
function touch(s: TrailState, trails: Trails, seat: number, from: readonly { readonly x: number; readonly y: number }[]): { by: number; x: number; y: number; k: number } | null {
  const line = s.lines[seat] as Line;
  const { x: ax, y: ay } = from[seat] as { x: number; y: number };
  const { x: bx, y: by } = line;
  const reach = 2 * RADIUS * FINE;
  const young = s.t - ownSkip(s.speed);
  const near: Piece[] = [];
  const look = (p: Piece) => {
    if (p.seat === seat && p.t > young) return;
    if (apart(ax, ay, bx, by, p.ax, p.ay, p.bx, p.by) < reach) near.push(p);
  };
  trails.near(ax, ay, bx, by, reach, look);
  s.lines.forEach((other, i) => {
    if (i === seat || !other.alive) return;
    const f = from[i] as { x: number; y: number };
    look(growing(s, i) ?? { seat: i, t: s.t, ax: f.x, ay: f.y, bx: other.x, by: other.y });
  });
  const wide = RADIUS * FINE;
  const [w, h] = [s.field.w * FINE, s.field.h * FINE];
  const out = (x: number, y: number) => x < wide || y < wide || x > w - wide || y > h - wide;
  const at = (k: number): { by: number; x: number; y: number } | null => {
    const [x, y] = [ax + k * (bx - ax), ay + k * (by - ay)];
    let best: { by: number; x: number; y: number; d: number } | null = null;
    for (const p of near) {
      const n = nearest(x, y, p.ax, p.ay, p.bx, p.by);
      if (n.d < reach && n.d < (best?.d ?? Infinity)) best = { by: p.seat, ...n };
    }
    if (best) return { by: best.by, x: Math.round(best.x), y: Math.round(best.y) };
    if (!out(x, y)) return null;
    const [dx, dy] = [Math.min(x, w - x), Math.min(y, h - y)];
    return { by: EDGE, x: Math.round(dx < dy ? (x < w / 2 ? 0 : w) : x), y: Math.round(dx < dy ? y : y < h / 2 ? 0 : h) };
  };
  if (near.length === 0 && !out(bx, by)) return null;
  // Parts finer than a pixel, however long the step is.
  const parts = Math.ceil(Math.hypot(bx - ax, by - ay) / PART);
  for (let i = 0; i < parts; i++) {
    const hit = at(i / parts);
    if (hit) return { ...hit, k: i / parts };
  }
  const end = at(1);
  if (end) return { ...end, k: 1 };
  // Only brushed between two parts: it counts all the same.
  const p = near[0] as Piece;
  const n = nearest(bx, by, p.ax, p.ay, p.bx, p.by);
  return { by: p.seat, x: Math.round(n.x), y: Math.round(n.y), k: 1 };
}

/** One step for all. `turns`: -100 (full bend one way) … 100 by seat. Changes `s` and `trails`. */
export function step(s: TrailState, trails: Trails, turns: readonly number[]): void {
  if (s.phase !== 'running') return;
  s.t += 1;
  const from = s.lines.map(({ x, y }) => ({ x, y }));
  const bend = bendPerStep(s.speed);
  const way = (PACE[s.speed] / HZ) * FINE;
  const moving = s.lines.map((line) => line.alive);
  s.lines.forEach((line, seat) => {
    if (!line.alive) return;
    const turn = turns[seat] ?? 0;
    line.h = turnOf(line.h + Math.round((clamp(Number.isFinite(turn) ? turn : 0, -100, 100) / 100) * bend));
    line.x = Math.round(line.x + Math.cos(radians(line.h)) * way);
    line.y = Math.round(line.y + Math.sin(radians(line.h)) * way);
  });
  // All are looked at before anybody is out: two that meet are both out.
  const hits = s.lines.map((_, seat) => (moving[seat] ? touch(s, trails, seat, from) : null));
  hits.forEach((hit, seat) => {
    if (!hit) return;
    const line = s.lines[seat] as Line;
    const f = from[seat] as { x: number; y: number };
    line.x = Math.round(f.x + hit.k * (line.x - f.x));
    line.y = Math.round(f.y + hit.k * (line.y - f.y));
    finishPiece(s, trails, seat);
    line.alive = false;
    s.hits.push({ seat, t: s.t, by: hit.by, x: hit.x, y: hit.y });
  });
  const rng = createRngFromState(s.rng);
  s.lines.forEach((line, seat) => {
    if (!line.alive) return;
    line.left -= 1;
    const stroke = line.strokes.at(-1) as Stroke;
    if (line.drawing && (line.left <= 0 || (s.t - stroke.t) % STITCH === 0)) finishPiece(s, trails, seat);
    if (line.left > 0) return;
    line.drawing = !line.drawing;
    const [lo, hi] = line.drawing ? RUN : GAP;
    // The round ends of the trail reach into the gap.
    line.left = stepsFor(rng.int(lo, hi) + (line.drawing ? 0 : 2 * RADIUS), s.speed);
    if (line.drawing) line.strokes.push({ t: s.t, p: [line.x, line.y] });
  });
  s.rng = rng.state();
  const fallen = hits.filter(Boolean).length;
  if (fallen > 0) score(s, fallen);
}

/** Everybody still on the way gets a point for each one that is out. */
function score(s: TrailState, fallen: number): void {
  s.lines.forEach((line, seat) => {
    if (!line.alive) return;
    s.gained[seat] = (s.gained[seat] as number) + fallen;
    s.points[seat] = (s.points[seat] as number) + fallen;
  });
  const alive = s.lines.map((line, seat) => (line.alive ? seat : -1)).filter((seat) => seat >= 0);
  // Nobody has to watch computers play on.
  if (alive.length > 1 && alive.some((seat) => isPerson(s, seat))) return;
  s.phase = leaders(s).length === 1 && Math.max(...s.points) >= targetOf(s) ? 'done' : 'over';
}
/** Who has most points. */
export const leaders = (s: TrailState): number[] => s.points.map((p, seat) => (p === Math.max(...s.points) ? seat : -1)).filter((seat) => seat >= 0);

/* ---------- Saves ---------- */
/** More steps than any round has. */
const LONGEST = 20 * 60 * HZ;
const isPoint = (v: unknown, w: number, h: number, x: unknown, y: unknown): boolean => v !== undefined && isInt(x, -FINE, (w + 1) * FINE) && isInt(y, -FINE, (h + 1) * FINE);

function isLine(v: unknown, w: number, h: number, t: number): v is Line {
  if (!isRecord(v) || !isPoint(v, w, h, v.x, v.y) || !isInt(v.h, 0, CIRCLE - 1) || typeof v.alive !== 'boolean' || typeof v.drawing !== 'boolean' || !isInt(v.left, 1, LONGEST)) return false;
  if (!Array.isArray(v.strokes) || v.strokes.length === 0) return false;
  return v.strokes.every((k: unknown) => {
    if (!isRecord(k) || !isInt(k.t, 0, t) || !Array.isArray(k.p) || k.p.length < 2 || k.p.length % 2 !== 0 || k.p.length > (2 * LONGEST) / STITCH) return false;
    const p: unknown[] = k.p;
    return p.every((_, i) => i % 2 === 1 || isPoint(k, w, h, p[i], p[i + 1]));
  });
}
export function isValidState(v: unknown): v is TrailState {
  if (!isRecord(v) || v.v !== 1 || !isUint32(v.seed) || !isUint32(v.rng)) return false;
  if (!isArrayOf(v.people, (n): n is string => typeof n === 'string' && n.length > 0 && n.length <= 200) || v.people.length < 1 || v.people.length > SEATS || !isInt(v.computers, 0, SEATS - 1)) return false;
  const seats = v.people.length + v.computers;
  if (seats < 2 || seats > SEATS) return false;
  if (!isOneOf(v.skill, SKILLS) || !isOneOf(v.speed, SPEEDS) || !isOneOf(v.goal, GOALS) || !isOneOf(v.steering, STEERINGS) || !isOneOf(v.phase, PHASES)) return false;
  if (!isRecord(v.field) || !isInt(v.field.w, 50, 200) || !isInt(v.field.h, v.field.w, 300)) return false;
  if (!isInt(v.round, 1, 1e6) || !isInt(v.t, 0, LONGEST)) return false;
  const { w, h } = v.field as { w: number; h: number };
  const t = v.t;
  const isScore = (n: unknown): n is number => isInt(n, 0, 1e7);
  const isMind = (m: unknown): m is Mind => isRecord(m) && isInt(m.turn, -100, 100) && isInt(m.next, -100, 100) && isInt(m.left, 0, LONGEST) && isInt(m.span, 0, LONGEST) && isInt(m.at, 0, LONGEST * 2);
  const isHit = (k: unknown): k is Hit => isRecord(k) && isInt(k.seat, 0, seats - 1) && isInt(k.t, 0, t) && isInt(k.by, EDGE, seats - 1) && isPoint(k, w, h, k.x, k.y);
  return isArrayOf(v.lines, (l): l is Line => isLine(l, w, h, t), seats) && isArrayOf(v.minds, isMind, v.computers) && isArrayOf(v.hits, isHit) && v.hits.length <= seats && isArrayOf(v.points, isScore, seats) && isArrayOf(v.gained, isScore, seats);
}
