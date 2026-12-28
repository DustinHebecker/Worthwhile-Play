/**
 * How a figure moves (pure, 60 Hz): riding on edges, flying through the air without a glider, and under the glider. All three
 * share one body; what decides is the ground and whether the glider is open. Solid things and falls are `contact` here, too;
 * what follows from them (tumbling, setting back) is in rules.ts.
 */
import type { Gear } from './gear';
import { add, along, clamp, dot, G, length, mix, scale, unit, wrap, type Vec3 } from './math';
import { distance, onSlope, type Mountain } from './mountain';

export const HZ = 60;
export const DT = 1 / HZ;

export interface Body {
  readonly p: Vec3;
  readonly v: Vec3;
  /** Heading seen from above, 0 = along the way, left positive. */
  readonly h: number;
  /** Edge on snow, bank under the glider: −1 right … 1 left. */
  readonly lean: number;
  readonly ground: boolean;
  /** The glider is open. */
  readonly wing: boolean;
  /** Ticks since the last change between snow, air and glider. */
  readonly since: number;
}
export interface Input {
  /** −1 right … 1 left. */
  readonly steer: number;
  /** 1 crouch or push the bar: fast; −1 brake. */
  readonly pace: number;
}
/** What a tick brought about, for rules and sound. */
export type Hit = 'solid' | 'fall';
export interface Moved {
  readonly body: Body;
  readonly hit: Hit | null;
  /** Speed into the snow when touching down, m/s. */
  readonly touch: number;
}

/** The figure is a ball for things it can hit; `p` is where it stands. */
export const RADIUS = 0.5;
export const MIDDLE = 0.62;
/** Speed into the snow that ends in a tumble, riding and under the glider. */
export const HARD = 12;
export const HARD_WING = 7.5;
/** Speed into a solid thing that ends in a tumble; slower ones glance off. */
export const BUMP = 4;
const FRICTION = 0.045;
const GLIDE = { trim: 14.5, fast: 20, slow: 9, bank: 0.78 } as const;

/** Rate of sinking for an airspeed, m/s: least when slow, much when fast. */
export function sinkAt(speed: number): number {
  const over = (speed - 10) / 10;
  return 2.05 + (over > 0 ? 3.1 : 1.5) * over * over;
}
/** The airspeed the glider goes to for a position of the bar. */
export const speedFor = (pace: number): number => (pace > 0 ? mix(GLIDE.trim, GLIDE.fast, pace) : mix(GLIDE.trim, GLIDE.slow, -pace));

/** Cornering in g on the snow here. */
export function gripOn(m: Mountain, gear: Gear, x: number, y: number): number {
  const s = m.snow(x, y);
  return gear.grip.piste * s.piste + gear.grip.ice * s.ice + gear.grip.powder * (1 - s.piste - s.ice);
}

/**
 * The snow's normal as the figure feels it: measured from where it comes, never over an edge ahead. Otherwise the last hand's
 * breadth of a jump would tip it over.
 */
export function under(m: Mountain, p: Vec3, v: Vec3): Vec3 {
  const flat = Math.hypot(v[0], v[1]);
  const [c, s] = flat > 0.5 ? [v[0] / flat, v[1] / flat] : [1, 0];
  const e = 0.4;
  const [x, y] = p;
  const rise = (m.height(x, y) - m.height(x - c * e, y - s * e)) / e;
  const tilt = (m.height(x - s * e, y + c * e) - m.height(x + s * e, y - c * e)) / (2 * e);
  return unit([-(rise * c - tilt * s), -(rise * s + tilt * c), 1]);
}

