/** Touching the ground and solid things (pure): rolling, landing, glancing off, crashing. */
import { add, attitude, axesOf, bankOf, clamp, dot, headingOf, length, pitchOf, scale, type Vec3 } from './math';
import type { Body, Surfaces } from './physics';
import { deckAt, floorAt, hillAt, nearest, overWater, type PlaceDef } from './place';
import type { PlaneSpec } from './planes';

/** Height of the aircraft's middle above the ground when it stands on its wheels, m. */
export const GEAR = 0.2;
/** The same when it lies on its belly, with the gear up. */
export const BELLY = 0.12;
/** Thickness of wings and fuselage for contact, m. */
export const SKIN = 0.07;
/** Hardest touch without a crash, speed towards the surface, m/s: things and ground. */
export const SOFT_TOUCH = 2;
export const SOFT_LANDING = 3;

export interface Touch {
  readonly body: Body;
  readonly ground: boolean;
  readonly crash: 'thing' | 'ground' | 'water' | null;
}

/** Points round the edge of a rotor. */
const RIM = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)] as const);
/** Points along fuselage and wing that can touch something, relative to the middle. */
export function hullPoints(s: PlaneSpec, b: Pick<Body, 'q'>): Vec3[] {
  const { f, l, u } = axesOf(b.q);
  if (s.rotor) {
    const rim = s.rotor.discs.flatMap(([x, z, r]) => RIM.map(([c, n]): Vec3 => add(add(scale(f, x + c * r), l, n * r), u, z)));
    return [scale(f, s.long * 0.42), scale(f, -s.long * 0.5), [0, 0, 0], ...rim];
  }
  const w = s.span / 2;
  return [scale(f, s.long * 0.45), scale(f, -s.long * 0.5), scale(l, w), scale(l, -w), scale(l, w / 2), scale(l, -w / 2), [0, 0, 0]];
}

/** `z`: on a hill its top counts, not the ground below. */
function slopeAt(place: PlaceDef, x: number, y: number, z?: number): Vec3 {
  const e = 0.4;
  const [dx, dy] = [(floorAt(place, x + e, y, z) - floorAt(place, x - e, y, z)) / (2 * e), (floorAt(place, x, y + e, z) - floorAt(place, x, y - e, z)) / (2 * e)];
  const n = Math.sqrt(dx * dx + dy * dy + 1);
  return [-dx / n, -dy / n, 1 / n];
}

