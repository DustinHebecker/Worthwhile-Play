/**
 * Test helper: how long can a player see a thing in the way before the car is there? A lap is driven without anything that moves; the
 * picture's camera follows the car as in the game; then every moving thing is sent across it at many moments of its round.
 */
import { DoubleSide, MeshBasicMaterial, type Mesh } from 'three';
import { Batch } from '@wp/scene3d/batch';
import { SKILLS } from '../src/ai';
import type { Environment } from '../src/environments';
import { CLEARANCE, fieldOf, GAZE, gazeOf, roadUnder, viewOf } from '../src/gfx/camera';
import { addMakeshift } from '../src/gfx/makeshift';
import { addProps } from '../src/gfx/props';
import { addLand } from '../src/gfx/terrain';
import { grounded } from '../src/land';
import { whereIs } from '../src/mishap';
import { moverAt, moverOn } from '../src/movers';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, newRace, startCountdown, step, trackById } from '../src/rules';
import { trackOn, windowOf } from '../src/track';
import { reference } from './drive';

type V3 = readonly [number, number, number];

/** What stands in the way of a look: triangles in upright columns of half a metre. */
export class Blinds {
  private readonly cells = new Map<number, number[]>();
  private readonly tris: number[] = [];
  private static key = (i: number, j: number) => (i + 500) * 4096 + j + 500;

  constructor(meshes: readonly Mesh[]) {
    for (const m of meshes) {
      const p = m.geometry.getAttribute('position').array;
      const idx = m.geometry.getIndex()?.array;
      const n = idx ? idx.length : p.length / 3;
      for (let k = 0; k + 2 < n; k += 3) {
        const v = [0, 1, 2].map((d) => (idx ? (idx[k + d] as number) : k + d) * 3);
        const id = this.tris.length;
        // Kept as x, y (left), z (up), like the rules.
        for (const o of v) this.tris.push(p[o] as number, -(p[o + 2] as number), p[o + 1] as number);
        const [xs, ys] = [0, 1].map((d) => [0, 3, 6].map((o) => this.tris[id + o + d] as number)) as [number[], number[]];
        for (let i = Math.floor(Math.min(...xs) * 2); i <= Math.floor(Math.max(...xs) * 2); i++)
          for (let j = Math.floor(Math.min(...ys) * 2); j <= Math.floor(Math.max(...ys) * 2); j++) {
            const key = Blinds.key(i, j);
            const list = this.cells.get(key);
            if (list) list.push(id);
            else this.cells.set(key, [id]);
          }
      }
    }
  }

  /** Is there anything between two points? */
  between(a: V3, b: V3): boolean {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const steps = Math.ceil(Math.hypot(d[0], d[1]) * 8) + 1;
    let last = NaN;
    const seen = new Set<number>();
    for (let s = 0; s <= steps; s++) {
      const key = Blinds.key(Math.floor((a[0] + (d[0] * s) / steps) * 2), Math.floor((a[1] + (d[1] * s) / steps) * 2));
      if (key === last) continue;
      last = key;
      for (const id of this.cells.get(key) ?? []) {
        if (seen.has(id)) continue;
        seen.add(id);
        if (this.hit(id, a, d)) return true;
      }
    }
    return false;
  }

  private hit(id: number, a: V3, d: V3): boolean {
    const t = (k: number) => this.tris[id + k] as number;
    const [e1x, e1y, e1z] = [t(3) - t(0), t(4) - t(1), t(5) - t(2)];
    const [e2x, e2y, e2z] = [t(6) - t(0), t(7) - t(1), t(8) - t(2)];
    const [px, py, pz] = [d[1] * e2z - d[2] * e2y, d[2] * e2x - d[0] * e2z, d[0] * e2y - d[1] * e2x];
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-9) return false;
    const [sx, sy, sz] = [a[0] - t(0), a[1] - t(1), a[2] - t(2)];
    const u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) return false;
    const [qx, qy, qz] = [sy * e1z - sz * e1y, sz * e1x - sx * e1z, sx * e1y - sy * e1x];
    const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (v < 0 || u + v > 1) return false;
    const w = (e2x * qx + e2y * qy + e2z * qz) / det;
    return w > 0 && w < 1;
  }
}

/** Everything in a place that hides something, without what stands in the way itself: what is always there, and what turns to glass over the car. */
export interface Place {
  readonly solid: Blinds;
  readonly glass: readonly Blinds[];
}
export function blindsOf(env: Environment): Place {
  const track = trackById(env.tracks[0]!.id);
  const paint = new MeshBasicMaterial({ side: DoubleSide });
  const main = new Batch();
  const covers: Batch[] = [];
  addProps(main, grounded(track.ground, env.props));
  // Hills hide things, too.
  if (track.ground) addLand(() => main, env, track, 0.75, false);
  addMakeshift(main, { ...env, makeshift: { ...env.makeshift!, obstacles: [] } }, track, false, () => {
    covers.push(new Batch());
    return covers[covers.length - 1]!;
  }, new Batch());
  const blinds = (b: Batch) => new Blinds(b.meshes(() => paint).children as Mesh[]);
  return { solid: blinds(main), glass: covers.map(blinds) };
}
/** What of a place hides anything in a moment: a cover that lies before the car or the road right ahead of it is glass then. */
const hiding = new WeakMap<Frame, readonly Blinds[]>();
function hidingIn(f: Frame, { solid, glass }: Place): readonly Blinds[] {
  let list = hiding.get(f);
  if (!list) {
    const spots = [0, 1.2].map((d): V3 => [f.x + Math.cos(f.h) * d, f.y + Math.sin(f.h) * d, f.level + 0.1]);
    list = [solid, ...glass.filter((g) => !spots.some((p) => g.between(f.eye, p)))];
    hiding.set(f, list);
  }
  return list;
}