function ride(m: Mountain, gear: Gear, b: Body, i: Input): Body {
  const [x, y] = b.p;
  const n = under(m, b.p, b.v);
  const snow = m.snow(x, y);
  const grip = gripOn(m, gear, x, y);
  const lean = b.lean + (i.steer - b.lean) * Math.min(1, gear.edge * DT);
  let v = along(b.v, [n[0] * n[2], n[1] * n[2], n[2] * n[2] - 1], G * DT);
  const speed = length(v);
  // The edge draws a bend as tight as the snow holds; crouched it is wider.
  const rate = lean * Math.min(gear.turn, (grip * G) / Math.max(4, speed)) * (i.pace > 0 ? 1 - 0.3 * i.pace : 1);
  let h = wrap(b.h + rate * DT);
  // Slow and pointing uphill, the tips swing down by themselves.
  if (speed < 4) h = wrap(h + wrap(Math.atan2(n[1], n[0]) - h) * Math.min(1, 0.8 * DT * (4 - speed)));
  const { f, l } = onSlope(n, h);
  let forward = dot(v, f);
  // Holding sideways costs what is slid away; on ice little holds and much slides.
  const side = dot(v, l) * Math.exp(-grip * 5.5 * DT);
  const powder = 1 - snow.piste - snow.ice;
  const drag = i.pace > 0 ? mix(gear.drag, gear.tuck, i.pace) : gear.drag;
  let slow = FRICTION * G * (1 - 0.6 * snow.ice) + drag * speed * speed + gear.sink * powder * speed;
  if (i.pace < 0) slow -= i.pace * 7 * (1 - 0.6 * snow.ice);
  forward = Math.sign(forward) * Math.max(0, Math.abs(forward) - slow * DT);
  // On flat snow it pushes itself along, so that nobody is ever stuck.
  if (forward < gear.push && i.pace >= 0) forward += 3 * DT;
  v = add(scale(f, forward), scale(l, side));
  return { ...b, v, h, lean };
}

function fall(gear: Gear, b: Body, i: Input): Body {
  const lean = b.lean + (i.steer - b.lean) * Math.min(1, gear.edge * 0.5 * DT);
  const flat = Math.hypot(b.v[0], b.v[1]);
  // Little to steer with in the air; the figure turns with the way it flies.
  const push = i.steer * 2.2 * DT;
  const [c, s] = flat > 1 ? [b.v[0] / flat, b.v[1] / flat] : [1, 0];
  const v: Vec3 = [b.v[0] - s * push, b.v[1] + c * push, b.v[2] - G * DT];
  const k = 1 - 0.0025 * length(v) * DT;
  return { ...b, v: scale(v, k), h: wrap(b.h + wrap(Math.atan2(v[1], v[0]) - b.h) * Math.min(1, 3 * DT)), lean };
}

function glide(m: Mountain, b: Body, i: Input, wind: Vec3): Body {
  // The body swings out before the glider turns: slower to answer than an edge on snow.
  const lean = b.lean + (i.steer - b.lean) * Math.min(1, 2.6 * DT);
  const bank = lean * GLIDE.bank;
  const air: Vec3 = [b.v[0] - wind[0], b.v[1] - wind[1], 0];
  const speed = Math.max(3, length(air));
  const h = wrap(b.h + ((G * Math.tan(bank) * 1.35) / Math.max(8, speed)) * DT);
  const change = (speedFor(i.pace) - speed) * Math.min(1, 1.15 * DT);
  // Speed given away carries for a moment: that is how one lands softly. Speeding up costs height.
  const carry = clamp((-speed * change) / DT / G, -5, 6.5) * 0.62;
  const want = -sinkAt(speed) / Math.cos(bank) ** 1.5 + carry + m.lift(b.p) + wind[2];
  const next = speed + change;
  const side = Math.min(1, 3.2 * DT);
  // Where it still slides sideways, it follows its nose within a moment.
  const [wx, wy] = [mix(air[0] / speed, Math.cos(h), side), mix(air[1] / speed, Math.sin(h), side)];
  const k = next / Math.max(0.2, Math.hypot(wx, wy));
  const [vx, vy] = [wx * k, wy * k];
  return { ...b, h, lean, v: [vx + wind[0], vy + wind[1], b.v[2] + (want - b.v[2]) * Math.min(1, 3 * DT)] };
}

/** Beyond this distance from the way the valley's wind leads back, m. */
export const edgeAt = (m: Mountain, x: number): number => m.half(x) + 58;

