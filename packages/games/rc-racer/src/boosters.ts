/**
 * Boosters (pure). Owner: "Booster im Mario cart style (schneller, springen, öl, Rakete, etc) mit etwas mehr Realismus".
 * Every effect acts through the vehicle model — nothing teleports or shrinks. Product rules (design §6): visible pads
 * with a known booster by default; a random draw only as an opt-in race setting, from the seed, equal odds for every
 * position, shown and named at once; the same rules for player and computer cars; no rewards outside the race.
 */
import type { CarSpec } from './cars';
import type { CarBody, DriveMods } from './physics';
import type { CompiledTrack, Segment, Vec2 } from './track';

export const BOOSTERS = ['turbo', 'spring', 'oil', 'rocket'] as const;
export type BoosterKind = (typeof BOOSTERS)[number];
/** How a pad decides what it gives: its own shown booster, a fair draw, or no boosters at all. */
export const PICKUP_MODES = ['fixed', 'random', 'off'] as const;
export type PickupMode = (typeof PICKUP_MODES)[number];

/** A booster pad as data: centreline sample, sideways offset (m, positive = left) and the booster it shows. */
export interface PadDef {
  readonly sample: number;
  readonly offset: number;
  readonly kind: BoosterKind;
}

export const PAD_RADIUS = 0.2;
/** A used pad refills after 4 s. */
export const PAD_RESPAWN = 240;
/** Turbo: 1.5 s of extra thrust up to 130 % top speed. */
export const TURBO_TICKS = 90;
export const TURBO_THRUST = 7;
export const TURBO_TOP = 1.3;
/** Spring: upward speed (m/s); apex v²/2g ≈ 0.25 m, about 0.45 s in the air. */
export const SPRING_VZ = 2.2;
export const GRAVITY = 9.81;
/** Oil: a puddle that lasts 20 s; crossing it leaves 1 s of very little grip. */
export const OIL_RADIUS = 0.22;
export const OIL_TICKS = 1200;
export const SLICK_TICKS = 60;
export const SLICK_GRIP = 0.2;
/** Rocket: flies straight at 10 m/s for up to 1.5 s, bounces off one wall, then breaks at the next. */
export const ROCKET_SPEED = 10;
export const ROCKET_TICKS = 90;
export const ROCKET_RADIUS = 0.05;
/** A rocket hit: the car spins for 0.75 s and keeps 30 % of its speed. */
export const SPIN_TICKS = 45;
export const SPIN_RATE = 9;
export const HIT_KEEP = 0.3;
/** Ticks after launch during which a rocket cannot hit its own car. */
const OWN_GRACE = 20;

export interface Oil {
  x: number;
  y: number;
  /** Ticks left. */
  t: number;
  /** On a track with layers: the next gate from there, which tells the part of the road it lies on. */
  g?: number;
}

export interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  /** Index of the car that fired it. */
  owner: number;
  bounced: boolean;
  /** On a track with layers: the next gate on its way. */
  g?: number;
}

/** Booster state of one car. */
export interface CarBoost {
  held: BoosterKind | null;
  turbo: number;
  z: number;
  vz: number;
  slick: number;
  spin: number;
}

export const NO_BOOST: CarBoost = { held: null, turbo: 0, z: 0, vz: 0, slick: 0, spin: 0 };

/** Pad centres in world coordinates. */
export function padPositions(track: CompiledTrack, pads: readonly PadDef[]): Vec2[] {
  const m = track.centre.length;
  return pads.map((p) => {
    const i = ((p.sample % m) + m) % m;
    const c = track.centre[i] as Vec2;
    const t = track.tangent[i] as Vec2;
    return [c[0] - t[1] * p.offset, c[1] + t[0] * p.offset];
  });
}

/** Slowest speed over a ramp's top edge at which a car takes off, m/s; its upward speed is a share of that speed. */
export const RAMP_MIN_SPEED = 1.5;
export const RAMP_LIFT = 0.26;

/** Leaving a ramp's top edge at `speed`: the car takes off from the edge's height (or just rolls down when slow). */
export function takeOff(b: CarBoost, speed: number, height: number): CarBoost {
  if (airborne(b) || speed < RAMP_MIN_SPEED) return b;
  return { ...b, z: height, vz: Math.min(SPRING_VZ, speed * RAMP_LIFT) };
}

/** The driving modifiers a car's booster state causes right now. */
export function driveMods(b: CarBoost): DriveMods {
  return {
    ...(b.slick > 0 ? { grip: SLICK_GRIP } : {}),
    ...(b.turbo > 0 ? { thrust: TURBO_THRUST, top: TURBO_TOP } : {})
  };
}

export const airborne = (b: CarBoost): boolean => b.z > 0;

/** The ground falling away by more than this within one tick leaves a car in the air (a table edge, not a slope), m. */
export const EDGE_DROP = 0.05;

/**
 * Advances timers and the vertical motion of one car by one tick; `drop` is how much lower the ground under it is than
 * a tick ago, `climb` how fast it was going up a slope (m/s), which carries it on over an edge. Pure: returns the new state.
 */