interface Frame {
  readonly tick: number;
  readonly x: number;
  readonly y: number;
  readonly h: number;
  readonly v: number;
  readonly level: number;
  /** On the ground of the road (not in the air over a gap)? */
  readonly down: boolean;
  readonly eye: V3;
  /** Where the camera looks, a unit vector, and half its field of view upright. */
  readonly look: V3;
  readonly half: number;
}

/** The second lap of the reference driver, `way` taken where there is one, and what the camera does. */
export function lapOf(id: string, view: 'chase' | 'high', aspect: number, way?: number, skill: keyof typeof SKILLS = 'hard'): Frame[] {
  const track = trackById(id) as unknown as { movers: readonly unknown[] };
  const { movers } = track;
  track.movers = [];
  const v = viewOf(view, aspect < 0.9, false);
  const frames: Frame[] = [];
  let r = startCountdown(newRace({ seed: 1, mode: 'time', laps: 3, track: id }));
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  let gaze = r.cars[0]!.h;
  let cam: [number, number, number] | undefined;
  let look = 0;
  for (let k = 0; k < 60 * 150 && r.phase === 'running' && r.cars[0]!.lap < 3; k++) {
    r = step(r, reference(r, SKILLS[skill], way));
    const c = r.cars[0]!;
    const t = trackOn(trackById(id), c.way);
    const part = windowOf(t, c.nextGate);
    const { level, place } = whereIs(t, c.x, c.y, part);
    const speed = Math.hypot(c.vx, c.vy);
    const towards = gazeOf(t, c.x, c.y, c.h, speed, part);
    gaze += Math.atan2(Math.sin(towards - gaze), Math.cos(towards - gaze)) * (1 - Math.exp(-GAZE / 60));
    const f = 1 - Math.exp(-v.follow / 60);
    const [bx, by] = [c.x - Math.cos(gaze) * v.back, c.y - Math.sin(gaze) * v.back];
    if (!cam) {
      cam = [bx, by, level + v.up];
      look = level;
    } else {
      const up = roadUnder(t, cam[0], cam[1], part, level) + v.up;
      cam = [cam[0] + (bx - cam[0]) * f, cam[1] + (by - cam[1]) * f, cam[2] + (up - cam[2]) * f];
      cam[2] = Math.max(cam[2], roadUnder(t, cam[0], cam[1], part, level) + CLEARANCE);
      look += (level - look) * f;
    }
    if (c.lap < 1) continue;
    const d = [c.x + Math.cos(gaze) * v.ahead - cam[0], c.y + Math.sin(gaze) * v.ahead - cam[1], look - cam[2]];
    const long = Math.hypot(...d);
    frames.push({ tick: k, x: c.x, y: c.y, h: c.h, v: speed, level, down: place === 'road' && c.boost.z < 0.2, eye: cam, look: [d[0]! / long, d[1]! / long, d[2]! / long], half: (fieldOf(aspect, Math.min(10, speed * 1.3)) * Math.PI) / 360 });
  }
  track.movers = movers;
  return frames;
}

/** Is a thing (its foot, how wide it is) in the picture of the given shape (width : height), and nothing before it? */
export function sees(f: Frame, place: Place, x: number, y: number, z: number, radius: number, aspect: number): boolean {
  const [dx, dy] = [x - f.eye[0], y - f.eye[1]];
  const far = Math.hypot(dx, dy) || 1;
  const flat = Math.hypot(f.look[0], f.look[1]);
  const right: V3 = [f.look[1] / flat, -f.look[0] / flat, 0];
  const up: V3 = [right[1] * f.look[2] - 0 * f.look[1], 0 * f.look[0] - right[0] * f.look[2], right[0] * f.look[1] - right[1] * f.look[0]];
  const blinds = hidingIn(f, place);
  let n = 0;
  for (const side of [-0.7, 0, 0.7])
    for (const h of [0.12, 0.34]) {
      const p: V3 = [x - (dy / far) * radius * side, y + (dx / far) * radius * side, z + h];
      const d = [p[0] - f.eye[0], p[1] - f.eye[1], p[2] - f.eye[2]] as const;
      const deep = d[0] * f.look[0] + d[1] * f.look[1] + d[2] * f.look[2];
      const [u, w] = [d[0] * right[0] + d[1] * right[1], d[0] * up[0] + d[1] * up[1] + d[2] * up[2]];
      const tan = Math.tan(f.half);
      // The outermost bit of a picture does not catch the eye.
      if (deep <= 0 || Math.abs(w) > deep * tan * 0.97 || Math.abs(u) > deep * tan * aspect * 0.97) continue;
      // The thing itself does not hide it.
      const short = Math.max(0, 1 - 0.1 / Math.hypot(...d));
      const to: V3 = [f.eye[0] + d[0] * short, f.eye[1] + d[1] * short, f.eye[2] + d[2] * short];
      if (!blinds.some((b) => b.between(f.eye, to))) n++;
    }
  return n >= 2;
}

