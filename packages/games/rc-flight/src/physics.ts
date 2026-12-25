/**
 * Flight model (pure, fixed step). A rigid body with six degrees of freedom: lift and drag from the angle of attack with a
 * stall, a side force, propeller thrust, control surfaces that need airflow, a tail that turns the nose into the wind.
 * Simplified: rates follow the controls directly instead of through moments of inertia. A game, not pilot training.
 */
import { add, axesOf, bankOf, clamp, dot, length, pitchOf, scale, sub, turn, type Quat, type Vec3 } from './math';
import type { PlaneSpec } from './planes';

export const HZ = 60;
export const DT = 1 / HZ;
export const G = 9.81;
/** Force steps per tick. */
export const SUBSTEPS = 2;

export interface Body {
  readonly p: Vec3;
  readonly v: Vec3;
  readonly q: Quat;
  /** Rates: roll right, nose up, nose right, rad/s. */
  readonly w: Vec3;
}
/** Deflections −1 … 1: roll right, nose up, nose right; throttle 0 … 1. */
export interface Surfaces {
  readonly roll: number;
  readonly pitch: number;
  readonly yaw: number;
  readonly throttle: number;
}
/** What the player's sticks say, same directions. */
export type Sticks = Surfaces;
export const NO_STICKS: Sticks = { roll: 0, pitch: 0, yaw: 0, throttle: 0 };

export const ASSISTS = ['steady', 'helped', 'manual'] as const;
export type Assist = (typeof ASSISTS)[number];

export interface Air {
  /** Airspeed, m/s. */
  readonly speed: number;
  /** Angle of attack (nose above the airflow) and sideslip (moving to the left of the nose), rad. */
  readonly attack: number;
  readonly slip: number;
}
export function airOf(b: Pick<Body, 'v' | 'q'>, wind: Vec3): Air {
  const { f, l, u } = axesOf(b.q);
  const rel = sub(b.v, wind);
  const speed = length(rel);
  if (speed < 0.05) return { speed, attack: 0, slip: 0 };
  return { speed, attack: Math.atan2(-dot(rel, u), dot(rel, f)), slip: Math.asin(clamp(dot(rel, l) / speed, -1, 1)) };
}

/** Width of the change from attached to broken-away flow, rad. */
const BREAK = 0.12;
/** 0 = the flow follows the wing, 1 = it has broken away. */
export const stalled = (s: PlaneSpec, attack: number): number => clamp((Math.abs(attack) - s.stall) / BREAK, 0, 1);

export function liftOf(s: PlaneSpec, attack: number): number {
  const k = stalled(s, attack);
  return (s.lift0 + s.slope * attack) * (1 - k) + 0.9 * Math.sin(2 * attack) * k;
}
export function dragOf(s: PlaneSpec, attack: number): number {
  const lift = liftOf(s, attack);
  return s.drag0 + s.induced * lift * lift + 1.4 * Math.sin(attack) ** 2 * stalled(s, attack);
}
/** Slowest airspeed of steady level flight, m/s. */
export const stallSpeed = (s: PlaneSpec): number => Math.sqrt(G / (s.wing * liftOf(s, s.stall)));
/** Angle of attack of level flight at the assistance's airspeed: where the tail holds the nose without input. */
export const trimOf = (s: PlaneSpec): number => (G / (s.wing * s.cruise * s.cruise) - s.lift0) / s.slope;

/** Where the lever stands at first; hovering aircraft hold their height with it there. */
export const START_LEVER = 0.45;
/** Effect of the control surfaces: airflow, the propeller's wash, and small nozzles while the thrust is turned up. */
export const gripOf = (s: PlaneSpec, speed: number, throttle: number, tilt = 0): number => Math.min(1.25, (speed / s.bite) ** 2 + s.wash * throttle + tilt);
/** Direction of the thrust: along the nose, or turned towards the aircraft's upper side. */
export const thrustAxis = (s: PlaneSpec, { f, u }: Pick<ReturnType<typeof axesOf>, 'f' | 'u'>, tilt: number): Vec3 => (s.hover === 'tilt' && tilt > 0 ? add(scale(f, Math.cos((tilt * Math.PI) / 2)), u, Math.sin((tilt * Math.PI) / 2)) : f);