/** One tick. `wind` acts on the glider only. */
export function move(m: Mountain, gear: Gear, from: Body, i: Input, wind: Vec3 = [0, 0, 0]): Moved {
  let b = from.ground ? ride(m, gear, from, i) : from.wing ? glide(m, from, i, wind) : fall(gear, from, i);
  const u = b.p[1] - m.centre(b.p[0]);
  const over = Math.abs(u) - edgeAt(m, b.p[0]);
  if (over > 0) b = { ...b, v: [b.v[0], b.v[1] - Math.sign(u) * Math.min(14, 2 + over) * DT * 1.6, b.v[2]] };
  if (b.p[0] < -60 && b.v[0] < 0) b = { ...b, v: [b.v[0] + 12 * DT, b.v[1], b.v[2]] };

  let hit: Hit | null = null;
  // Small steps, so that nothing thin is jumped over.
  const steps = Math.max(1, Math.ceil((length(b.v) * DT) / (RADIUS / 2)));
  let p = b.p;
  let v = b.v;
  for (let k = 0; k < steps && !hit; k++) {
    p = along(p, v, DT / steps);
    const mid: Vec3 = [p[0], p[1], p[2] + MIDDLE];
    for (const s of m.near(p[0], RADIUS)) {
      const { d, out } = distance(s, mid);
      if (d >= RADIUS) continue;
      const into = -dot(v, out);
      if (into > BUMP) hit = 'solid';
      if (into > 0) v = along(v, out, into * 1.15);
      p = along(p, out, RADIUS - d);
      break;
    }
  }

  const z = m.height(p[0], p[1]);
  const gap = p[2] - z;
  let touch = 0;
  let ground = false;
  if (gap <= 0 || (from.ground && gap < 0.3)) {
    const n = from.ground ? under(m, p, v) : m.normal(p[0], p[1]);
    const into = -dot(v, n);
    // Riding, the legs swallow small hollows; from an edge it takes off.
    if (gap <= 0 || into > -1.4) {
      if (from.wing && n[2] < 0.55) {
        // A wall of rock: along it, not up it.
        if (into > HARD_WING) hit ??= 'fall';
        p = along([p[0], p[1], p[2]], unit([n[0], n[1], 0]), 0.35);
        if (into > 0) v = along(v, n, into * 1.3);
        return { body: { ...b, p: [p[0], p[1], Math.max(p[2], m.height(p[0], p[1]) + 0.05)], v, h: Math.atan2(v[1], v[0]), since: from.since + 1 }, hit, touch: 0 };
      }
      ground = true;
      p = [p[0], p[1], z];
      if (!from.ground) {
        touch = Math.max(0, into);
        if (touch > (from.wing ? HARD_WING : HARD)) hit ??= 'fall';
        // A soft landing keeps its speed, a hard one swallows some of it.
        const keep = 1 - clamp((touch - 3) / 9, 0, 1) * 0.4;
        v = scale(along(v, n, into), keep);
      } else v = along(v, n, into);
    }
  }
  const same = ground === from.ground;
  return { body: { ...b, p, v, ground, wing: b.wing && !ground, since: same ? from.since + 1 : 0 }, hit, touch };
}

export const heightOver = (m: Mountain, b: Body): number => Math.max(0, b.p[2] - m.height(b.p[0], b.p[1]));

/** Seconds and speed into the snow if it goes on falling without a glider (looked ahead in steps, at most `far` seconds). */
export function impact(m: Mountain, b: Body, far = 2.4): { readonly t: number; readonly into: number } | null {
  for (let t = 0.1; t <= far; t += 0.1) {
    const [x, y, z] = [b.p[0] + b.v[0] * t, b.p[1] + b.v[1] * t, b.p[2] + b.v[2] * t - (G / 2) * t * t];
    if (z > m.height(x, y)) continue;
    return { t, into: -dot([b.v[0], b.v[1], b.v[2] - G * t], m.normal(x, y)) };
  }
  return null;
}
