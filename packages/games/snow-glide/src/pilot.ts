/**
 * Steers a figure with a player's own inputs (pure): the helping hand while nobody steers, and later the computer figures. It
 * looks along a good line and past what stands in the way; it knows nothing a player cannot see.
 */
import { clamp, length, mix, wrap, type Vec3 } from './math';
import { distance, type Mountain, type Solid } from './mountain';
import { heightOver, sinkAt, speedFor, type Body, type Input } from './physics';

/** Room left between figure and things, m. */
const ROOM = 2.1;
const ROOM_WING = 5;

/** Shallower than this the chasm is left again, m. */
const SHALLOW = 2.5;
/** Room to its walls. */
const WALL = 7;
/** Is the figure in the chasm: over it in the air, or on its floor? */
export function inChasm(m: Mountain, b: Body): boolean {
  const t = m.def.trench;
  const [x, y, z] = b.p;
  if (!t || m.deep(x) <= SHALLOW || Math.abs(y - m.centre(x) - t.u) >= t.half) return false;
  return !b.ground || z < m.height(x, m.centre(x)) - SHALLOW;
}
/** Middle and half width of what the figure may use at x: the chasm as long as it is in it and it goes on, else the way. */
function room(m: Mountain, x: number, chasm: boolean): { readonly line: number; readonly low: number; readonly high: number } {
  const t = m.def.trench;
  if (chasm && t && m.deep(x) > SHALLOW) return { line: t.u, low: t.u - t.half + WALL, high: t.u + t.half - WALL };
  return { line: m.lane(x), low: -m.half(x), high: m.half(x, 1) };
}

/** Could the solid be nearer than `room` to a point at this y? Cheap, and never wrongly no. */
const beside = (o: Solid, y: number, room: number): boolean => {
  const r = Math.max(o.ra, o.rb) + room;
  return y > Math.min(o.a[1], o.b[1]) - r && y < Math.max(o.a[1], o.b[1]) + r;
};
/** How much is in the way from p to (x, u) and on from there, 0 = free. Stops looking once it is more than `limit`. */
function blocked(m: Mountain, b: Body, x: number, u: number, room: number, fall: number, limit: number): number {
  const [px, py, pz] = b.p;
  const u0 = py - m.centre(px);
  const far = x - px;
  let bad = 0;
  for (let s = 2; s < far * 1.7 && bad <= limit; s += 2) {
    const t = Math.min(1, s / far);
    const [qx, qu] = [px + s, mix(u0, u, t)];
    const qy = m.centre(qx) + qu;
    const close = m.near(qx, room).filter((o) => beside(o, qy, room));
    if (close.length) {
      const at: Vec3 = [qx, qy, b.wing ? pz - s * fall : m.height(qx, qy) + 0.8];
      for (const o of close) {
        const { d } = distance(o, at);
        if (d < room) bad += (room - d) * (2 - s / far);
      }
    }
    if (b.wing && Math.abs(qu) > m.half(qx, qu) - 4 && pz - s * fall < m.height(qx, qy) + 1) bad += 4;
  }
  return bad;
}

/** Stick towards a good way. */
export function steerFor(m: Mountain, b: Body, offset = 0): number {
  const speed = length([b.v[0], b.v[1], 0]);
  const ahead = (b.wing ? 14 + speed * 1.7 : 6 + speed * 0.95) / m.stretch(b.p[0]) ** 1.5;
  const x = b.p[0] + ahead;
  const chasm = inChasm(m, b);
  const { line, low, high } = room(m, x, chasm);
  const wanted = line + offset;
  const margin = b.wing ? 8 : 1.5;
  const step = b.wing ? 4 : 1.6;
  let best = wanted;
  let least = Infinity;
  // From the middle outwards: once a way is found, most others are given up early.
  for (let i = 0; i <= 20; i++) {
    const k = (i % 2 ? -1 : 1) * Math.ceil(i / 2);
    const u = wanted + k * step;
    if (u < low + margin || u > high - margin) continue;
    const detour = Math.abs(k * step) * 0.22;
    if (detour >= least) continue;
    const cost = detour + blocked(m, b, x, u, b.wing ? ROOM_WING : ROOM, 0.19, (least - detour) / 6) * 6;
    if (cost < least) [least, best] = [cost, u];
  }
  const aim = Math.atan2(m.centre(x) + best - b.p[1], ahead);
  const way = speed > 2 ? Math.atan2(b.v[1], b.v[0]) : b.h;
  return clamp(wrap(aim - mix(way, b.h, 0.6)) * (b.wing ? 2.4 : 3.2), -1, 1);
}

/** Rock across the way ahead: over it if there is room, else under it. 0 = nothing in the way. */
function dodge(m: Mountain, b: Body): number {
  const speed = Math.max(6, b.v[0]);
  for (const s of m.near(b.p[0] + 45, 45)) {
    if (s.kind !== 'bridge') continue;
    const [x, z] = [(s.a[0] + s.b[0]) / 2, (s.a[2] + s.b[2]) / 2];
    const far = x - b.p[0];
    if (far < 0 || Math.abs((s.a[1] + s.b[1]) / 2 - b.p[1] - (b.v[1] / speed) * far) > 12) continue;
    const above = b.p[2] + (b.v[2] / speed) * far - z;
    if (Math.abs(above) < s.ra + 4) return above > 0 ? -0.5 : 1;
  }
  return 0;
}

/** Bar or brake under the glider so that it comes down where the snow is steeper again. */
export function paceFor(m: Mountain, b: Body): number {
  const field = m.def.fields.find(([, to]) => to > b.p[0]);
  const high = heightOver(m, b);
  if (high < 2.5) return -1;
  const away = high > 9 ? dodge(m, b) : 0;
  if (away !== 0) return away;
  if (!field) return high > 25 ? 0.6 : 0;
  const x = field[0] + 8;
  if (b.p[0] > x - 5) return 0.8;
  if (high < 9 && x - b.p[0] > 45) return -0.25;
  const [far, down] = [x - b.p[0], b.p[2] - m.height(x, m.centre(x))];
  let best = 0;
  let least = Infinity;
  for (let k = -0.4; k <= 1.001; k += 0.1) {
    const s = speedFor(k);
    const miss = Math.abs(down - (far / s) * sinkAt(s) * 1.06);
    if (miss < least) [least, best] = [miss, k];
  }
  return best;
}

export interface Hand extends Input {
  /** Press the button now. */
  readonly act: boolean;
}
/** Everything a figure needs to come down on its own; `speed` is what it holds on snow. */
export function drive(m: Mountain, b: Body, speed: number, offset = 0): Hand {
  const steer = steerFor(m, b, offset);
  if (b.ground) return { steer, pace: length(b.v) > speed ? -0.6 : length(b.v) < speed - 3 && speed > 18 ? 1 : 0, act: false };
  if (b.wing) {
    const field = m.def.fields.some(([from, to]) => b.p[0] > from - 4 && b.p[0] < to + 60);
    return { steer, pace: paceFor(m, b), act: field && heightOver(m, b) < 5 && b.since > 60 };
  }
  const over = m.def.launches.some((x) => b.p[0] > x && b.p[0] < x + 60) || inChasm(m, b);
  return { steer, pace: 0, act: over && b.since > 12 && heightOver(m, b) > 6 };
}