/** Drag of the doors and flaps that open while the thrust turns up: it stops in half the way and does not balloon. */
const BRAKE = 0.2;
/** Drag of a gear that is down. */
const LEGS = 0.009;

/** One force step in the air. */
export function fly(s: PlaneSpec, b: Body, c: Surfaces, wind: Vec3, dt: number, tilt = 0, wheels = 0): Body {
  const { f, l, u } = axesOf(b.q);
  const rel = sub(b.v, wind);
  const { speed, attack, slip } = airOf(b, wind);
  const axis = thrustAxis(s, { f, u }, tilt);
  const ahead = dot(rel, axis);
  let a: Vec3 = [0, 0, -G];
  a = add(a, axis, s.thrust * clamp(c.throttle, 0, 1) * clamp(1 - ahead / s.pitchSpeed, 0, 1));
  if (speed > 0.05) {
    // Lift stands on the airflow in the plane of nose and fin; drag points along it.
    const push = s.wing * speed * speed;
    const lift = push * liftOf(s, attack);
    a = add(a, add(scale(f, Math.sin(attack)), scale(u, Math.cos(attack))), lift);
    a = add(a, rel, (-push * (dragOf(s, attack) + (s.hover === 'tilt' ? BRAKE * tilt : 0) + (s.gear ? LEGS * wheels : 0))) / speed);
    a = add(a, l, -push * 1.1 * Math.sin(slip));
  }
  const grip = gripOf(s, speed, c.throttle, tilt);
  const broken = stalled(s, attack) * (1 - tilt);
  const flow = Math.min(1, (speed / s.bite) ** 2);
  // The wing that already hangs lower drops first.
  const drop = broken * Math.min(1, speed / 4) * 1.6 * clamp(bankOf({ f, l, u }) * 3 + slip * 2, -1, 1);
  const wanted: Vec3 = [
    clamp(c.roll, -1, 1) * s.roll * grip * (1 - 0.6 * broken) + s.dihedral * slip * flow + drop,
    clamp(c.pitch, -1, 1) * s.pitch * grip - s.tail * clamp(attack - trimOf(s), -0.8, 0.8) * flow,
    clamp(c.yaw, -1, 1) * s.yaw * grip - s.fin * slip * flow
  ];
  const k = 1 - Math.exp(-s.response * dt);
  const w: Vec3 = [b.w[0] + (wanted[0] - b.w[0]) * k, b.w[1] + (wanted[1] - b.w[1]) * k, b.w[2] + (wanted[2] - b.w[2]) * k];
  const v = add(b.v, a, dt);
  return { p: add(b.p, v, dt), v, q: turn(b.q, w[0], w[1], w[2], dt), w };
}

/* ---------- Assistance ---------- */

/** Pull of the propeller at full throttle and cruising speed, m/s², and the throttle that holds this speed in level flight. */
export const pullOf = (s: PlaneSpec): number => s.thrust * (1 - s.cruise / s.pitchSpeed);
export const holding = (s: PlaneSpec): number => (s.wing * s.cruise * s.cruise * dragOf(s, trimOf(s))) / pullOf(s);

/** Steepest climb the steady level flies, rad. */
export const STEADY_CLIMB = 0.85;
/** Steeper than this (sine of the nose's angle) `helped` holds the line up or down instead of levelling out. */
export const STEEP = 0.77;
/** `minClimb` for `helped`: enough height below to hold a dive. */
export const DIVE_FREE = -1.5;

/**
 * Turns the player's sticks into deflections. `steady`: the sticks choose bank and climb, let go and it flies level;
 * `helped`: the sticks choose rates, let go and it rights itself, but holds a steep climb or dive as long as speed and height last; `manual`: the sticks are the control surfaces.
 * `minClimb` is the steepest descent `steady` flies (it rounds out above the ground). The first two mind bends, airspeed and stall. They only move the same control surfaces a player has.
 */
