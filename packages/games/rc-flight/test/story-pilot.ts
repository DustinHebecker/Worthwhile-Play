/** Somebody who fulfils missions with the same sticks and buttons as a player. For tests only. */
import { add, length, sub, wrapAngle, type Vec3 } from '../src/math';
import { missionOf, type MissionId, type Step, type Zone } from '../src/missions';
import { NO_STICKS, START_LEVER } from '../src/physics';
import { flyTo, steer } from '../src/pilot';
import { clearance, floorAt, overWater, type PlaceDef } from '../src/place';
import { planeOf, type PlaneId } from '../src/planes';
import { aheadOf } from '../src/rotor';
import { deviceOf, launch, loadButton, newFlight, ropeButton, siteOf, specOf, step, switched, withLoad, withRope, type FlightState } from '../src/rules';
import { goalAt, standsIn, stepOf } from '../src/story';
import { isPod } from '../src/cargo';
import { calmOver, hold } from './hoist';

const wings = (s: FlightState): boolean => !planeOf(s.plane).rotor;
const now = (s: FlightState): Step | null => (s.story && s.phase !== 'finished' ? stepOf(s.story) : null);
/** Straight on towards a point, until something is so. */
const go = (s: FlightState, aim: (s: FlightState) => Vec3, seconds: number, until: (s: FlightState) => boolean): FlightState => {
  for (let i = 0; i < seconds * 60 && s.phase !== 'finished' && !until(s); i++) s = step(s, flyTo(specOf(s), s.body, aim(s)));
  return s;
};
const off = (s: FlightState, p: Vec3): number => Math.hypot(s.body.p[0] - p[0], s.body.p[1] - p[1]);
const tops = new WeakMap<PlaceDef, Map<string, number>>();
/** Height of the lowest way over everything that stands near a point. */
function topAt(place: PlaceDef, x: number, y: number): number {
  const [a, b] = [Math.round(x / 4) * 4, Math.round(y / 4) * 4];
  const known = tops.get(place) ?? new Map<string, number>();
  tops.set(place, known);
  const key = `${a},${b}`;
  let top = known.get(key);
  if (top === undefined) {
    const floor = floorAt(place, a, b);
    top = floor + 60;
    while (top > floor + 4 && clearance(place, [a, b, top - 2]) > 3.5) top -= 2;
    known.set(key, top);
  }
  return top;
}
/** The height to fly at, so that it goes over everything ahead: on the way to a point, and where the aircraft is heading just now. */
const above = (s: FlightState, p: Vec3, up: number): Vec3 => {
  const [x, y] = [p[0] - s.body.p[0], p[1] - s.body.p[1]];
  const far = Math.hypot(x, y);
  const ways = [[x / (far || 1), y / (far || 1), Math.min(far, wings(s) ? 75 : 35)], [s.body.v[0], s.body.v[1], wings(s) ? 3.5 : 2]] as const;
  let top = p[2] + up;
  for (const [a, b, long] of ways) for (let d = 0; d <= 1; d += 1 / 16) for (const aside of [-4, 0, 4]) top = Math.max(top, topAt(siteOf(s), s.body.p[0] + a * long * d - Math.sign(b) * aside, s.body.p[1] + b * long * d + Math.sign(a) * aside) + 2);
  // Climbs at once, not evenly over the whole way.
  const low = top - s.body.p[2];
  const near = low < 1 ? 1 : wings(s) ? Math.min(1, 25 / (far || 1)) : low > 3 ? 0 : Math.min(1, 8 / (far || 1));
  return [s.body.p[0] + x * near, s.body.p[1] + y * near, top];
};
/** Below a roof or a rock the way leads round things and through doors. */
const INSIDE: readonly MissionId[] = ['cavern', 'seeds'];
const CELL = 2.5;
/** A way through the air from one point to another that keeps clear of everything (A* on a coarse grid). */
function wayTo(place: PlaceDef, from: Vec3, to: Vec3, room = 1.7): Vec3[] {
  type Node = { readonly c: readonly [number, number, number]; readonly cost: number; readonly rank: number; readonly by: Node | null };
  const at = (c: readonly [number, number, number]): Vec3 => [from[0] + c[0] * CELL, from[1] + c[1] * CELL, from[2] + c[2] * CELL];
  const end = ([0, 1, 2] as const).map((k) => Math.round((to[k] - from[k]) / CELL)) as unknown as readonly [number, number, number];
  const left = (c: readonly [number, number, number]) => Math.hypot(c[0] - end[0], c[1] - end[1], c[2] - end[2]);
  const seen = new Set<string>(['0,0,0']);
  const open: Node[] = [{ c: [0, 0, 0], cost: 0, rank: left([0, 0, 0]), by: null }];
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i]!.rank < open[best]!.rank) best = i;
    const n = open.splice(best, 1)[0]!;
    if (left(n.c) < 1.1) {
      const out: Vec3[] = [to];
      for (let m: Node | null = n; m; m = m.by) out.unshift(at(m.c));
      return out.slice(1);
    }
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 0], [1, -1, 0], [-1, 1, 0], [-1, -1, 0]] as const) {
      const c = [n.c[0] + d[0], n.c[1] + d[1], n.c[2] + d[2]] as const;
      const key = c.join();
      if (seen.has(key)) continue;
      seen.add(key);
      const p = at(c);
      if (p[2] > place.ceiling - 20 || clearance(place, p) < room || p[2] - floorAt(place, ...p) < room) continue;
      const cost = n.cost + Math.hypot(...d);
      open.push({ c, cost, rank: cost + 1.3 * left(c), by: n });
    }
  }
  return [to];
}
/** Hovers over a point, having come over everything on the way. */
const overTo = (s: FlightState, p: Vec3, up: number, seconds = 90): FlightState => {
  if (INSIDE.includes(s.story!.id)) {
    const end: Vec3 = [p[0], p[1], p[2] + Math.min(up, 4)];
    for (const q of wayTo(siteOf(s), s.body.p, end)) s = hold(s, q, 20, (x) => length(sub(x.body.p, q)) < 1.4);
    return hold(s, end, 20, calmOver(p));
  }
  const at: Vec3 = [p[0], p[1], Math.max(p[2] + up, topAt(siteOf(s), p[0], p[1]))];
  s = go(s, (q) => above(q, p, up), seconds, (q) => off(q, p) < 12);
  return hold(s, at, 40, calmOver(p));
};

