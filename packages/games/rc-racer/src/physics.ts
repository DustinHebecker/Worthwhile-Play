/**
 * Vehicle model at toy scale (pure, deterministic for a given engine): a planar rigid body on two axles. Each axle's tyres
 * push sideways by their slip angle, up to what they can hold; engine and brakes take from the same grip (friction
 * ellipse), and accelerating or braking shifts weight to the rear or front axle. So a car understeers when it is too
 * fast, its tail steps out under too much power or when braking into a bend, wheels spin and lock on slippery ground.
 * Two aids keep it drivable with two thumbs: less steering angle at speed, and the front wheels turn into a slide.
 * Walls are segments; motion is sub-stepped so a car moves at most a quarter of its radius between collision checks,
 * which makes tunnelling through a wall impossible at any speed (see tests).
 */
import type { CarSpec } from './cars';
import { SURFACES, type Segment, type SurfaceSpec, type Vec2 } from './track';

export interface CarBody {
  x: number;
  y: number;
  /** Heading angle, radians (0 = +x, counter-clockwise). */
  h: number;
  vx: number;
  vy: number;
  /** Yaw rate, rad/s. */
  w: number;
}

/** One tick of player (or AI) input. */
export interface DriveInput {
  /** −1 (full left) … 1 (full right). */
  readonly steer: number;
  /** 0 … 1. */
  readonly throttle: number;
  /** 0 … 1; when stopped, braking reverses slowly. */
  readonly brake: number;
  /** The car minds the throttle itself (touch driving): full on straights, off the gas in tight bends. */
  readonly auto?: boolean;
  /** On the earlier layouts: the tail slides round instead of the car coming to a stop. `false`: never, also not with brake and steering together (`wantsDrift`). */
  readonly drift?: boolean;
  /** Use the held booster this tick. */
  readonly boost?: boolean;
}

export const NO_INPUT: DriveInput = { steer: 0, throttle: 0, brake: 0 };

/** Surface modifiers (data, see `SURFACES` in track.ts). */
export type Surface = SurfaceSpec;

export const DEFAULT_SURFACE: Surface = SURFACES.floor;

/** Fixed simulation rate. */
export const HZ = 60;
export const DT = 1 / HZ;
/** Fraction of the speed into a wall that comes back, and friction along it (what is lost along the wall per speed lost into it). */
export const RESTITUTION = 0.25;
export const WALL_FRICTION = 0.35;
/** How far one wall contact turns the nose along the wall, rad (the bumper is in front of the centre of gravity). */
export const BUMPER_TURN = 0.06;
const REVERSE_FRACTION = 0.35;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Temporary changes to how a car drives (boosters): grip factor, extra forward thrust (m/s²) and top-speed factor. */
export interface DriveMods {
  readonly grip?: number;
  readonly thrust?: number;
  readonly top?: number;
}

/** Slip angle (rad) at which a tyre holds most; beyond it, it slides and holds a little less. */
export const PEAK_SLIP = 0.16;
/** What a fully sliding tyre still holds, as a fraction of its best. */
export const SLIDE_GRIP = 0.82;
/** Height of the centre of gravity over the wheelbase: how much weight moves between the axles. */
const WEIGHT_SHIFT = 0.22;
const GRAVITY = 9.81;
/** Share of the braking force on the front wheels. */
const FRONT_BRAKE = 0.6;
/** How far the front wheels turn into a slide by themselves (0 = not at all, 1 = exactly along the motion). */
const COUNTER_STEER = 0.7;
/** Most of an axle's grip the motor may use: like a real car's slip clutch, so power alone cannot spin the car round. */
const CLUTCH = 0.7;
/**
 * Sliding on purpose: how far the tail comes round at full lock (rad), how firmly it is held there (1/s; the driver's
 * catching of the slide, so nobody spins), how much of the brakes acts, and the share of the top speed the motor keeps up.
 */
const DRIFT = { angle: 0.42, hold: 9, grip: 0.8, brake: 0.1, keep: 0.7 } as const;
/** Slowest speed (m/s) and least steering that turn braking into a slide. */
export const DRIFT_SPEED = 1.3;
export const DRIFT_STEER = 0.3;