export function assisted(s: PlaneSpec, b: Body, sticks: Sticks, level: Assist, wind: Vec3, minClimb = -1.5): Surfaces {
  if (level === 'manual') return sticks;
  const axes = axesOf(b.q);
  const bank = bankOf(axes);
  const { speed, attack, slip } = airOf(b, wind);
  const grip = Math.max(0.15, gripOf(s, speed, sticks.throttle));
  const flow = Math.min(1, (speed / s.bite) ** 2);
  const v = Math.max(4, length(b.v));
  const climb = Math.asin(clamp(b.v[2] / v, -1, 1));
  // How fast the nose has to go round in a level bend at this bank.
  const upright = Math.abs(bank) < 1.35;
  const bend = upright ? (G * Math.tan(clamp(bank, -1.25, 1.25))) / v : 0;
  // A steep climb needs speed: near the stall it flattens by itself.
  const slow = stallSpeed(s);
  const power = clamp((speed - slow * 1.08) / (slow * 0.3), 0, 1);
  let rollRate: number;
  let pitchRate: number;
  let hold: number | null = null;
  if (level === 'steady') {
    rollRate = 3.2 * (clamp(sticks.roll, -1, 1) * s.bank - bank);
    pitchRate = Math.abs(bend) * Math.abs(Math.sin(bank)) + 3 * (Math.max(minClimb, clamp(sticks.pitch, -1, 1) * STEADY_CLIMB * (sticks.pitch > 0 ? 0.35 + 0.65 * power : 1)) - climb) * (upright ? 1 / Math.max(0.5, Math.cos(bank)) : Math.max(0, Math.cos(bank)));
  } else if (sticks.pitch === 0 && Math.abs(axes.f[2]) > STEEP) {
    const up = Math.sign(axes.f[2]);
    rollRate = sticks.roll * s.roll;
    if (up > 0 ? power > 0 : minClimb <= DIVE_FREE) {
      // Keeps its line; close to the vertical it finds it exactly.
      const pull = Math.abs(axes.f[2]) > 0.9 ? 1.6 : 0;
      pitchRate = pull * up * axes.u[2];
      hold = -pull * up * axes.l[2];
    } else {
      // Nose to the horizon the shortest way, over the back if that is nearer.
      pitchRate = -up * (Math.abs(axes.u[2]) < 0.2 ? 2 : 2.6 * Math.sign(axes.u[2]));
      hold = 0;
    }
  } else {
    const flat = Math.cos(bank) > -0.2;
    // Upside down with the stick pulled is a loop, not a mistake: it is not rolled level half-way.
    const looping = Math.abs(sticks.pitch) > 0.3 && Math.abs(bank) > 1.2;
    rollRate = sticks.roll !== 0 ? sticks.roll * s.roll : looping ? 0 : 1.6 * -bank;
    pitchRate = sticks.pitch !== 0 ? sticks.pitch * s.pitch : flat ? Math.abs(bend) * Math.abs(Math.sin(bank)) + (climb < 0 && minClimb > DIVE_FREE ? 4 : 1.4) * (Math.max(0, minClimb) - climb) * Math.max(0, Math.cos(bank)) : 0;
  }
  // Stay clear of the stall, on either side. The flight path bends too: the nose may turn as fast as that and a little more.
  const top = s.stall - 0.05;
  const path = (s.wing * speed * speed * liftOf(s, attack) - G * Math.cos(bank) * Math.cos(climb)) / v;
  pitchRate = clamp(pitchRate, path + 6 * (-top - attack), path + 6 * (top - attack));
  const yawRate = (hold ?? bend * Math.cos(bank)) + s.fin * slip * flow - 1.5 * slip;
  // Enough thrust for the cruising speed, whatever the lever says (more is the player's choice). Lever at zero: motor off.
  const need = sticks.throttle <= 0 ? 0 : clamp(holding(s) + 0.14 * (s.cruise - speed) + Math.sin(pitchOf(axes)) * (4.5 / pullOf(s)), 0, 1);
  return {
    roll: clamp((rollRate - s.dihedral * slip * flow) / (s.roll * grip), -1, 1),
    pitch: clamp((pitchRate + s.tail * clamp(attack - trimOf(s), -0.8, 0.8) * flow) / (s.pitch * grip), -1, 1),
    yaw: clamp((sticks.yaw !== 0 ? sticks.yaw * s.yaw : yawRate) / (s.yaw * grip), -1, 1),
    throttle: Math.max(sticks.throttle, need)
  };
}
