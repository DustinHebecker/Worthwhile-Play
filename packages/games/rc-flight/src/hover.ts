/**
 * Hovering (pure): aircraft that turn their thrust from ahead to up, or stand on their tail. While they hover a controller holds place and height;
 * the sticks choose speeds, the lever climbs and sinks.
 */
import { add, axesOf, clamp, cross, dot, length, scale, type Vec3 } from './math';
import { airOf, G, gripOf, liftOf, START_LEVER, thrustAxis, trimOf, type Body, type Sticks, type Surfaces } from './physics';
import type { PlaneSpec } from './planes';

/** Fastest speeds while hovering, m/s: ahead and back, sideways, up, down. */
export const HOVER_AHEAD = 5;
export const HOVER_SIDE = 4;
export const HOVER_UP = 4;
export const HOVER_DOWN = 3;
/** Around its middle the lever holds the height. */
export const HOLD_BAND = 0.1;
/** Share of the whole turn of the thrust per second. */
export const TILT_RATE = 0.6;

/** Climb or sink the lever asks for, m/s. */
export function climbOf(lever: number): number {
  const e = lever - START_LEVER;
  if (e > HOLD_BAND) return (HOVER_UP * (e - HOLD_BAND)) / (1 - START_LEVER - HOLD_BAND);
  return e < -HOLD_BAND ? (HOVER_DOWN * (e + HOLD_BAND)) / (START_LEVER - HOLD_BAND) : 0;
}

/** Speed the lever asks for on the way to forward flight, m/s. From half of its first place on it is enough for the wing; below that the aircraft sinks. */
export const paceOf = (s: PlaneSpec, lever: number): number => 3 * s.cruise * clamp(lever / START_LEVER, 0, 1) ** 2;

/** Where the thrust is turned to a moment later. On the way to forward flight it turns only as far as the wing carries.
 * Faster than the lever asks for, it turns back up until the wing carries; once it points ahead it stays there, a glide does not become a hover. */
export function tiltAfter(s: PlaneSpec, tilt: number, hovering: boolean, speed: number, dt: number, lever = START_LEVER): number {
  if (hovering) return Math.min(1, tilt + TILT_RATE * dt);
  const share = speed / (0.75 * s.cruise);
  if (share < 1 && speed >= paceOf(s, lever)) return tilt > 0 ? Math.min(1, tilt + TILT_RATE * dt) : 0;
  const least = clamp(1 - share, 0, 0.92);
  return Math.max(Math.min(tilt, least), tilt - TILT_RATE * dt, 0);
}

/** Direction the aircraft faces over the ground, also while it stands on its tail. */
export function facing(b: Pick<Body, 'q'>): Vec3 {
  const { f, u } = axesOf(b.q);
  const flat = add(scale(f, Math.sqrt(Math.max(0, 1 - f[2] * f[2]))), u, -f[2]);
  const long = Math.hypot(flat[0], flat[1]);
  return long < 1e-6 ? [1, 0, 0] : [flat[0] / long, flat[1] / long, 0];
}

const unit = (v: Vec3): Vec3 => scale(v, 1 / Math.max(1e-9, length(v)));
/** Steepest lean while hovering, as a share of gravity: more for the one that meets the air with its broad side. */
const LEAN = { tilt: 0.7, tail: 0.75 } as const;
/** How firmly it goes for the wanted speed, 1/s. */
const FIRM = 2.2;

/** Surfaces and thrust that hold what the sticks ask for. `high`: height above the floor, m; `ground`: does it stand? */
export function hovering(s: PlaneSpec, b: Body, sticks: Sticks, tilt: number, stay: boolean, wind: Vec3, high: number, ground: boolean): Surfaces {
  const { f, l, u } = axesOf(b.q);
  const ahead = facing(b);
  const right: Vec3 = [ahead[1], -ahead[0], 0];
  // Pulling the nose up slows down and flies backwards, as in forward flight.
  // On the way to forward flight the turning thrust speeds it up; it brakes when it is faster than the lever asks for. Lever at zero: it stands and sinks.
  const drive = clamp(sticks.throttle / START_LEVER, 0, 1);
  const along = dot(b.v, ahead);
  const wanted = stay ? -clamp(sticks.pitch, -1, 1) * HOVER_AHEAD : clamp(along, 0, paceOf(s, sticks.throttle));
  // Leaning back at speed would lift it: only as far as the thrust already points up, and less while the wing carries.
  const { speed, attack, slip } = airOf(b, wind);
  const carried = s.wing * speed * speed * liftOf(s, attack) * u[2];
  const lean = LEAN[s.hover ?? 'tilt'] * G * tilt ** 2 * clamp(1.5 - carried / G, 0.1, 1);
  const push = clamp(FIRM * (wanted - along), -lean, lean);
  const aside = clamp(FIRM * (clamp(sticks.roll, -1, 1) * HOVER_SIDE - dot(b.v, right)), -lean, lean);
  // Close to the floor it sinks gently.
  const climb = stay || drive < 0.5 ? Math.max(climbOf(sticks.throttle), -(0.5 + 0.7 * Math.max(0, high))) : 0.4;
  const rise = clamp(3 * (climb - b.v[2]), -5, 6);
  const up = unit(add(add([0, 0, G + rise], ahead, push), right, aside));

  const around = -clamp(sticks.yaw, -1, 1) * 1.7;
  let turn: Vec3;
  if (s.hover === 'tail') {
    const a = (tilt * Math.PI) / 2;
    turn = add(scale(cross(f, unit(add(scale(up, Math.sin(a)), ahead, Math.cos(a)))), 4.5), f, -3 * l[2] * (1 - tilt));
  } else turn = scale(cross(u, up), 5);
  turn = add(turn, [0, 0, around]);

  const flow = Math.min(1, (speed / s.bite) ** 2);
  const axis = thrustAxis(s, { f, u }, tilt);
  const pull = s.thrust * clamp(1 - dot(b.v, axis) / s.pitchSpeed, 0.2, 1);
  const need = (G + rise - carried) / Math.max(0.25, axis[2]) / pull;
  // On the ground the motor rests until the lever asks for a climb. On the way to forward flight it pulls hard.
  const throttle = ground && climb <= 0 ? 0 : clamp(stay ? need : Math.max(need, 0.75 * drive), 0, 1);
  const grip = Math.max(0.15, gripOf(s, speed, throttle, tilt));
  return {
    roll: clamp((dot(turn, f) - s.dihedral * slip * flow) / (s.roll * grip), -1, 1),
    pitch: clamp((-dot(turn, l) + s.tail * clamp(attack - trimOf(s), -0.8, 0.8) * flow) / (s.pitch * grip), -1, 1),
    yaw: clamp((-dot(turn, u) + s.fin * slip * flow) / (s.yaw * grip), -1, 1),
    throttle
  };
}