/** Does this input ask for a slide? Below walking pace the same pedal just brakes and reverses. */
export const wantsDrift = (car: CarBody, input: DriveInput): boolean =>
  input.drift !== false && input.brake > 0 && Math.abs(input.steer) >= DRIFT_STEER && car.vx * Math.cos(car.h) + car.vy * Math.sin(car.h) > DRIFT_SPEED;

/** Forces are integrated in this many steps per tick (tyres react faster than 60 Hz). */
const TYRE_STEPS = 4;

/** Sideways hold of a tyre at a slip angle, as a fraction of its best: rises to 1 at `PEAK_SLIP`, then falls to `SLIDE_GRIP`. */
export function tyreCurve(slip: number): number {
  const s = Math.abs(slip) / PEAK_SLIP;
  const f = s < 1 ? (s * (3 - s * s)) / 2 : Math.max(SLIDE_GRIP, 1 - ((s - 1) * (1 - SLIDE_GRIP)) / 2);
  return slip < 0 ? -f : f;
}

/** What is left sideways when an axle that can hold `max` already pushes `along` forwards or backwards. */
const sideways = (max: number, along: number): number => Math.sqrt(Math.max(0, max * max - along * along));

/** Applies driving forces for `dt` seconds (no collision). Mutates `car`. */
export function drive(car: CarBody, spec: CarSpec, input: DriveInput, surface: Surface, dt: number, mods: DriveMods = {}): void {
  const steer = clamp(Number.isFinite(input.steer) ? input.steer : 0, -1, 1);
  const throttle = clamp(Number.isFinite(input.throttle) ? input.throttle : 0, 0, 1);
  const brake = clamp(Number.isFinite(input.brake) ? input.brake : 0, 0, 1);
  const top = spec.topSpeed * surface.speed * (mods.top ?? 1);
  const hold = spec.grip * surface.grip * (mods.grip ?? 1);
  // Axles at equal distance from the centre of gravity.
  const arm = spec.length * 0.32;
  const inertia = (arm * arm * 1.3) / spec.steerResponse;
  const h = dt / TYRE_STEPS;

  for (let n = 0; n < TYRE_STEPS; n++) {
    const fx = Math.cos(car.h);
    const fy = Math.sin(car.h);
    let vf = car.vx * fx + car.vy * fy;
    let vl = -car.vx * fy + car.vy * fx;

    // What engine and brakes ask for (m/s², forwards positive), split between the axles.
    let engine = 0;
    let stop = 0;
    if (throttle > 0) {
      if (vf >= -0.05) engine = spec.accel * throttle * Math.max(0, 1 - vf / top);
      // Throttle while rolling backwards brakes first.
      else stop = spec.brake * throttle;
    }
    if (brake > 0) {
      if (vf > 0.05) {
        stop = spec.brake * brake;
        engine = 0;
      } else engine -= spec.accel * brake * Math.max(0, 1 + vf / (top * REVERSE_FRACTION));
    }
    if (input.drift) {
      // The brake only takes off speed there is to spare; the slide never ends in a stop.
      stop = spec.brake * DRIFT.brake * clamp((vf - 2) / 1.5, 0, 1);
      engine = spec.accel * Math.max(0, 1 - vf / (top * DRIFT.keep));
    }
    const dir = vf < 0 ? -1 : 1;
    const wish = engine - stop * dir;
    const shift = clamp((wish / GRAVITY) * WEIGHT_SHIFT, -0.2, 0.2);
    const maxFront = hold * (0.5 - shift);
    const maxRear = hold * (0.5 + shift) * spec.rearGrip;
    // Wheels spin or lock where more is asked for than the ground holds; the motor's slip clutch keeps some of it for the bend.
    const push = (max: number, motor: number, share: number) => clamp(clamp(motor, -max * CLUTCH, max * CLUTCH) - stop * dir * share, -max, max);
    const front = push(maxFront, engine * (1 - spec.rearDrive), FRONT_BRAKE);
    const rear = push(maxRear, engine * spec.rearDrive, 1 - FRONT_BRAKE);

    // Steering: at speed only as much angle as the front tyres can use on a floor; none while standing still.
    const speed = Math.abs(vf);
    const usable = Math.atan((2 * arm * spec.grip) / Math.max(0.25, vf * vf)) + PEAK_SLIP;
    const slide = speed > 0.5 ? Math.atan2(vl, speed) : 0;
    // Positive steer = right = clockwise = negative angle.
    const angle = (-steer * Math.min(spec.steerMax, usable) + (vf > 0 ? slide * COUNTER_STEER : 0)) * Math.min(1, speed / 0.4);

    // Slip angles: the direction each axle moves in against the direction its wheels point. Slow cars roll, they do not slide.
    const roll = Math.max(speed, 0.6);
    const slipFront = Math.atan2(vl + arm * car.w, roll) - angle * dir;
    const slipRear = Math.atan2(vl - arm * car.w, roll);
    const sideFront = -tyreCurve(slipFront) * Math.max(sideways(maxFront, front), maxFront * 0.3);
    const sideRear = -tyreCurve(slipRear) * Math.max(sideways(maxRear, rear), maxRear * 0.3);

    const c = Math.cos(angle);
    let along = front * c + rear - sideFront * Math.sin(angle) * dir;
    // Rolling resistance only while coasting, so `topSpeed` is the real top speed under full throttle.
    if (throttle === 0 && brake === 0) along -= vf * surface.drag;
    else if (vf > top) along -= (vf - top) * surface.drag * 4;
    // Brakes stop a car, they never push it backwards.
    const next = vf + along * h;
    vf = stop > 0 && next * vf < 0 ? 0 : next;
    // Booster thrust pushes forward up to the raised top speed, whatever the pedals do.
    if (mods.thrust && vf < top) vf = Math.min(top, vf + mods.thrust * h);
    vl += (sideFront * c + sideRear) * h;
    car.w += ((sideFront * c - sideRear) * arm * h) / inertia;

    // In a slide the tail is steered to its angle: the car turns with its path plus what is missing to that angle.
    if (input.drift) {
      const path = (-steer * hold * DRIFT.grip) / Math.max(DRIFT_SPEED, speed);
      car.w += (path + DRIFT.hold * (slide - DRIFT.angle * steer) - car.w) * Math.min(1, 25 * h);
    }

    // Velocity stays in the old frame: the new heading turns the car, the tyres then pull its motion along.
    car.vx = vf * fx - vl * fy;
    car.vy = vf * fy + vl * fx;
    car.h += car.w * h;
  }
  // Keep the angle bounded so long races never lose precision.
  if (car.h > Math.PI) car.h -= 2 * Math.PI;
  else if (car.h < -Math.PI) car.h += 2 * Math.PI;
}

