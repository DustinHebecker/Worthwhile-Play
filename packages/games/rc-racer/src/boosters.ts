/**
 * Boosters (pure). Owner: "Booster im Mario cart style (schneller, springen, öl, Rakete, etc) mit etwas mehr Realismus".
 * and later "mit Zufalls Auswahl, mehr Optionen etc.". Every effect acts through the vehicle model — nothing teleports or
 * shrinks. Product rules (design §6, §31): a random draw comes from the seed with equal odds for every booster and every
 * position, no help for those behind, and is shown and named at once; or fixed pads that show their booster; the same rules
 * for player and computer cars; no rewards outside the race.
 */
import type { CarSpec } from './cars';
import type { CarBody, DriveMods } from './physics';
import type { CompiledTrack, Segment, SurfaceSpec, Vec2 } from './track';

export const BOOSTERS = ['turbo', 'spring', 'oil', 'rocket', 'spikes', 'bumper', 'fan', 'tape'] as const;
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
/**
 * On the newer tracks (R24; owner: "Das Sprung Gimmick bietet aktuell keinen relevanten Vorteil") a spring throws a car about
 * 0.6 m up and a little forwards: over cars, things on the road and barriers. Where it comes down is its own risk.
 */
export const LEAP_VZ = 3.4;
export const LEAP_PUSH = 2.2;
/** There the turbo lasts 2.5 s and helps the tyres a little, so that it is worth something in bends, too; the fan pushes its own car forwards. */
export const BLAST_TICKS = 150;
export const BLAST_TOP = 1.35;
export const BLAST_GRIP = 1.15;
export const FAN_BACK = 2.5;
/** Barriers stand about this high, m: a car above it passes over them (not over solid things on the road). */
export const OVER_BARRIERS = 0.25;
/** Oil: a puddle that lasts 20 s; crossing it leaves 1 s of very little grip. */
export const OIL_RADIUS = 0.22;
export const OIL_TICKS = 1200;
export const SLICK_TICKS = 60;
export const SLICK_GRIP = 0.2;
/** Rocket: flies straight at 10 m/s for up to 1.5 s, bounces off one wall, then breaks at the next. */
export const ROCKET_SPEED = 10;
export const ROCKET_TICKS = 90;
export const ROCKET_RADIUS = 0.05;
/**
 * On the newer tracks a rocket follows the road for up to 5 s (R24; owner: "Ziele weit vor einem können quasi nicht angegriffen
 * werden"), about 60 m, and turns towards the first car near it. A bumper, a spring in time or a car in between stops it.
 */
export const SEEK_TICKS = 300;
export const SEEK_SPEED = 12;
/** How quickly it turns, rad/s, how far ahead on the driving line it aims, in samples, and from where on it aims at a car, m. */
const SEEK_TURN = 12;
const SEEK_AHEAD = 9;
const SEEK_REACH = 2.5;
/** A rocket hit: the car spins for 0.75 s and keeps 30 % of its speed. */
export const SPIN_TICKS = 45;
export const SPIN_RATE = 9;
export const HIT_KEEP = 0.3;
/** Spikes: for 5 s the tyres hold more, loose and wet ground drives like a floor, and oil does nothing. */
export const SPIKES_TICKS = 300;
export const SPIKES_GRIP = 1.3;
/** Bumper: a foam ring that takes one rocket, puddle or strip, for 10 s at most. */
export const BUMPER_TICKS = 600;
/** Fan: a gust that pushes other cars away (m/s, less with distance) and clears what lies on the road around. */
export const FAN_RADIUS = 1.7;
export const FAN_PUSH = 3;
/** On the newer tracks nobody is hit again before this time after a hit is over (the spin included): 1.5 s to get going. */
export const SAFE_TICKS = 135;
/** The gust is drawn for so long. */
export const FAN_TICKS = 18;
/** Tape: a sticky strip; the first car to cross it keeps 45 % of its speed and drives at half its top speed for 0.8 s. */
export const STUCK_TICKS = 48;
export const STUCK_KEEP = 0.45;
export const STUCK_TOP = 0.5;
/** Ticks after launch during which a rocket cannot hit its own car. */
const OWN_GRACE = 20;

export interface Oil {
  x: number;
  y: number;
  /** Ticks left. */
  t: number;
  /** On a track with layers: the next gate from there, which tells the part of the road it lies on. */
  g?: number;
  /** A strip of tape instead of a puddle. */
  tape?: true;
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
  /** Follows the road (on the newer tracks). */
  seeks?: true;
  /** On another way than the road itself: its number, from 1. */
  way?: number;
}

/** Booster state of one car. */
export interface CarBoost {
  held: BoosterKind | null;
  turbo: number;
  z: number;
  vz: number;
  slick: number;
  spin: number;
  /** Ticks left of spikes, bumper, being stuck on tape, and of the gust just let off; absent when over. */
  spikes?: number;
  bumper?: number;
  stuck?: number;
  gust?: number;
  /** Ticks left in which no rocket hits it again. */
  safe?: number;
}

