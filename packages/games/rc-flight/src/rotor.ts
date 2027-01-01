/**
 * Helicopters and drones (pure): lift comes from rotors above the aircraft, so it can stand still in the air and goes where it leans. The same sticks as in
 * any other aircraft: the right one leans it, the left one climbs, sinks and turns. Simplified: a game, not pilot training.
 */
import { add, axesOf, clamp, cross, dot, length, scale, sub, turn, type Vec3 } from './math';
import { climbOf, HOVER_DOWN, HOVER_UP } from './hover';
import { G, START_LEVER, type Assist, type Body, type Sticks, type Surfaces } from './physics';
import type { PlaneSpec, RotorSpec } from './planes';

const unit = (v: Vec3): Vec3 => scale(v, 1 / Math.max(1e-9, length(v)));
const none: RotorSpec = { most: 0.5, climb: 4, sink: 3, drag: 0.04, torque: 0, firm: 2, discs: [] };
export const rotorOf = (s: PlaneSpec): RotorSpec => s.rotor ?? none;

/** Where it would point if it stood upright again the shortest way: leaning over does not change that, however far. */
export function aheadOf(b: Pick<Body, 'q'>): Vec3 {
  const { f, u } = axesOf(b.q);
  const k = f[2] / Math.max(0.05, 1 + u[2]);
  const [x, y] = [f[0] - k * u[0], f[1] - k * u[1]];
  const long = Math.hypot(x, y);
  return long < 1e-6 ? [1, 0, 0] : [x / long, y / long, 0];
}
/** How fast that direction turns, to the left positive, rad/s, for a turning `o` of the aircraft with its upper side towards `u`. */
const turning = (o: Vec3, u: Vec3): number => (o[2] + dot(o, u)) / Math.max(0.2, 1 + u[2]);
/** Air that slows any movement a little, also at walking pace, 1/s. */
const DAMP = 0.16;
/** Air streams through the turning rotor: it climbs and falls more slowly than it flies ahead, 1/s. */
const INFLOW = 0.35;
/** One force step in the air. `throttle` is the share of the full lift. */
export function flyRotor(s: PlaneSpec, b: Body, c: Surfaces, wind: Vec3, dt: number): Body {
  const r = rotorOf(s);
  const { l, u } = axesOf(b.q);
  const rel = sub(b.v, wind);
  const speed = length(rel);
  const lift = s.thrust * clamp(c.throttle, 0, 1);
  let a = add([0, 0, -G], u, lift);
  a = add(a, rel, -(r.drag * speed + DAMP));
  a = add(a, u, -INFLOW * dot(rel, u));
  const slip = speed > 1 ? Math.asin(clamp(dot(rel, l) / speed, -1, 1)) : 0;
  const flow = Math.min(1, (speed / s.cruise) ** 2);
  const wanted: Vec3 = [clamp(c.roll, -1, 1) * s.roll, clamp(c.pitch, -1, 1) * s.pitch, clamp(c.yaw, -1, 1) * s.yaw - s.fin * slip * flow + r.torque * (lift / G - 1)];
  const k = 1 - Math.exp(-s.response * dt);
  const w: Vec3 = [b.w[0] + (wanted[0] - b.w[0]) * k, b.w[1] + (wanted[1] - b.w[1]) * k, b.w[2] + (wanted[2] - b.w[2]) * k];
  const v = add(b.v, a, dt);
  return { p: add(b.p, v, dt), v, q: turn(b.q, w[0], w[1], w[2], dt), w };
}

/**
 * How fast its rotors are drawn turning, rad/s. They turn as long as it flies, also gliding without a motor: the air streaming through keeps them going. The
 * gyroplane's has no motor at all and turns as fast as the wind of its flight makes it.
 */
export function whirl(s: PlaneSpec, o: { readonly throttle: number; readonly speed: number; readonly air: boolean }): number {
  if (!s.rotor) return Math.min(20, o.speed * 2.5);
  return o.air || o.throttle > 0 ? 20 : 5;
}

/** Climb (or sink) the lever asks for, m/s. */
export const climbFor = (s: PlaneSpec, lever: number): number => {
  const v = climbOf(lever);
  return v > 0 ? (v / HOVER_UP) * rotorOf(s).climb : (v / HOVER_DOWN) * rotorOf(s).sink;
};
/** The lever for a climb: the way back from `climbFor`. */
export function leverFor(s: PlaneSpec, climb: number): number {
  const r = rotorOf(s);
  const [up, down] = [clamp(climb / r.climb, 0, 1), clamp(-climb / r.sink, 0, 1)];
  return up > 0 ? START_LEVER + 0.1 + up * (1 - START_LEVER - 0.1) : down > 0 ? START_LEVER - 0.1 - down * (START_LEVER - 0.1) : START_LEVER;
}

/** From this speed on it begins to follow its nose through a bend, and from that one it does so entirely, m/s. */
const FOLLOWS = [2.5, 6] as const;
/** Without help the sticks turn it at this share of what it could do (the owner: a little too lively), and the lever bends this much around its middle. */
const CALMER = 0.6;
const SOFT = 1.5;
/** And all of the lever is this share of the full lift: the rest is a reserve, with which help climbs while it flies ahead, leaning. */
const BY_HAND = 0.75;
/** Hardest pull to a side with help, m/s²: only the racing drone could pull harder. */
const ASIDE_PULL = 10.5;
/** Share of the cruising speed it flies backwards and sideways. */
const BACK = 0.5;
const ASIDE = 0.55;