/** Yaw a bump adds per metre per second on the roughest ground, rad/s per tick. */
const BUMP = 0.1;

/** Uneven ground pushes a car's nose to and fro: the same bumps at the same places, felt more the faster it goes. */
export function shake(car: CarBody, rough: number): void {
  if (rough <= 0) return;
  const bump = Math.sin(car.x * 19.7 + 2.1 * Math.sin(car.y * 11.3)) * Math.sin(car.y * 23.9 + 1.7 * Math.sin(car.x * 7.9));
  car.w += BUMP * rough * bump * Math.min(6, Math.hypot(car.vx, car.vy));
}

/** Strongest braking the automatic throttle does by itself. */
const AUTO_BRAKE = 0.35;
/** The bend (m) an automatic throttle slows down for at full lock: a little wider than the tightest on the tracks, which still want the brake. */
export const AUTO_RADIUS = 2.4;

/**
 * Automatic throttle: full speed ahead, but with the wheel turned it lifts and, if far too fast, drags the brakes a little,
 * down to what the tyres hold in a bend of `AUTO_RADIUS`. It never replaces the player's brake before a bend.
 */
export function autoPedals(car: CarBody, spec: CarSpec, surface: Surface, steer: number): { readonly throttle: number; readonly brake: number } {
  const bend = Math.sqrt(spec.grip * surface.grip * AUTO_RADIUS);
  const turned = Math.min(1, Math.abs(steer));
  const top = spec.topSpeed * surface.speed;
  const wanted = top + (Math.min(bend, top) - top) * turned * turned;
  const over = car.vx * Math.cos(car.h) + car.vy * Math.sin(car.h) - wanted;
  if (over > 0.3) return { throttle: 0, brake: Math.min(AUTO_BRAKE, (over - 0.3) * 0.5) };
  return { throttle: turned < 0.05 ? 1 : Math.max(0, Math.min(1, 0.35 - over)), brake: 0 };
}