interface Thing {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
}

export interface Meeting {
  readonly what: string;
  /** Seconds from when it can be seen (without a break) until the car would be there. */
  readonly sight: number;
  readonly x: number;
  readonly y: number;
  readonly speed: number;
  /** The moment of its round a moving thing was in at the start, ticks. */
  readonly shift: number;
}

/** Room for a car beside a thing before it matters, m. */
const NEAR = 0.45;
/** So far beside its line a thing on the road still matters, m. */
const ROAD = 1;
/** So long a thing must be seen to be noticed, and so long after it is lost from sight it is as good as new, ticks. */
const PLAIN = 15;
const LOST = 48;
/** Longer than this nobody needs, s. */
const ENOUGH = 3;

/** Every thing in the way on a lap, with the shortest time a player has to see it coming. */
export function meetings(env: Environment, frames: readonly Frame[], place: Place, aspect: number, way?: number, phases = 24): Meeting[] {
  const track = trackById(env.tracks[0]!.id);
  const roads = [trackOn(track, way)];
  const found = new Map<string, Meeting>();
  const onRoad = (o: Thing): boolean =>
    roads.some((t) => t.centre.some((c, i) => Math.hypot(c[0] - o.x, c[1] - o.y) < (t.half[i] as number) + o.radius - 0.2 && Math.abs((t.height[i] as number) - o.z) < 0.6));
  const meet = (what: string, at: (tick: number) => Thing, all: (tick: number) => readonly Thing[] = (tick) => [at(tick)], shift = 0): void => {
    let last = -1e9;
    // What stands behind the start is met once more a lap later.
    for (let k = ENOUGH * 60; k < frames.length; k++) {
      const f = frames[k]!;
      if (!f.down) continue;
      const o = at(f.tick);
      const [dx, dy] = [o.x - f.x, o.y - f.y];
      const [ahead, aside] = [dx * Math.cos(f.h) + dy * Math.sin(f.h), Math.abs(dy * Math.cos(f.h) - dx * Math.sin(f.h))];
      // Right before the car, or beside its line on the same road: a player may drive there.
      if (ahead < 0 || ahead > o.radius + NEAR || aside > ROAD + o.radius) continue;
      if (o.z > f.level + 0.45 || f.level > o.z + 0.9) continue;
      if (aside > o.radius + NEAR && !onRoad(o)) continue;
      const again = f.tick - last < 60;
      last = f.tick;
      if (again) continue;
      // From when it is plain to see: a quarter of a second without a break. Once seen it may pass behind a post for a moment.
      let first = k;
      let run = 0;
      let gap = 0;
      for (let j = k - 1; j >= 0 && f.tick - frames[j]!.tick <= ENOUGH * 60 && gap < LOST / 3; j -= 3) {
        if (all(frames[j]!.tick).some((p) => sees(frames[j]!, place, p.x, p.y, p.z, p.radius, aspect))) {
          if (++run * 3 >= PLAIN) [first, gap] = [j, 0];
        } else [run, gap] = [0, gap + 1];
      }
      const sight = (f.tick - frames[first]!.tick) / 60;
      const was = found.get(what);
      if (!was || sight < was.sight) found.set(what, { what, sight, x: f.x, y: f.y, speed: f.v, shift });
    }
  };
  const seen: { x: number; y: number }[] = [];
  for (const t of roads)
    for (const o of t.obstacles) {
      if (seen.some((p) => Math.hypot(p.x - o.x, p.y - o.y) < 0.05)) continue;
      seen.push(o);
      meet(`obstacle ${o.x.toFixed(1)},${o.y.toFixed(1)}`, () => ({ x: o.x, y: o.y, z: t.height[o.sample] as number, radius: o.radius }));
    }
  track.movers.forEach((def, i) => {
    if (def.soft) return;
    for (let p = 0; p < phases; p++) {
      const shift = (p * def.period) / phases;
      // What comes down in a beat always stands in the same place: that is what one has to see.
      const all = (tick: number) => moverOn(track, def, tick + shift).map((o) => (def.press ? { ...o, z: o.z - (moverAt(def, tick + shift)[0]!.z - (def.z ?? 0)) } : o));
      def.parts.forEach((_, j) => meet(`mover ${i}`, (tick) => all(tick)[j]!, all, shift));
    }
  });
  return [...found.values()];
}