/**
 * Turns the sticks into what the rotors do. `steady`: the right stick chooses speeds, let go and it stops and stays where it is; `helped`: it chooses how far
 * it leans, let go and it levels out and glides on; in both the lever climbs and sinks and its middle holds the height. `manual`: the stick chooses how fast it
 * turns over and the lever is the lift itself. `least`: slowest climb that keeps clear of the ground ahead, m/s; `high`: height above the floor, m.
 */
export function rotorWish(s: PlaneSpec, b: Body, sticks: Sticks, level: Assist, wind: Vec3, high: number, ground: boolean, least = -Infinity): Surfaces {
  const r = rotorOf(s);
  const [roll, nose, yaw] = [clamp(sticks.roll, -1, 1), clamp(sticks.pitch, -1, 1), clamp(sticks.yaw, -1, 1)];
  if (level === 'manual') {
    const t = clamp(sticks.throttle, 0, 1);
    // Around the middle, where it is carried, the lever is gentle; at its ends it gives all or nothing.
    const lift = t <= START_LEVER ? G * (1 - ((START_LEVER - t) / START_LEVER) ** SOFT) : G + (BY_HAND * s.thrust - G) * ((t - START_LEVER) / (1 - START_LEVER)) ** SOFT;
    return { roll: roll * CALMER, pitch: nose * CALMER, yaw: yaw * CALMER, throttle: ground && t < 0.2 ? 0 : lift / s.thrust };
  }
  const { f, l, u } = axesOf(b.q);
  const ahead = aheadOf(b);
  const right: Vec3 = [ahead[1], -ahead[0], 0];
  const [along, aside] = [dot(b.v, ahead), dot(b.v, right)];
  const lean = Math.tan(r.most) * G;
  const follow = clamp((along - FOLLOWS[0]) / (FOLLOWS[1] - FOLLOWS[0]), 0, 1);
  // Nose right is positive: with the speed of a bend the sideways stick turns it instead of pushing it aside.
  const bend = Math.min(0.9 * s.yaw, Math.min(0.8 * lean, ASIDE_PULL) / Math.max(4, along));
  const round = clamp(yaw * s.yaw + roll * follow * bend, -s.yaw, s.yaw);
  const rel = sub(b.v, wind);
  const air = r.drag * length(rel) + DAMP;
  let push: number;
  let sideways: number;
  if (level === 'steady') {
    const fast = -nose * s.cruise * (nose > 0 ? BACK : 1);
    push = clamp(r.firm * (fast - along), -lean, lean) + air * dot(rel, ahead);
    sideways = clamp(r.firm * (roll * ASIDE * s.cruise * (1 - follow) - aside), -Math.min(lean, ASIDE_PULL), Math.min(lean, ASIDE_PULL)) + air * dot(rel, right);
  } else {
    push = -nose * lean;
    sideways = roll * Math.min(lean, ASIDE_PULL) * (1 - follow) - follow * (r.firm * aside);
  }
  // Going round takes a pull to the inside.
  sideways -= turning(add(add(scale(f, b.w[0]), l, -b.w[1]), u, -b.w[2]), u) * along * follow;
  // Close to the floor it sinks gently.
  const climb = Math.max(climbFor(s, sticks.throttle), -(0.5 + 0.9 * Math.max(0, high)), ground ? -Infinity : Math.min(r.climb, least));
  const rise = clamp(4 * (climb - b.v[2]), -8.5, 14);
  // The less it lifts on the way down, the less it may pull aside: else it would lean over too far.
  const most = Math.hypot(push, sideways) / (lean * 1.15 * Math.min(1, (G + rise) / G));
  if (most > 1) [push, sideways] = [push / most, sideways / most];
  const up = unit(add(add([0, 0, G + rise], ahead, push), right, sideways));
  // Lean over to where the lift is wanted, and go round the upright. Leaning alone must not change where it points: far over it would, so that is taken back.
  const tip = scale(cross(u, up), 5.5);
  const over = add(tip, [0, 0, 1], -round - tip[2] / Math.max(0.2, 1 + u[2]));
  const flow = Math.min(1, (length(rel) / s.cruise) ** 2);
  const slip = length(rel) > 1 ? Math.asin(clamp(dot(rel, l) / length(rel), -1, 1)) : 0;
  const throttle = ground && climb <= 0 ? 0 : clamp(((G + rise + air * rel[2]) / Math.max(0.35, u[2]) + INFLOW * dot(rel, u)) / s.thrust, 0, 1);
  return {
    roll: clamp(dot(over, f) / s.roll, -1, 1),
    pitch: clamp(-dot(over, l) / s.pitch, -1, 1),
    yaw: clamp((-dot(over, u) + s.fin * slip * flow - r.torque * ((s.thrust * throttle) / G - 1)) / s.yaw, -1, 1),
    throttle
  };
}