/** The effects that come and go with their time, and how long each can last. */
export const TIMED = { spikes: SPIKES_TICKS, bumper: BUMPER_TICKS, stuck: STUCK_TICKS, gust: FAN_TICKS, safe: SAFE_TICKS } as const;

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

/** Thrown up by something springy: every car on the ground, however fast it is. */
export const bounce = (b: CarBoost, vz: number): CarBoost => (airborne(b) ? b : { ...b, z: 1e-6, vz });

/** The driving modifiers a car's booster state causes right now. */
export function driveMods(b: CarBoost, draft = 0, paced = false): DriveMods {
  const top = (b.turbo > 0 ? (paced ? BLAST_TOP : TURBO_TOP) : 1) * (b.stuck ? STUCK_TOP : 1) * (1 + DRAFT_TOP * draft);
  const thrust = (b.turbo > 0 ? TURBO_THRUST : 0) + DRAFT_THRUST * draft;
  return {
    ...(b.slick > 0 ? { grip: SLICK_GRIP } : b.spikes ? { grip: SPIKES_GRIP } : paced && b.turbo > 0 ? { grip: BLAST_GRIP } : {}),
    ...(thrust > 0 ? { thrust } : {}),
    ...(top !== 1 ? { top } : {})
  };
}

/** The ground as a car with spikes feels it: never slower, looser or rougher than a floor. */
export function spiked(ground: SurfaceSpec, b: CarBoost): SurfaceSpec {
  return b.spikes ? { ...ground, grip: Math.max(1, ground.grip), speed: Math.max(1, ground.speed), rough: 0 } : ground;
}

export const airborne = (b: CarBoost): boolean => b.z > 0;

/** So far the wheels hang down on their springs: up to here above the ground a car still drives and steers, m. */
const SPRINGS = 0.05;
/** In the air for good: on the land a car skips over every bump, and that is not flying. */
export const aloft = (b: CarBoost, land: boolean): boolean => b.z > (land ? SPRINGS : 0);

/**
 * The same on the land: the ground rises and falls all the time, and a car leaves it wherever it falls away faster than a thrown thing
 * would. `drop`: how much lower the ground is than a tick ago, `climb`: how fast the car was going up (or down) with it, m/s.
 */
export function rideLand(b: CarBoost, dt: number, drop: number, climb: number): CarBoost {
  let { z, vz } = b;
  // On the ground it has the ground's own speed upwards, unless something throws it up.
  if (z <= 0 && vz <= 0) [z, vz] = [0, climb];
  vz -= GRAVITY * dt;
  z += drop + vz * dt;
  if (z <= 0) [z, vz] = [0, 0];
  return { ...tickBoost({ ...b, z: 0, vz: 0 }, dt), z, vz };
}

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
  const next: CarBoost = { ...b, z, vz, turbo: Math.max(0, b.turbo - 1), slick: Math.max(0, b.slick - 1), spin: Math.max(0, b.spin - 1) };
  for (const k of Object.keys(TIMED) as (keyof typeof TIMED)[]) {
    const left = (b[k] ?? 0) - 1;
    if (left > 0) next[k] = left;
    else delete next[k];
  }
  return next;
}

/**
 * Uses the held booster: most change the car; oil, tape and rocket return what they leave on the track, the fan is told by `gust`.
 * `paced`: as on the newer tracks, with the high leap and the rocket that follows the road.
 */
