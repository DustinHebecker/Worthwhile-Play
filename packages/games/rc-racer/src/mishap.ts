/**
 * Coming off the road (pure). Owner, 2026-12-24: "Mir fehlt noch die Möglichkeit umzukippen, aus Versehen die Strecke zu
 * verlassen oder in einen Abgrund zu stürzen etc. das wäre durchaus okay, man wird dann wieder auf die Strecke gesetzt."
 * Where a car is, when it counts as lost or tipped over, and how it gets back. The same for player and computer drivers.
 */
import { clearOfLoops, inBlindEnd } from './loops';
import { crosses, type CarBody } from './physics';
import { groundZ, patchAt, waterDepth } from './land';
import { besideAt, heightAt, laid, middleAt, SURFACES, type CompiledTrack, type Segment, type SurfaceSpec, type Vec2, type Window } from './track';

/** A car that fell lies there for this long, then it stands on the road again. */
export const OUT_TICKS = 54;
/** For this long after that, other cars pass through it. */
export const BACK_TICKS = 75;
/** Rolling over takes this long. */
export const TIP_TICKS = 66;
/** So far beside the road the ground still carries a car, m (times the track's `verge`). */
export const VERGE = 1;
/** A road higher than this above the ground around it is something to fall from, m. */
export const FALL_HEIGHT = 0.15;
/** So far beyond the last sample of its stretch a car has left it, m. */
const PAST_END = 0.3;
/** Run-up a car gets back before a gap, and the way back anywhere else, in samples (0.1 m). */
const RUN_UP = 60;
const STEP_BACK = 14;
/** So far a car that was set down has rolled before anybody can have taken over, in samples. */
const ROLL = 12;
/** Speed a car is set down with, m/s: enough not to stand in everybody's way. */
const BACK_SPEED = 2.5;
/** On the newer tracks a car is back sooner and quicker: a mistake costs time, not the race. */
export const OUT_SHORT = 36;
const BACK_QUICK = 3.5;

/** Beside the road: slow, a little slippery and bumpy, whatever the place. */
export const BESIDE: SurfaceSpec = { ...SURFACES.grass, speed: 0.55, rough: 0.35 };

export type Place = 'road' | 'beside' | 'lost';

/** Water deeper than this drowns a car; less is a ford, m. */
export const DEEP = 0.22;
/** So far beyond the edge of a bridge a wheel still holds, m. */
const RIM = 0.04;
/** Off a bridge no higher than this above the land one is not lost, m: off an open edge, and outside a railing. */
const STEP_OFF = 0.2;
const LOW = 0.8;

/** On the land: on the road, anywhere beside it up to the verge, or lost in deep water, off a bridge or too far away. */
function onLand(track: CompiledTrack, ground: NonNullable<CompiledTrack['ground']>, x: number, y: number, part?: Window): { readonly place: Place; readonly level: number } {
  const { i, off } = besideAt(track, x, y, part);
  const over = Math.abs(off) - (track.half[i] as number);
  const [c, t] = [track.centre[i] as Vec2, track.tangent[i] as Vec2];
  // Past the end of the stretch that counts it is as far from the road as from its last sample.
  const past = Math.abs((x - c[0]) * t[0] + (y - c[1]) * t[1]);
  const end = part !== undefined && past > PAST_END;
  if (track.pit[i]) return { place: 'lost', level: groundZ(ground, x, y) };
  if (track.loops.length && inBlindEnd(track, i, off)) return { place: 'lost', level: groundZ(ground, x, y) };
  if (!laid(track, i) && !end) {
    const deck = heightAt(track, x, y, part);
    if (over <= RIM) return { place: 'road', level: deck };
    // Outside the railing of a low bridge there is land to drive on, or a ford. Off an open edge, from a high one or into deep water it is a fall.
    const low = groundZ(ground, x, y);
    const railed = !(off > 0 ? track.openLeft : track.openRight)[i];
    return { place: over <= track.verge && deck - low < (railed ? LOW : STEP_OFF) && waterDepth(ground, x, y, low) <= DEEP ? 'beside' : 'lost', level: low };
  }
  const level = groundZ(ground, x, y);
  if (waterDepth(ground, x, y, level) > DEEP) return { place: 'lost', level };
  if (!end && over <= 0) return { place: 'road', level };
  return { place: (end ? Math.hypot(x - c[0], y - c[1]) : over) > track.verge ? 'lost' : 'beside', level };
}