/**
 * Pushes the car out of any wall it overlaps and reflects its velocity at that wall. Returns true on contact.
 * `flow` is the driving direction there: a nose that meets a barrier is turned towards it, so nobody ends up stuck or
 * facing the wrong way after a bump.
 * Assumes the car was not overlapping before the last move of at most radius/2 (true by sub-stepping).
 */
export function collide(car: CarBody, radius: number, walls: readonly Segment[], flow?: Vec2): boolean {
  let hit = false;
  for (const s of walls) {
    const ex = s.bx - s.ax;
    const ey = s.by - s.ay;
    const len2 = ex * ex + ey * ey;
    const t = len2 > 0 ? clamp(((car.x - s.ax) * ex + (car.y - s.ay) * ey) / len2, 0, 1) : 0;
    const px = s.ax + ex * t;
    const py = s.ay + ey * t;
    let nx = car.x - px;
    let ny = car.y - py;
    const d2 = nx * nx + ny * ny;
    if (d2 >= radius * radius) continue;
    const d = Math.sqrt(d2);
    if (d > 1e-9) {
      nx /= d;
      ny /= d;
    } else {
      // Exactly on the wall line: push to the segment's left side (never happens with sub-stepping).
      const l = Math.sqrt(len2) || 1;
      nx = -ey / l;
      ny = ex / l;
    }
    car.x = px + nx * radius;
    car.y = py + ny * radius;
    const fx = Math.cos(car.h);
    const fy = Math.sin(car.h);
    const into = -(fx * nx + fy * ny);
    // Nose first: the bumper turns it along the track (without a track or on something round: along the wall).
    const way = s.round ? undefined : flow;
    if (into > 0) {
      const side = way ? fx * way[1] - fy * way[0] : fx * ny - fy * nx;
      const behind = way !== undefined && fx * way[0] + fy * way[1] < 0;
      car.h += (side < 0 ? -1 : 1) * BUMPER_TURN * into * (behind || Math.abs(side) > 0.2 ? 1 : Math.abs(side) * 5);
      car.w *= 0.8;
    }
    const vn = car.vx * nx + car.vy * ny;
    if (vn < 0) {
      const tx = car.vx - vn * nx;
      const ty = car.vy - vn * ny;
      // The harder a car presses, the more it loses along the wall: a hard hit costs a lot, a light touch hardly anything.
      const along = Math.hypot(tx, ty);
      const keep = along > 1e-9 ? Math.max(0, 1 + (WALL_FRICTION * vn * (1 + RESTITUTION)) / along) : 1;
      car.vx = tx * keep - vn * RESTITUTION * nx;
      car.vy = ty * keep - vn * RESTITUTION * ny;
    }
    hit = true;
  }
  return hit;
}

/** Things further apart in height than this pass each other, m. */
export const LAYER = 0.4;

/** Number of sub-steps so that one sub-step moves at most a quarter of the radius. */
export function substeps(car: CarBody, radius: number, dt: number): number {
  const dist = Math.hypot(car.vx, car.vy) * dt;
  return Math.max(1, Math.ceil(dist / (radius * 0.25)));
}

/** Fraction of the closing speed kept (reversed) when two cars bump. */
export const CAR_RESTITUTION = 0.3;

/**
 * Two cars that overlap are pushed apart along the line between their centres (the lighter one gives way more) and, if they approach,
 * exchange the normal part of their velocity with restitution. Mutates both; returns true on contact.
 */
export function collideCars(a: CarBody, ra: number, b: CarBody, rb: number, ma = 1, mb = 1): boolean {
  let nx = b.x - a.x;
  let ny = b.y - a.y;
  const min = ra + rb;
  const d2 = nx * nx + ny * ny;
  if (d2 >= min * min) return false;
  const d = Math.sqrt(d2);
  if (d > 1e-9) {
    nx /= d;
    ny /= d;
  } else {
    nx = 1;
    ny = 0;
  }
  // Shares of the pair's motion each car takes: the other one's part of the total mass.
  const fa = mb / (ma + mb);
  const fb = ma / (ma + mb);
  const push = min - d;
  a.x -= nx * push * fa;
  a.y -= ny * push * fa;
  b.x += nx * push * fb;
  b.y += ny * push * fb;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing > 0) {
    const j = (1 + CAR_RESTITUTION) * closing;
    a.vx -= j * fa * nx;
    a.vy -= j * fa * ny;
    b.vx += j * fb * nx;
    b.vy += j * fb * ny;
  }
  return true;
}

