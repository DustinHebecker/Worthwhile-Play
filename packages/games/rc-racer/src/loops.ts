/**
 * Loopings (pure). The road is a height field, so a car inside a loop is not on it: it rides a screw, once round and one lane to
 * the left, and comes out where it went in, beside its own lane. A launcher at the foot gives every car the speed it needs (toy
 * loops have one): nobody falls out or gets stuck, and whoever comes in faster is round sooner.
 */
import { besideAt, divider, LANES, type CompiledTrack, type Vec2, type Window } from './track';

/** A car's ride through loop `k` of its track: the angle it has come round, its speed at the foot, how far left of the lane's middle it is. */
export interface LoopRide {
  readonly k: number;
  readonly a: number;
  readonly v: number;
  readonly o: number;
}

const GRAVITY = 9.81;
/** Speed at the foot that carries a car over the top with some to spare, m/s. */
export const launch = (radius: number): number => Math.sqrt(5.6 * GRAVITY * radius);

/** Samples from the foot of loop `k` to a sample, negative before it. */
export function fromLoop(track: Pick<CompiledTrack, 'centre' | 'loops'>, k: number, sample: number): number {
  const m = track.centre.length;
  const d = (((sample - (track.loops[k] as CompiledTrack['loops'][number]).sample) % m) + m) % m;
  return d > m / 2 ? d - m : d;
}

/** The blind end of the lane in, behind the foot: only somebody who leapt over the way in comes down there. */
export function inBlindEnd(track: CompiledTrack, i: number, off: number): boolean {
  return track.loops.some((_, k) => {
    const d = fromLoop(track, k, i);
    return d >= 1 && d < LANES && off < divider(d, track.half[i] as number);
  });
}

/** Where a car can be set down near a loop: with a run-up before it, never at its foot. */
export function clearOfLoops(track: CompiledTrack, i: number): number {
  const k = track.loops.findIndex((_, j) => Math.abs(fromLoop(track, j, i)) <= 15);
  const m = track.centre.length;
  return k < 0 ? i : ((track.loops[k] as CompiledTrack['loops'][number]).sample - LANES - 4 + m) % m;
}

/** Is this where a car is set down to take its run-up for a loop? */
export const atRunUp = (track: CompiledTrack, i: number): boolean => track.loops.some((_, k) => fromLoop(track, k, i) === -LANES - 4);

/** Is the way of the car at the foot of a loop, on the lane in? Then its ride begins. */
export function enters(track: CompiledTrack, car: { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number }, from: Vec2, radius: number, part?: Window): LoopRide | undefined {
  for (const [k, l] of track.loops.entries()) {
    const [px, py] = [from[0] - l.x, from[1] - l.y];
    const [qx, qy] = [car.x - l.x, car.y - l.y];
    if (!(px * l.dir[0] + py * l.dir[1] < 0 && qx * l.dir[0] + qy * l.dir[1] >= 0)) continue;
    const off = -qx * l.dir[1] + qy * l.dir[0];
    if (off >= 0 || off < -l.lane || Math.abs(fromLoop(track, k, besideAt(track, car.x, car.y, part).i)) > 3) continue;
    const room = l.lane / 2 - radius;
    return { k, a: 1e-3, v: Math.max(launch(l.radius), car.vx * l.dir[0] + car.vy * l.dir[1]), o: Math.max(-room, Math.min(room, off + l.lane / 2)) };
  }
  return undefined;
}

export interface LoopSpot {
  readonly x: number;
  readonly y: number;
  /** Height above the road at the foot, m. */
  readonly z: number;
  /** Nose up by this angle, 0 … 2π, and the heading it had at the foot. */
  readonly pitch: number;
  readonly h: number;
  /** Speed along the loop, m/s. */
  readonly speed: number;
}

/** Where a car is in its ride. */
export function loopSpot(track: CompiledTrack, { k, a, v, o }: LoopRide): LoopSpot {
  const l = track.loops[k] as CompiledTrack['loops'][number];
  const ahead = l.radius * Math.sin(a);
  const left = -l.lane / 2 + (l.lane * a) / (2 * Math.PI) + o;
  const z = l.radius * (1 - Math.cos(a));
  // Never slower than half of what gravity asks for at the top: the launcher sees to more, a broken save does not stop the race.
  const speed = Math.sqrt(Math.max((GRAVITY * l.radius) / 4, v * v - 2 * GRAVITY * z));
  return { x: l.x + l.dir[0] * ahead - l.dir[1] * left, y: l.y + l.dir[1] * ahead + l.dir[0] * left, z, pitch: a, h: Math.atan2(l.dir[1], l.dir[0]), speed };
}

/** The ride a moment later; undefined once it is round. */
export function rideOn(track: CompiledTrack, ride: LoopRide, dt: number): LoopRide | undefined {
  const a = ride.a + (loopSpot(track, ride).speed / (track.loops[ride.k] as CompiledTrack['loops'][number]).radius) * dt;
  return a >= 2 * Math.PI ? undefined : { ...ride, a };
}

/** Is this a ride that can be on this track? */
export function validRide(value: unknown, track: CompiledTrack): value is LoopRide {
  if (typeof value !== 'object' || value === null) return false;
  const { k, a, v, o } = value as Record<string, unknown>;
  const within = (n: unknown, lo: number, hi: number): boolean => typeof n === 'number' && n >= lo && n <= hi;
  return Number.isInteger(k) && within(k, 0, track.loops.length - 1) && within(a, 0, 2 * Math.PI) && within(v, 0, 100) && within(o, -2, 2);
}

/** What the picture needs of a ride: how high and how far round, and the loop itself. */
export interface LoopPose {
  readonly z: number;
  readonly pitch: number;
  readonly foot: Vec2;
  readonly radius: number;
}
export function loopPose(track: CompiledTrack, ride: LoopRide): LoopPose {
  const l = track.loops[ride.k] as CompiledTrack['loops'][number];
  const { z, pitch } = loopSpot(track, ride);
  return { z, pitch, foot: [l.x, l.y], radius: l.radius };
}