/** What a car drives on beside the road: the ground of the place, slower and rougher than a road of it. */
export function wildGround(track: CompiledTrack, x: number, y: number): SurfaceSpec {
  if (!track.ground) return BESIDE;
  if (waterDepth(track.ground, x, y) > 0.005) return SURFACES.water;
  const s = SURFACES[(patchAt(track.ground.def, x, y) as keyof typeof SURFACES | undefined) ?? track.off];
  return { ...s, speed: s.speed * 0.8, rough: Math.max(0.2, s.rough) };
}

/** Where a car is, and how high the ground under it lies. `lost`: over a gap, below a raised road or too far away. */
export function whereIs(track: CompiledTrack, x: number, y: number, part?: Window): { readonly place: Place; readonly level: number } {
  if (track.ground) return onLand(track, track.ground, x, y, part);
  if (!track.risky) return { place: 'road', level: heightAt(track, x, y, part) };
  const { i, off } = besideAt(track, x, y, part);
  const over = Math.abs(off) - (track.half[i] as number);
  if (part) {
    // Past the end of the stretch that counts (backing up for three gates): there is no road and no barrier for it there.
    const [c, t] = [track.centre[i] as Vec2, track.tangent[i] as Vec2];
    if (Math.abs((x - c[0]) * t[0] + (y - c[1]) * t[1]) > PAST_END) {
      // Beside a raised road there is only the ground of the place, also past its end. (Earlier layouts keep theirs.)
      const level = track.height[i] as number;
      return { place: 'lost', level: track.paced && level > FALL_HEIGHT ? 0 : level };
    }
  }
  if (track.pit[i]) return { place: 'lost', level: 0 };
  if (track.loops.length && inBlindEnd(track, i, off)) return { place: 'lost', level: track.height[i] as number };
  if (over <= 0) return { place: 'road', level: heightAt(track, x, y, part) };
  const level = track.height[i] as number;
  const open = (off > 0 ? track.openLeft : track.openRight)[i];
  // Below a raised road, behind a barrier or far away nobody gets back alone.
  if (level > FALL_HEIGHT || !open || over > track.verge * VERGE) return { place: 'lost', level: level > FALL_HEIGHT ? 0 : level };
  // Smoothly along a slope: from sample to sample it would be a flight of steps nobody gets up. (Earlier layouts keep theirs.)
  return { place: 'beside', level: track.paced ? middleAt(track, x, y, part) : level };
}

/** Length of road before the next gate on which a car can be set down, in samples (0.1 m). */
const LEAD = 120;
/** After this many falls without getting on, a car is set down behind the gap: nobody gets stuck. */
export const MAX_FALLS = 2;

/**
 * Sets a lost car back on the road: a little behind the place, before a gap with a run-up, in the driving direction. With
 * `over` it is set down just beyond the place instead; else never beyond `gate`, the sample of its next gate, which it may
 * have passed in the air beside the road. Returns the sample it stands at.
 */
export function setBack(track: CompiledTrack, car: CarBody, part?: Window, over = false, gate?: number): number {
  const m = track.centre.length;
  const wrap = (i: number) => ((i % m) + m) % m;
  // Only the road that leads to the next gate counts, not another stretch the car happened to land beside.
  const lead = part ?? (gate === undefined ? undefined : ([gate - LEAD, LEAD + 4] as const));
  let i = besideAt(track, car.x, car.y, lead).i;
  let back = STEP_BACK;
  // Just behind a gap: the jump was too short, so it counts as the gap.
  for (let k = 0; k <= 6; k++)
    if (track.pit[wrap(i - k)]) {
      i = wrap(i - k);
      break;
    }
  if (track.pit[i]) {
    while (track.pit[i]) i = wrap(i - 1);
    back = RUN_UP;
  }
  if (over) {
    i = wrap(besideAt(track, car.x, car.y, lead).i + 2);
    while (track.pit[i]) i = wrap(i + 1);
    i = wrap(i + 4);
    if (track.paced) {
      // Nor right before the next gap, where it would only roll into it.
      const gap = () => Array.from({ length: ROLL + 5 }, (_, k) => wrap(i - 4 + k)).some((k) => track.pit[k]);
      for (let k = 0; k < m && gap(); k++) i = wrap(i + 1);
      // Never beyond the line: it has to be driven over, and the stretch that counts for a car ends there.
      if (gate === 0 && i < m / 4) i = wrap(-4);
    }
  } else {
    i = wrap(i - back);
    if (gate !== undefined && wrap(i - gate) < m / 4) i = wrap(gate - 4);
    // Not behind the beginning of its stretch either.
    if (part && wrap(i - part[0]) >= part[1]) i = wrap(part[0] + 4);
    while (track.pit[i]) i = wrap(i - 1);
  }
  if (track.loops.length) i = clearOfLoops(track, i);
  putDown(track, car, i);
  return i;
}