/** The walls that come within `reach` of a point along both axes (a few more than really do; the order stays). */
export function wallsNear(walls: readonly Segment[], x: number, y: number, reach: number): Segment[] {
  return walls.filter((s) => Math.min(s.ax, s.bx) < x + reach && Math.max(s.ax, s.bx) > x - reach && Math.min(s.ay, s.by) < y + reach && Math.max(s.ay, s.by) > y - reach);
}

/** Does the straight way from p to q lead through a wall? */
export function crosses(px: number, py: number, qx: number, qy: number, w: Segment): boolean {
  const side = (ax: number, ay: number, bx: number, by: number, x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  return side(px, py, qx, qy, w.ax, w.ay) * side(px, py, qx, qy, w.bx, w.by) < 0 && side(w.ax, w.ay, w.bx, w.by, px, py) * side(w.ax, w.ay, w.bx, w.by, qx, qy) < 0;
}

/** So far, at most, other cars push a car in one step beyond its own way, m (generous). */
const PUSHED = 0.6;

/**
 * Moves several cars together for `dt` with walls and car-to-car contact. All cars share the sub-step count of the
 * fastest, so no car moves more than a quarter of the smallest radius between checks: cars cannot pass through walls
 * or through each other. `ghost[i]` cars (in the air) skip car-to-car contact.
 */
export function moveAll(
  cars: readonly CarBody[],
  radii: readonly number[],
  walls: readonly Segment[] | ((car: number) => readonly Segment[]),
  dt: number,
  ghost: readonly boolean[] = [],
  masses: readonly number[] = [],
  flows: readonly Vec2[] = [],
  levels: readonly number[] = []
): void {
  // Only walls a car can reach in this step matter: a track has more than a thousand pieces, a dozen are near.
  const reach = cars.map((c, i) => wallsNear(typeof walls === 'function' ? walls(i) : walls, c.x, c.y, (radii[i] as number) + Math.hypot(c.vx, c.vy) * dt + PUSHED));
  const around = (i: number) => reach[i] as readonly Segment[];
  const rMin = Math.min(...radii);
  let n = 1;
  for (const c of cars) n = Math.max(n, substeps(c, rMin, dt));
  const h = dt / n;
  for (let s = 0; s < n; s++) {
    cars.forEach((c, i) => {
      c.x += c.vx * h;
      c.y += c.vy * h;
      collide(c, radii[i] as number, around(i), flows[i]);
    });
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        // A car in the air (spring) passes over the others.
        if (ghost[i] || ghost[j]) continue;
        // One road above the other.
        if (Math.abs((levels[i] ?? 0) - (levels[j] ?? 0)) > LAYER) continue;
        if (collideCars(cars[i] as CarBody, radii[i] as number, cars[j] as CarBody, radii[j] as number, masses[i], masses[j])) {
          // A push may move a car into a wall: resolve walls again for both.
          collide(cars[i] as CarBody, radii[i] as number, around(i), flows[i]);
          collide(cars[j] as CarBody, radii[j] as number, around(j), flows[j]);
        }
      }
    }
  }
}

/**
 * Does the motion p→q cross gate segment s (drawn from the left wall to the right wall) in the driving direction?
 * Points behind a gate lie on the negative side of the gate's direction vector, points ahead on the positive side.
 */
export function crossesForward(px: number, py: number, qx: number, qy: number, s: Segment): boolean {
  const ex = s.bx - s.ax;
  const ey = s.by - s.ay;
  const sideP = ex * (py - s.ay) - ey * (px - s.ax);
  const sideQ = ex * (qy - s.ay) - ey * (qx - s.ax);
  if (!(sideP < 0 && sideQ >= 0)) return false;
  const dx = qx - px;
  const dy = qy - py;
  const den = dx * ey - dy * ex;
  if (den === 0) return false;
  // Parameter along the gate where the motion line meets it.
  const b = ((s.ax - px) * dy - (s.ay - py) * dx) / den;
  return b >= 0 && b <= 1;
}