/** An aeroplane drops its load so that it comes down in the zone, and circles until it has. */
function dropOver(s: FlightState, z: Zone, item: number): FlightState {
  const before = s.story!.step;
  const going = (q: FlightState): boolean => q.story!.step !== before;
  for (let round = 0; round < 5 && !going(s) && s.phase !== 'finished'; round++) {
    s = go(s, (q) => above(q, z.p, 20), 60, (q) => off(q, z.p) < 7 || going(q));
    if (loadButton(s) === 'release') s = withLoad(s);
    // On and round again while it sinks.
    s = go(s, (q) => above(q, add(z.p, [Math.cos(q.tick / 180) * 40, Math.sin(q.tick / 180) * 40, 0]), 24), 16, (q) => going(q) || q.hoist.held === item);
    if (!standsIn(s.items[item]!, z)) s = go(s, (q) => above(q, add(z.p, [50, 30, 0]), 26), 12, (q) => off(q, z.p) > 45);
  }
  return s;
}
const winch = (s: FlightState): boolean => ropeButton(s) !== null;
function setDown(s: FlightState, z: Zone): FlightState {
  const tall = 0.9;
  s = overTo(s, z.p, 11);
  if (ropeButton(s) === 'down') s = withRope(s);
  const before = s.story!.step;
  s = hold(s, [z.p[0], z.p[1], z.p[2] + (winch(s) ? 5.05 + tall * 0.5 : 0.15)], 16, (q) => q.ground);
  s = withLoad(s);
  return hold(s, [z.p[0], z.p[1], z.p[2] + 10], 3, (q) => q.story!.step !== before && q.body.p[2] > z.p[2] + 6);
}
function fetch(s: FlightState, i: number): FlightState {
  const { p } = s.items[i]!;
  s = overTo(s, p, 11);
  if (ropeButton(s) === 'down') s = withRope(s);
  s = hold(s, [p[0], p[1], p[2] + (winch(s) ? 5.5 : 0.5)], 25, (q) => loadButton(q) === 'take');
  return loadButton(s) === 'take' ? withLoad(s) : s;
}
function film(s: FlightState, st: Extract<Step, { do: 'film' }>): FlightState {
  const place = siteOf(s);
  const at = goalAt(place, st.goal, s.clock) ?? st.zone.p;
  const spot: Vec3 = [st.zone.p[0], st.zone.p[1], Math.max(floorAt(place, ...st.zone.p) + 7, Math.min(at[2], st.zone.p[2] + 18))];
  s = hold(overTo(s, spot, 0), spot, 15, calmOver(spot));
  const before = s.story!.step;
  for (let i = 0; i < 60 * 60 && s.phase !== 'finished' && s.story!.step === before; i++) {
    const goal = goalAt(place, st.goal, s.clock) ?? at;
    const [x, y] = aheadOf(s.body);
    const turn = wrapAngle(Math.atan2(goal[1] - s.body.p[1], goal[0] - s.body.p[0]) - Math.atan2(y, x));
    const up = spot[2] - s.body.p[2];
    s = step(s, { roll: 0, pitch: 0, yaw: Math.max(-1, Math.min(1, -turn * 1.5)), throttle: START_LEVER + (Math.abs(up) < 0.4 ? 0 : Math.sign(up) * 0.25) });
  }
  return s;
}
/** The nearest open water. */
function waterNear(s: FlightState): Vec3 {
  const place = siteOf(s);
  for (let r = 4; r < 150; r += 4)
    for (let k = 0; k < 32; k++) {
      const [x, y] = [s.body.p[0] + Math.cos((k / 16) * Math.PI) * r, s.body.p[1] + Math.sin((k / 16) * Math.PI) * r];
      if ([[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([a, b]) => overWater(place, x + a!, y + b!, 99))) return [x, y, place.water];
    }
  return s.body.p;
}
/** A flying boat settles on the water along its way west. */
function afloat(s: FlightState, { p: [x, y, z] }: Zone, over: (s: FlightState) => boolean): FlightState {
  s = go(s, () => [x + 60, y, z + 7], 60, (q) => q.body.p[0] < x + 72);
  for (let i = 0; i < 40 * 60 && !over(s); i++) s = step(s, { ...(s.ground ? NO_STICKS : flyTo(planeOf(s.plane), s.body, [s.body.p[0] - 10, y, z])), throttle: 0 });
  return s;
}
/** The crane helicopter comes down over a module, and sets one down. */
function dock(s: FlightState, i: number): FlightState {
  const { p } = s.items[i]!;
  s = overTo(s, p, 9);
  s = hold(s, [p[0], p[1], p[2] + 0.35], 25, (q) => loadButton(q) === 'take' && Math.hypot(q.body.p[0] - p[0], q.body.p[1] - p[1]) < 0.8);
  s = withLoad(s);
  return hold(s, [p[0], p[1], p[2] + 6], 3);
}
function undock(s: FlightState, z: Zone): FlightState {
  s = overTo(s, z.p, 8);
  s = hold(s, [z.p[0], z.p[1], z.p[2] + 1], 20, (q) => loadButton(q) === 'release' && q.body.p[2] < z.p[2] + 1.3);
  s = withLoad(s);
  return hold(s, [z.p[0], z.p[1], z.p[2] + 6], 3);
}
/** A fire-fighting plane touches the sea until its tank is full, and drops its water on a fire. */
function skim(s: FlightState, until: (s: FlightState) => boolean): FlightState {
  const place = siteOf(s);
  const level = place.water;
  // Out to open sea, then along the coast just below the surface.
  s = go(s, (q) => above(q, [-60, -95, level + 14], 0), 60, (q) => off(q, [-60, -95, 0]) < 14 || until(q));
  for (let i = 0; i < 24 * 60 && !until(s) && s.phase !== 'finished'; i++) s = step(s, { ...flyTo(specOf(s), s.body, [s.body.p[0] + 20, -100, level - 1.5]), throttle: s.body.p[2] > level + 0.75 ? 0.3 : 0.7 });
  return go(s, (q) => [q.body.p[0] + 20, q.body.p[1] - 4, level + 26], 6, (q) => q.body.p[2] > level + 20 || q.phase === 'finished');
}
function bombard(s: FlightState, p: Vec3): FlightState {
  const before = s.heat.filter((h) => h > 0).length;
  s = go(s, (q) => above(q, p, 13), 60, (q) => off(q, p) < 16);
  if (deviceOf(s) === 'pour') s = switched(s);
  s = go(s, (q) => above(q, add(p, [q.body.v[0], q.body.v[1], 0]), 12), 4, (q) => q.heat.filter((h) => h > 0).length < before);
  if (s.on) s = switched(s);
  return go(s, (q) => above(q, add(q.body.p, [q.body.v[0] * 3, q.body.v[1] * 3, 0]), 4), 3, () => false);
}
function oneStep(s: FlightState, st: Step): FlightState {
  const before = s.story!.step;
  const over = (q: FlightState): boolean => q.phase === 'finished' || q.story!.step !== before;
  if (st.do === 'take') return isPod(s.items[st.item]!.kind) ? dock(s, st.item) : fetch(s, st.item);
  if (st.do === 'fly') {
    for (let i = 0; i < 300 * 60 && !over(s); i++) s = step(s, steer(siteOf(s), specOf(s), { body: s.body, gates: Array.from({ length: s.story!.count }, () => 0), since: s.since }, s.clock));
    return s;
  }
  if (st.do === 'follow') {
    // Beside it, higher than the lamps, and the nose turned to it.
    for (let i = 0; i < 90 * 60 && !over(s); i++) {
      const g = goalAt(siteOf(s), st.goal, s.clock)!;
      const spot = add(g, [-Math.sign(g[0]) * (Math.abs(g[0]) > Math.abs(g[1]) ? -13 : 0), -Math.sign(g[1]) * (Math.abs(g[0]) > Math.abs(g[1]) ? 0 : -13), 9]);
      if (off(s, spot) > 6) s = step(s, flyTo(specOf(s), s.body, above(s, spot, 0)));
      else {
        const [x, y] = aheadOf(s.body);
        const turn = wrapAngle(Math.atan2(g[1] - s.body.p[1], g[0] - s.body.p[0]) - Math.atan2(y, x));
        s = step(s, { roll: 0, pitch: 0, yaw: Math.max(-1, Math.min(1, -turn * 1.5)), throttle: START_LEVER });
      }
    }
    return s;
  }
  if (st.do === 'blast') {
    // Up and away from it, then the button, and wait.
    const far = add(st.at, [70, 12, 30]);
    s = wings(s) ? go(s, (q) => above(q, far, 0), 40, (q) => deviceOf(q) === 'blast') : hold(hold(s, [s.body.p[0], s.body.p[1], s.body.p[2] + 14], 8), far, 60, (q) => deviceOf(q) === 'blast');
    if (deviceOf(s) === 'blast') s = switched(s);
    return hold(s, s.body.p, 6, over);
  }
  if (st.do === 'crash') return go(s, () => add(st.zone.p, [0, 0, 1.6]), 60, over);
  if (st.do === 'bring') {
    const i = st.items.find((k) => !standsIn(s.items[k]!, st.zone));
    if (i === undefined) return step(s, NO_STICKS);
    if (s.hoist.pod === i) return undock(s, st.zone);
    if (wings(s)) return dropOver(s, st.zone, i);
    return s.hoist.held < 0 ? fetch(s, i) : setDown(s, st.zone);
  }
  if (st.do === 'film') return film(s, st);
  if (st.do === 'fill' && wings(s)) return skim(s, over);
  if (st.do === 'pour' && wings(s)) return s.load <= 0 ? skim(s, (q) => q.load >= 0.95 || q.phase === 'finished') : bombard(s, missionOf(s.story!.id).fires[st.fires.find((k) => (s.heat[k] ?? 0) > 0)!]!.p);
  if (st.do === 'fill' || (st.do === 'pour' && s.load <= 0)) {
    const w = waterNear(s);
    return hold(overTo(s, w, 8), [w[0], w[1], w[2] + 1.6], 15, (q) => over(q) || q.load >= 0.95);
  }
  if (st.do === 'pour') {
    const fires = missionOf(s.story!.id).fires;
    const i = st.fires.find((k) => (s.heat[k] ?? 0) > 0)!;
    const { p } = fires[i]!;
    s = overTo(s, p, 8);
    s = hold(s, [p[0], p[1], p[2] + 8], 6, calmOver(p));
    if (deviceOf(s) === 'pour') s = switched(s);
    return hold(s, [p[0], p[1], p[2] + 8], 2, over);
  }
  if (st.do === 'land') {
    const [x, y, z] = st.zone.p;
    if (!wings(s)) return hold(overTo(s, st.zone.p, 8), st.zone.p, 20, over);
    if (overWater(siteOf(s), x, y, z + 1)) return afloat(s, st.zone, over);
    // From far out, then down along a slant with the motor off.
    s = go(s, () => [x - 75, y, z + 9], 60, (q) => off(q, [x - 75, y, z]) < 12);
    for (let i = 0; i < 40 * 60 && !over(s); i++) s = step(s, { ...(s.ground ? NO_STICKS : flyTo(planeOf(s.plane), s.body, [Math.max(x + 2, s.body.p[0] + 10), y, off(s, st.zone.p) > 45 ? z + 5 : z])), throttle: off(s, st.zone.p) > 42 && !s.ground ? 0.45 : 0 });
    return s;
  }
  if (st.high !== undefined && st.high < 12) return hold(go(s, (q) => above(q, st.zone.p, 5), 60, (q) => over(q) || off(q, st.zone.p) < 5), [st.zone.p[0], st.zone.p[1], st.zone.p[2] + st.high * 0.6], 12, over);
  return go(s, () => above(s, st.zone.p, 8), 60, over);
}
/** Flies a mission from the first throw to its end, or until that takes too long. */
export function fulfil(id: MissionId, plane: PlaneId, seed = 3, ease = false): FlightState {
  let s = step(launch(newFlight({ seed, mode: 'story', mission: id, plane, assist: 'steady', ease }), 1));
  for (let i = 0; i < 40 && s.phase !== 'finished' && s.clock < 400 * 60; i++) {
    if (s.phase !== 'flying') {
      s = step(s, NO_STICKS);
      i -= 0.99;
      continue;
    }
    const st = now(s);
    if (!st) break;
    s = oneStep(s, st);
  }
  return s;
}
export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b));