/** So much road may be left out by coming down on it further on, in samples (0.1 m): never the half lap behind a crossroads. On the land it is wider. */
export const CUT = 200;
const CUT_LAND = 320;
export const cutOf = (track: CompiledTrack): number => (track.ground ? CUT_LAND : CUT);

/**
 * Where a car that has left the road comes down or drives onto it again further on (R24; owner: "Wenn ich z.b. im Kinderzimmer vor der
 * Steilkurve abkürze, wird das Fahrzeug wieder neu eingesetzt, warum, sollte das nicht jetzt erlaubt sein?"): the sample there, and
 * the height of the road. `from`: the sample it left at; `height`: its wheels, above the ground of the place. Never over the start line.
 */
export function landsAhead(track: CompiledTrack, x: number, y: number, height: number, from: number): { readonly sample: number; readonly level: number } | undefined {
  const start = from + 5;
  const length = Math.min(cutOf(track), track.centre.length - 1 - start);
  if (length < 1) return undefined;
  const part = [start, length] as const;
  const { place, level } = whereIs(track, x, y, part);
  // Touching it, not passing over or under it.
  if (place === 'lost' || height < level - 0.12 || height > level + 0.05) return undefined;
  return { sample: besideAt(track, x, y, part).i, level };
}

/** Stands a car on the driving line at a sample, rolling slowly the way the race goes. */
export function putDown(track: CompiledTrack, car: CarBody, sample: number): void {
  const m = track.centre.length;
  const i = ((sample % m) + m) % m;
  const [c, t] = [track.path[i] as Vec2, track.tangent[i] as Vec2];
  const v = track.paced ? BACK_QUICK : BACK_SPEED;
  Object.assign(car, { x: c[0], y: c[1], h: Math.atan2(t[1], t[0]), vx: t[0] * v, vy: t[1] * v, w: 0 });
}

/** Angle between where a car points and where it moves, 0 … π. */
const slip = (car: CarBody): number => Math.abs(Math.atan2(-car.vx * Math.sin(car.h) + car.vy * Math.cos(car.h), car.vx * Math.cos(car.h) + car.vy * Math.sin(car.h)));

/** Does a landing at this falling speed (m/s, negative) roll the car over? Only hard ones, sideways. */
export const landsBadly = (car: CarBody, falling: number): boolean => falling < -1.9 && Math.hypot(car.vx, car.vy) > 2 && slip(car) > 0.7 && slip(car) < Math.PI - 0.7;

/** Does a knock that changed the velocity by (dx, dy) roll the car over? Only hard ones from the side. */
export const knockedOver = (car: CarBody, dx: number, dy: number): boolean => Math.abs(-dx * Math.sin(car.h) + dy * Math.cos(car.h)) > 3.4;

/** A car slower than this that pushes against something straight ahead is pinned, m/s; it slips past at `SLIP_BY`. */
const PINNED = 0.4;
const SLIP_BY = 0.7;
/** How quickly its nose comes round meanwhile, rad/s. */
const COMES_ROUND = 1.5;
/**
 * Out on the land there are trees, stones and ends of railings a car can meet head-on. With its foot down and nowhere to go it slips
 * past, towards the middle of the road: with the automatic throttle nobody has to find the brake first. `wedged`: in a corner there is
 * no way past; then it is taken back to the road.
 */