export function useBooster(car: CarBody, spec: CarSpec, b: CarBoost, owner: number, paced = false): { boost: CarBoost; oil?: Oil; rocket?: Rocket; gust?: true } {
  if (!b.held || b.spin > 0) return { boost: b };
  const fx = Math.cos(car.h);
  const fy = Math.sin(car.h);
  const base = { ...b, held: null };
  switch (b.held) {
    case 'turbo':
      return { boost: { ...base, turbo: paced ? BLAST_TICKS : TURBO_TICKS } };
    case 'spring':
      // Only from the ground.
      if (airborne(b)) return { boost: b };
      if (!paced) return { boost: { ...base, vz: SPRING_VZ, z: 1e-6 } };
      car.vx += fx * LEAP_PUSH;
      car.vy += fy * LEAP_PUSH;
      return { boost: { ...base, vz: LEAP_VZ, z: 1e-6 } };
    case 'spikes':
      return { boost: { ...base, spikes: SPIKES_TICKS, slick: 0 } };
    case 'bumper':
      return { boost: { ...base, bumper: BUMPER_TICKS } };
    case 'fan':
      if (paced && !airborne(b)) {
        car.vx += fx * FAN_BACK;
        car.vy += fy * FAN_BACK;
      }
      return { boost: { ...base, gust: FAN_TICKS }, gust: true };
    case 'tape':
    case 'oil': {
      const back = spec.radius + OIL_RADIUS + 0.05;
      return { boost: base, oil: { x: car.x - fx * back, y: car.y - fy * back, t: OIL_TICKS, ...(b.held === 'tape' ? { tape: true as const } : {}) } };
    }
    case 'rocket': {
      // It leaves from the car's centre, never from a point ahead: a car with its nose against a barrier would put that
      // point behind the wall, and the rocket would leave the track. Its own car is safe during the launch grace.
      if (paced) return { boost: base, rocket: { x: car.x, y: car.y, vx: fx * SEEK_SPEED, vy: fy * SEEK_SPEED, t: SEEK_TICKS, owner, bounced: false, seeks: true } };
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

/** Turns a rocket that follows the road: towards the driving line ahead of it, or towards the nearest of `targets` in front of it. */
export function seek(r: Rocket, line: readonly Vec2[], sample: number, targets: readonly { readonly x: number; readonly y: number }[], dt: number): Rocket {
  const speed = Math.hypot(r.vx, r.vy);
  let aim = line[(sample + SEEK_AHEAD) % line.length] as Vec2;
  let near = SEEK_REACH;
  for (const c of targets) {
    const [dx, dy] = [c.x - r.x, c.y - r.y];
    const d = Math.hypot(dx, dy);
    if (d < near && dx * r.vx + dy * r.vy > 0) [near, aim] = [d, [c.x, c.y]];
  }
  const h = Math.atan2(r.vy, r.vx);
  const err = Math.atan2(aim[1] - r.y, aim[0] - r.x) - h;
  const most = SEEK_TURN * dt;
  const turn = h + Math.max(-most, Math.min(most, Math.atan2(Math.sin(err), Math.cos(err))));
  return { ...r, vx: Math.cos(turn) * speed, vy: Math.sin(turn) * speed };
}

/** Slipstream: from this far behind another car, nose to centre, m, and this far to its side. */
export const DRAFT_REACH = 3;
const DRAFT_SIDE = 0.45;
/** What it adds at most to the top speed (a share) and to the thrust, m/s². */
export const DRAFT_TOP = 0.12;
export const DRAFT_THRUST = 1.6;

/** How much of a slipstream a car drives in behind `o`, 0 … 1: both quick, the same way, close behind. */
export function draftBehind(car: CarBody, o: CarBody): number {
  const [fx, fy] = [Math.cos(car.h), Math.sin(car.h)];
  const [dx, dy] = [o.x - car.x, o.y - car.y];
  const ahead = dx * fx + dy * fy;
  if (ahead < 0.3 || ahead > DRAFT_REACH || Math.abs(-dx * fy + dy * fx) > DRAFT_SIDE) return 0;
  if (car.vx * fx + car.vy * fy < 2 || o.vx * fx + o.vy * fy < 2) return 0;
  // Full up to half way, then less and less.
  return Math.min(1, (2 * (DRAFT_REACH - ahead)) / DRAFT_REACH);
}

/** Does the rocket hit this car (on the ground, not its own car during the launch grace)? */
export function rocketHits(r: Rocket, car: CarBody, radius: number, b: CarBoost, index: number): boolean {
  if (airborne(b) || b.spin > 0 || b.safe) return false;
  if (index === r.owner && (r.seeks ? SEEK_TICKS : ROCKET_TICKS) - r.t < OWN_GRACE) return false;
  return Math.hypot(car.x - r.x, car.y - r.y) < radius + ROCKET_RADIUS;
}

/** The foam ring has done its work. */
function used({ bumper: _gone, ...rest }: CarBoost): CarBoost {
  return rest;
}

/** A rocket hit: the car spins and loses most of its speed, unless a bumper takes it. */
export function applyHit(car: CarBody, b: CarBoost, paced = false): CarBoost {
  if (b.bumper) return used(b);
  car.vx *= HIT_KEEP;
  car.vy *= HIT_KEEP;
  car.w = SPIN_RATE;
  return { ...b, spin: SPIN_TICKS, turbo: 0, ...(paced ? { safe: SAFE_TICKS } : {}) };
}

/** Is a car on the ground over this oil puddle? */
export function onOil(car: CarBody, radius: number, b: CarBoost, oil: Oil): boolean {
  return !airborne(b) && Math.hypot(car.x - oil.x, car.y - oil.y) < OIL_RADIUS + radius * 0.5;
}

/** A car drives into a puddle or over a strip. `gone`: it sticks to the car (tape) or to its bumper. */
export function crossOil(car: CarBody, b: CarBoost, oil: Oil): { boost: CarBoost; gone: boolean } {
  if (b.bumper) return { boost: used(b), gone: true };
  if (oil.tape) {
    car.vx *= STUCK_KEEP;
    car.vy *= STUCK_KEEP;
    return { boost: { ...b, stuck: STUCK_TICKS }, gone: true };
  }
  return { boost: b.spikes ? b : { ...b, slick: SLICK_TICKS }, gone: false };
}

/** A gust from (x, y): pushes a car on the ground straight away from there, a heavy one less, and less with the distance. */
export function blow(car: CarBody, x: number, y: number, mass: number): void {
  const [dx, dy] = [car.x - x, car.y - y];
  const d = Math.hypot(dx, dy);
  if (d >= FAN_RADIUS || d < 1e-9) return;
  const push = (FAN_PUSH * (1 - d / FAN_RADIUS) + 0.5) / mass / d;
  car.vx += dx * push;
  car.vy += dy * push;
}