export function touch(s: PlaneSpec, body: Body, c: Surfaces, place: PlaceDef, dt: number, seconds = 0, wheels = 1): Touch {
  let b = body;
  for (const o of hullPoints(s, b)) {
    const p = add(b.p, o);
    const hit = nearest(place, p, seconds);
    if (!hit || hit.d >= SKIN || hit.top) continue;
    // The top of a deck is ground: rolling and hard landings are judged below.
    const deck = deckAt(place, p[0], p[1], b.p[2]);
    if (deck !== null && Math.abs(hit.d - (p[2] - deck)) < 0.01) continue;
    const n = hit.normal();
    const into = -dot(b.v, n);
    if (into > SOFT_TOUCH) return { body: b, ground: false, crash: 'thing' };
    b = { ...b, p: add(b.p, n, SKIN - hit.d), v: into > 0 ? add(b.v, n, into * 1.3) : b.v };
  }
  const floor = floorAt(place, ...b.p);
  // Floats ride on water; everything else sinks in.
  const wet = overWater(place, ...b.p);
  const axes = axesOf(b.q);
  const foot = s.gear && !wet ? BELLY + (GEAR - BELLY) * wheels : (s.stands ?? GEAR);
  const n: Vec3 = deckAt(place, ...b.p) === floor ? [0, 0, 1] : slopeAt(place, b.p[0], b.p[1], hillAt(place, ...b.p) === floor ? floor + 2 : undefined);
  // Standing on its tail.
  if (s.hover === 'tail' && axes.f[2] > 0.8) {
    const tail = s.long * 0.5 * axes.f[2];
    if (b.p[2] > floor + tail) return { body: b, ground: false, crash: null };
    if (wet || -b.v[2] > SOFT_LANDING || Math.hypot(b.v[0], b.v[1]) > SOFT_LANDING) return { body: b, ground: false, crash: wet ? 'water' : 'ground' };
    const ease = Math.exp(-8 * dt);
    return { body: { ...b, p: [b.p[0], b.p[1], floor + tail], v: [b.v[0] * ease, b.v[1] * ease, Math.max(0, b.v[2])] }, ground: true, crash: null };
  }
  if (b.p[2] > floor + foot) {
    // In the air a wing tip or the nose may still scrape along.
    const deep = Math.min(...hullPoints(s, b).map((o) => b.p[2] + o[2] - floorAt(place, b.p[0] + o[0], b.p[1] + o[1], b.p[2])));
    if (deep >= 0) return { body: b, ground: false, crash: null };
    if (wet && !s.floats) return { body: b, ground: false, crash: 'water' };
    // A hillside is not climbed by sliding up on it.
    if (place.rock && -dot(b.v, slopeAt(place, b.p[0], b.p[1], hillAt(place, ...b.p) === null ? undefined : 999)) > SOFT_LANDING) return { body: b, ground: false, crash: 'ground' };
    if (axes.u[2] < 0.8 || axes.f[2] < -0.4) return { body: b, ground: false, crash: wet ? 'water' : 'ground' };
    return { body: { ...b, p: [b.p[0], b.p[1], b.p[2] - deep] }, ground: false, crash: null };
  }
  if (wet && !s.floats) return { body: b, ground: false, crash: 'water' };
  const into = -dot(b.v, n);
  if (into > SOFT_LANDING || dot(axes.u, n) < 0.75 || dot(axes.f, n) < -0.4) return { body: b, ground: false, crash: wet ? 'water' : 'ground' };
  if (s.rotor) {
    // It stands where it came down, and turns on the spot only with lift.
    const ease = Math.exp(-(wet ? 1.2 : 7) * dt);
    const lifted = add(b.v, n, Math.max(0, into));
    return { body: { p: [b.p[0], b.p[1], floor + foot], v: [lifted[0] * ease, lifted[1] * ease, Math.max(0, lifted[2])], q: attitude(headingOf(axes), pitchOf(axes) * ease, bankOf(axes) * ease), w: [0, 0, b.w[2] * ease] }, ground: true, crash: null };
  }
  // On its wheels: level, no sliding sideways, the tail wheel steers.
  const speed = length(b.v);
  const steer = clamp(c.roll + c.yaw, -1, 1) * 1.6 * Math.min(1, speed / 2);
  const h = headingOf(axes) - steer * dt;
  const ease = Math.exp(-8 * dt);
  const rise = Math.asin(clamp(-(n[0] * Math.cos(h) + n[1] * Math.sin(h)), -1, 1));
  const pitch = rise + Math.max(0, pitchOf(axes) - rise);
  const v = add(b.v, n, Math.max(0, into));
  const along = v[0] * Math.cos(h) + v[1] * Math.sin(h);
  // Water brakes a fast float more than a slow one; on land floats scrape.
  const legs = s.gear ? wheels : 0;
  const rub = wet ? 0.6 + 0.22 * Math.abs(along) + 2 * legs : s.floats ? 3.4 : 2.2;
  // On its belly it slides to a stop, whatever the motor does. Wheels in the water hold it back.
  const slow = (s.gear && !wet && wheels < 0.5 ? 7 : c.throttle > 0.05 ? 0.5 + (wet ? 2 * legs : 0) : rub) * dt;
  const rolling = Math.sign(along) * Math.max(0, Math.abs(along) - slow);
  return {
    body: { p: [b.p[0], b.p[1], floor + foot], v: [Math.cos(h) * rolling, Math.sin(h) * rolling, Math.max(0, v[2])], q: attitude(h, pitch, bankOf(axes) * ease), w: [0, b.w[1], 0] },
    ground: true,
    crash: null
  };
}