export function slipsPast(track: CompiledTrack, car: CarBody, radius: number, walls: readonly Segment[], dt: number, part?: Window): 'past' | 'wedged' | undefined {
  if (Math.hypot(car.vx, car.vy) > PINNED) return undefined;
  const [fx, fy] = [Math.cos(car.h), Math.sin(car.h)];
  /** Does anything touch the car in this direction? */
  const blocked = (ux: number, uy: number) =>
    walls.some((w) => {
      const [ex, ey] = [w.bx - w.ax, w.by - w.ay];
      const t = Math.max(0, Math.min(1, ((car.x - w.ax) * ex + (car.y - w.ay) * ey) / (ex * ex + ey * ey || 1)));
      const [dx, dy] = [w.ax + ex * t - car.x, w.ay + ey * t - car.y];
      const d = Math.hypot(dx, dy);
      return d < radius + 0.04 && dx * ux + dy * uy > 0.7 * d;
    });
  if (!blocked(fx, fy) || whereIs(track, car.x, car.y, part).place !== 'beside') return undefined;
  const { i, off } = besideAt(track, car.x, car.y, part);
  const [tx, ty] = track.tangent[i] as Vec2;
  // To the side of its nose that lies towards the middle of the road.
  let towards = (fx * tx + fy * ty >= 0 ? 1 : -1) * (off > 0 ? -1 : 1);
  // Where that is taken, to the other one.
  if (blocked(-fy * towards, fx * towards)) towards = -towards;
  if (blocked(-fy * towards, fx * towards)) return 'wedged';
  car.x -= fy * towards * SLIP_BY * dt;
  car.y += fx * towards * SLIP_BY * dt;
  // Crosswise or backwards its nose comes round to the way the race goes.
  if (fx * tx + fy * ty < 0.3) car.h += (fx * ty - fy * tx < 0 ? -1 : 1) * COMES_ROUND * dt;
  return 'past';
}

/** What a car touches counts as before its nose up to this angle, and as in its way where it slides up to that one (cosines). */
const BEFORE = 0.35;
const IN_ITS_WAY = 0.5;
/**
 * The same on newer places (`slides`), on the road and beside it: whatever a slow car leans against with its foot down, however slanting, it
 * slides along it, towards the road ahead, and its nose comes round to where it goes. `wedged`: something else is in its way there.
 */
export function slidesOn(track: CompiledTrack, car: CarBody, radius: number, walls: readonly Segment[], dt: number, part?: Window): 'past' | 'wedged' | undefined {
  if (Math.hypot(car.vx, car.vy) > PINNED) return undefined;
  const touching = walls.flatMap((w): Vec2[] => {
    const [ex, ey] = [w.bx - w.ax, w.by - w.ay];
    const t = Math.max(0, Math.min(1, ((car.x - w.ax) * ex + (car.y - w.ay) * ey) / (ex * ex + ey * ey || 1)));
    const [dx, dy] = [w.ax + ex * t - car.x, w.ay + ey * t - car.y];
    const d = Math.hypot(dx, dy);
    return d < radius + 0.04 && d > 0 ? [[dx / d, dy / d]] : [];
  });
  const [fx, fy] = [Math.cos(car.h), Math.sin(car.h)];
  const ahead = ([x, y]: Vec2): number => x * fx + y * fy;
  const most = touching.reduce<Vec2 | undefined>((best, n) => (ahead(n) > (best ? ahead(best) : BEFORE) ? n : best), undefined);
  if (!most || whereIs(track, car.x, car.y, part).place === 'lost') return undefined;
  // Along it to the side where the road goes on.
  const goal = track.centre[(besideAt(track, car.x, car.y, part).i + 12) % track.centre.length] as Vec2;
  const side = most[0] * (goal[1] - car.y) - most[1] * (goal[0] - car.x) >= 0 ? 1 : -1;
  const [sx, sy] = [-most[1] * side, most[0] * side];
  if (touching.some(([x, y]) => x * sx + y * sy > IN_ITS_WAY)) return 'wedged';
  car.x += sx * SLIP_BY * dt;
  car.y += sy * SLIP_BY * dt;
  car.h += (fx * sy - fy * sx >= 0 ? 1 : -1) * COMES_ROUND * dt;
  return 'past';
}

/** Is there a house or a fence between a car and the nearest bit of its road? A computer driver is taken back from there: it does not know the way round. */
export function walledOff(track: CompiledTrack, car: CarBody, part?: Window): boolean {
  if (!track.houses?.length) return false;
  const c = track.centre[besideAt(track, car.x, car.y, part).i] as Vec2;
  return track.houses.some((w) => crosses(car.x, car.y, c[0], c[1], w));
}