export function tickBoost(b: CarBoost, dt: number, drop = 0, climb = 0): CarBoost {
  let z = b.z;
  let vz = b.z > 0 || b.vz > 0 || drop <= EDGE_DROP ? b.vz : Math.max(0, climb);
  if (z > 0 || vz > 0 || drop > EDGE_DROP) {
    vz -= GRAVITY * dt;
    z += drop + vz * dt;
    if (z <= 0) {
      z = 0;
      vz = 0;
    }
  }
  return { ...b, z, vz, turbo: Math.max(0, b.turbo - 1), slick: Math.max(0, b.slick - 1), spin: Math.max(0, b.spin - 1) };
}

/** Uses the held booster: turbo and spring change the car; oil and rocket return what they leave on the track. */
export function useBooster(car: CarBody, spec: CarSpec, b: CarBoost, owner: number): { boost: CarBoost; oil?: Oil; rocket?: Rocket } {
  if (!b.held || b.spin > 0) return { boost: b };
  const fx = Math.cos(car.h);
  const fy = Math.sin(car.h);
  const base = { ...b, held: null };
  switch (b.held) {
    case 'turbo':
      return { boost: { ...base, turbo: TURBO_TICKS } };
    case 'spring':
      // Only from the ground.
      return airborne(b) ? { boost: b } : { boost: { ...base, vz: SPRING_VZ, z: 1e-6 } };
    case 'oil': {
      const back = spec.radius + OIL_RADIUS + 0.05;
      return { boost: base, oil: { x: car.x - fx * back, y: car.y - fy * back, t: OIL_TICKS } };
    }
    case 'rocket': {
      // It leaves from the car's centre, never from a point ahead: a car with its nose against a barrier would put that
      // point behind the wall, and the rocket would leave the track. Its own car is safe during the launch grace.
      const vf = Math.max(0, car.vx * fx + car.vy * fy);
      return {
        boost: base,
        rocket: { x: car.x, y: car.y, vx: fx * (ROCKET_SPEED + vf), vy: fy * (ROCKET_SPEED + vf), t: ROCKET_TICKS, owner, bounced: false }
      };
    }
  }
}

/** Closest point on a segment to (x, y). */
function closest(s: Segment, x: number, y: number): Vec2 {
  const ex = s.bx - s.ax;
  const ey = s.by - s.ay;
  const len2 = ex * ex + ey * ey;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - s.ax) * ex + (y - s.ay) * ey) / len2)) : 0;
  return [s.ax + ex * t, s.ay + ey * t];
}

/**
 * Moves a rocket by one tick in sub-steps (at most half its radius each). The first wall it touches reflects it;
 * the second destroys it. Returns the moved rocket or null when it is gone.
 */
export function moveRocket(r: Rocket, walls: readonly Segment[], dt: number): Rocket | null {
  const speed = Math.hypot(r.vx, r.vy);
  const n = Math.max(1, Math.ceil((speed * dt) / (ROCKET_RADIUS * 0.5)));
  const h = dt / n;
  const next = { ...r, t: r.t - 1 };
  if (next.t <= 0) return null;
  for (let i = 0; i < n; i++) {
    next.x += next.vx * h;
    next.y += next.vy * h;
    for (const s of walls) {
      const [px, py] = closest(s, next.x, next.y);
      let nx = next.x - px;
      let ny = next.y - py;
      const d = Math.hypot(nx, ny);
      if (d >= ROCKET_RADIUS) continue;
      if (next.bounced) return null;
      nx = d > 1e-9 ? nx / d : -(s.by - s.ay);
      ny = d > 1e-9 ? ny / d : s.bx - s.ax;
      const l = Math.hypot(nx, ny) || 1;
      nx /= l;
      ny /= l;
      const vn = next.vx * nx + next.vy * ny;
      if (vn < 0) {
        next.vx -= 2 * vn * nx;
        next.vy -= 2 * vn * ny;
      }
      next.x = px + nx * ROCKET_RADIUS;
      next.y = py + ny * ROCKET_RADIUS;
      next.bounced = true;
    }
  }
  return next;
}

/** Does the rocket hit this car (on the ground, not its own car during the launch grace)? */
export function rocketHits(r: Rocket, car: CarBody, radius: number, b: CarBoost, index: number): boolean {
  if (airborne(b) || b.spin > 0) return false;
  if (index === r.owner && ROCKET_TICKS - r.t < OWN_GRACE) return false;
  return Math.hypot(car.x - r.x, car.y - r.y) < radius + ROCKET_RADIUS;
}

/** A rocket hit: the car spins and loses most of its speed. */
export function applyHit(car: CarBody, b: CarBoost): CarBoost {
  car.vx *= HIT_KEEP;
  car.vy *= HIT_KEEP;
  car.w = SPIN_RATE;
  return { ...b, spin: SPIN_TICKS, turbo: 0 };
}

/** Is a car on the ground over this oil puddle? */
export function onOil(car: CarBody, radius: number, b: CarBoost, oil: Oil): boolean {
  return !airborne(b) && Math.hypot(car.x - oil.x, car.y - oil.y) < OIL_RADIUS + radius * 0.5;
}
