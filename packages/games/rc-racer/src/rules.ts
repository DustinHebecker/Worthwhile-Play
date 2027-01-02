/**
 * Race rules (pure): race state as plain JSON, a fixed-step `step(state, input)`, checkpoint gates in order, lap
 * counting, computer drivers and positions. The view drives `step` at 60 Hz and interpolates for rendering; tests drive
 * it directly. Car 0 is always the player.
 */
import { createRng, createRngFromState, isOneOf } from '@wp/game-core';
import { autopilot, SKILLS, wantsBoost } from './ai';
import {
  airborne,
  aloft,
  rideLand,
  applyHit,
  BLAST_TICKS,
  blow,
  bounce,
  BOOSTERS,
  type CarBoost,
  crossOil,
  DRAFT_TOP,
  draftBehind,
  driveMods,
  EDGE_DROP,
  FAN_RADIUS,
  moveRocket,
  NO_BOOST,
  type Oil,
  OIL_TICKS,
  onOil,
  OVER_BARRIERS,
  PAD_RADIUS,
  PAD_RESPAWN,
  padPositions,
  PICKUP_MODES,
  type PickupMode,
  type Rocket,
  ROCKET_TICKS,
  rocketHits,
  seek,
  SEEK_TICKS,
  SLICK_TICKS,
  spiked,
  SPIN_RATE,
  SPIN_TICKS,
  takeOff,
  tickBoost,
  TIMED,
  TURBO_TICKS,
  useBooster
} from './boosters';
import { CAR_IDS, type CarId } from './cars';
import { ENVIRONMENTS, type Environment } from './environments';
import { footing, groundFor, onWide, PARTS, SLOTS, STANDARD_MODS, tunedSpec, type Mods, type TunedSpec } from './garage';
import { driftAlong, DRIFT_TICKS, driftOn } from './drift';
import { groundAt } from './land';
import { autoPedals, collide, crossesForward, drive, HZ, LAYER, moveAll, shake, wallsNear, wantsDrift, type CarBody, type DriveInput } from './physics';
import { BACK_TICKS, cutOf, knockedOver, landsAhead, landsBadly, MAX_FALLS, OUT_SHORT, OUT_TICKS, putDown, setBack, slidesOn, slipsPast, TIP_TICKS, walledOff, whereIs, wildGround } from './mishap';
import { bump, inBeat, softAt, solidParts, touches } from './movers';
import { atRunUp, enters, loopSpot, rideOn, validRide, type LoopRide } from './loops';
import { compileTrack, groundVelocity, heightAt, laid, nearestSample, slopeAt, surfaceAt, swayAt, trackOn, wayAt, windowOf, type CompiledTrack, type SurfaceSpec, type TrackDef, type Vec2, type Window } from './track';

/** Every track a save may refer to (legacy layouts included). */
export const TRACKS: readonly TrackDef[] = ENVIRONMENTS.flatMap((e) => e.tracks);
export type TrackId = string;
export const TRACK_IDS: readonly TrackId[] = TRACKS.map((t) => t.id);
/** Tracks offered for new races (legacy layouts left out). */
export const RACE_TRACK_IDS: readonly TrackId[] = TRACKS.filter((t) => !t.legacy).map((t) => t.id);
/** R1 saves used the kids' room track before its start/finish line moved; they keep that layout (`migrateState`). */
const V1_TRACKS: Readonly<Record<string, TrackId>> = { 'kids-room-1': 'kids-room-1-r1' };

const compiled = new Map<string, CompiledTrack>();
export function trackById(id: TrackId): CompiledTrack {
  let track = compiled.get(id);
  if (!track) {
    track = compileTrack(TRACKS.find((t) => t.id === id) ?? (TRACKS[0] as TrackDef));
    compiled.set(id, track);
  }
  return track;
}

/** The environment a track belongs to. */
export function environmentOf(id: TrackId): Environment {
  return ENVIRONMENTS.find((e) => e.tracks.some((t) => t.id === id)) ?? (ENVIRONMENTS[0] as Environment);
}

export const STATE_VERSION = 7;
/** Countdown before the start, in ticks (3 s). Not a pressure timer: it only runs after the player presses start. */
export const COUNTDOWN_TICKS = 3 * HZ;
export const LAP_CHOICES = [3, 5, 8] as const;
export const DEFAULT_LAPS = 5;
export const MAX_TICKS = 60 * 60 * HZ;
export const MODES = ['race', 'time'] as const;
export type Mode = (typeof MODES)[number];
export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const OPPONENT_CHOICES = [1, 2, 3] as const;
export const DEFAULT_OPPONENTS = 3;
/** Largest sideways line offset of a computer driver, m (drawn from the seed). */
export const MAX_LANE = 0.15;
/** Pace of a computer car that has finished while the player is still racing (it rolls on calmly). */
const COOL_DOWN = { lookAhead: 5, pace: 0.45, cornerGrip: 0.6 } as const;

export type Phase = 'ready' | 'countdown' | 'running' | 'finished';

export interface CarState extends CarBody {
  car: CarId;
  /** Index of the next gate to pass (0 = start/finish line). */
  nextGate: number;
  /** Laps started (0 before the first crossing of the line). */
  lap: number;
  /** Tick at which each completed lap ended. */
  lapEnds: number[];
  /** Sideways line offset of a computer driver, m (0 for the player). */
  lane: number;
  /** Held booster and running effects (turbo, jump, slick, spin). */
  boost: CarBoost;
  /** Ticks until a car that came off the road is set back; negative: just set back, others pass through it. */
  out?: number;
  /** Ticks left of rolling over. */
  tip?: number;
  /** Falls since the last gate. */
  falls?: number;
  /** On another way than the road itself: its number, from 1. */
  way?: number;
  /** Inside a looping. */
  loop?: LoopRide;
  /** Drifting: ticks it goes on without steering. */
  drift?: number;
}

export interface RaceState {
  v: typeof STATE_VERSION;
  seed: number;
  track: TrackId;
  laps: number;
  mode: Mode;
  /** Computer drivers' skill (also kept in time trials, so "Another race" repeats the settings). */
  difficulty: Difficulty;
  phase: Phase;
  /** Countdown ticks left (only in `countdown`). */
  countdown: number;
  /** Race clock in ticks since the start signal. */
  tick: number;
  /** Car 0 is the player; the others are computer drivers. */
  cars: CarState[];
  /** Auto-throttle assist: the car accelerates by itself; the player steers and brakes (applied to the input). */
  autoThrottle: boolean;
  /** Parts fitted to the player's car (computer cars run standard parts). */
  mods: Mods;
  /** How booster pads give boosters (`off` in time trials and when switched off). */
  pickups: PickupMode;
  /** Refill ticks left per pad of the track (0 = ready; empty without boosters). */
  pads: number[];
  oil: Oil[];
  rockets: Rocket[];
  /** PRNG state for random pickups (unused otherwise). */
  rng: number;
}

export interface RaceOptions {
  seed: number;
  track?: TrackId;
  car?: CarId;
  laps?: number;
  autoThrottle?: boolean;
  mode?: Mode;
  difficulty?: Difficulty;
  opponents?: number;
  pickups?: PickupMode;
  mods?: Partial<Record<keyof Mods, unknown>>;
}

/**
 * Starting grid: two columns behind the line, rows 0.55 m apart. The player starts in the middle of the field
 * (slot ⌊n/2⌋): neither at the front nor at the back (design §5).
 */
export function gridSlot(track: CompiledTrack, slot: number, cars: number): { x: number; y: number; h: number } {
  if (cars === 1) return { x: track.start.x, y: track.start.y, h: Math.atan2(track.start.dy, track.start.dx) };
  const m = track.centre.length;
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? 1 : -1;
  const back = 0.35 + row * 0.55;
  // Walk back along the centreline by arc length.
  let i = 0;
  let walked = 0;
  while (walked < back) {
    const a = track.centre[(m + i) % m] as readonly [number, number];
    const b = track.centre[(m + i - 1) % m] as readonly [number, number];
    walked += Math.hypot(a[0] - b[0], a[1] - b[1]);
    i--;
  }
  const k = (m + (i % m)) % m;
  const c = track.centre[k] as readonly [number, number];
  const t = track.tangent[k] as readonly [number, number];
  const lat = side * (track.width >= 1.5 ? track.width * 0.22 : Math.min(0.22, track.width / 2 - 0.25));
  return { x: c[0] - t[1] * lat, y: c[1] + t[0] * lat, h: Math.atan2(t[1], t[0]) };
}

/** Known parts of a (possibly incomplete or broken) choice; anything else is standard. */
export function readMods(value: Partial<Record<keyof Mods, unknown>> | undefined): Mods {
  return Object.fromEntries(SLOTS.map((k) => [k, isOneOf(value?.[k], PARTS[k]) ? value[k] : STANDARD_MODS[k]])) as unknown as Mods;
}

/** The driving values of car `i` on this track: the player's with the fitted parts, a computer car's as built. */
export function specOf(state: Pick<RaceState, 'cars' | 'mods' | 'track'>, i: number): TunedSpec {
  const spec = tunedSpec((state.cars[i] as CarState).car, i === 0 ? state.mods : STANDARD_MODS);
  const { pace } = trackById(state.track);
  return pace === 1 ? spec : { ...spec, topSpeed: spec.topSpeed * pace };
}

const GRAVITY = 9.81;
/** Steepest slope whose pull is felt in full; a step pulls no more than this. */
const MAX_PULL = 0.4;
/** A car that accelerates this well (the buggy) feels a hill as it is, m/s². */
const PULLS = 9;
/** Share of a car's grip a hill takes at most from one that starts on it. */
const HOLDS = 0.14;
/** Ground that rises by more than this share of the way driven along the road is a face, not a slope: a car cannot climb it. */
const CLIMB = 1.5;

/** The ground a car drives on beside the road, as its tyres and gears take it. */
function groundBeside(track: CompiledTrack, spec: TunedSpec, x: number, y: number): SurfaceSpec {
  const s = wildGround(track, x, y);
  if (!track.ground) return s;
  return track.slides ? onWide(spec, footing(spec, s)) : footing(spec, s);
}

/** Share of a slope's pull that a car feels which wants to go up it: little while it stands, all of it once it rolls (`hold`: its grip there). */
const holdsOn = (c: CarState, hold: number, steep: number): number => Math.min(1, (HOLDS * hold) / (GRAVITY * steep + 1e-6) + Math.hypot(c.vx, c.vy) / 2);

export function newRace(options: RaceOptions): RaceState {
  const trackId = options.track !== undefined && RACE_TRACK_IDS.includes(options.track) ? options.track : (RACE_TRACK_IDS[0] as TrackId);
  const car = options.car !== undefined && CAR_IDS.includes(options.car) ? options.car : (CAR_IDS[0] as CarId);
  const laps = options.laps !== undefined && (LAP_CHOICES as readonly number[]).includes(options.laps) ? options.laps : DEFAULT_LAPS;
  const mode: Mode = isOneOf(options.mode, MODES) ? options.mode : 'race';
  const difficulty: Difficulty = isOneOf(options.difficulty, DIFFICULTIES) ? options.difficulty : 'medium';
  const opponents = mode === 'time' ? 0 : isOneOf(options.opponents, OPPONENT_CHOICES) ? options.opponents : DEFAULT_OPPONENTS;
  const seed = options.seed >>> 0;
  const track = trackById(trackId);
  const rng = createRng(seed);
  const count = opponents + 1;
  const playerSlot = Math.floor(count / 2);
  const cars: CarState[] = [];
  for (let k = 0; k < count; k++) {
    const isPlayer = k === 0;
    const slot = isPlayer ? playerSlot : k <= playerSlot ? k - 1 : k;
    const pose = gridSlot(track, slot, count);
    const model = isPlayer ? car : (CAR_IDS[rng.int(0, CAR_IDS.length - 1)] as CarId);
    const lane = isPlayer ? 0 : Math.round((rng.next() * 2 - 1) * MAX_LANE * 1000) / 1000;
    cars.push({ car: model, ...pose, vx: 0, vy: 0, w: 0, nextGate: 0, lap: 0, lapEnds: [], lane, boost: { ...NO_BOOST } });
  }
  const pickups: PickupMode = mode === 'time' || track.pads.length === 0 ? 'off' : isOneOf(options.pickups, PICKUP_MODES) ? options.pickups : 'fixed';
  return {
    v: STATE_VERSION,
    seed,
    track: trackId,
    laps,
    mode,
    difficulty,
    phase: 'ready',
    countdown: 0,
    tick: 0,
    cars,
    autoThrottle: options.autoThrottle === true,
    mods: readMods(options.mods),
    pickups,
    pads: pickups === 'off' ? [] : track.pads.map(() => 0),
    oil: [],
    rockets: [],
    rng: rng.state()
  };
}

/** The player's car. */
export const playerOf = (state: RaceState): CarState => state.cars[0] as CarState;

/** The input the simulation sees after assists: with automatic throttle the car minds the gas unless the player brakes; on the earlier layouts brake and steering together make a slide (`drift.ts` elsewhere). */
export function assisted(state: RaceState, input: DriveInput): DriveInput {
  const car = playerOf(state);
  if (!trackById(state.track).paced && wantsDrift(car, input)) return { ...input, drift: true };
  if (!(state.autoThrottle || input.auto) || input.brake > 0) return input;
  const spec = specOf(state, 0);
  const track = trackOn(trackById(state.track), car.way);
  return { ...input, ...autoPedals(car, spec, groundFor(spec, surfaceAt(track, car.x, car.y, windowOf(track, car.nextGate)), track.ground !== undefined), input.steer) };
}

/** Player pressed start: begin the countdown (only from `ready`). */
export function startCountdown(state: RaceState): RaceState {
  if (state.phase !== 'ready') return state;
  return { ...state, phase: 'countdown', countdown: COUNTDOWN_TICKS };
}

const NO_CONTROL: DriveInput = { steer: 0, throttle: 0, brake: 0 };

/** A car has crossed the line after its last lap. */
export const hasFinished = (state: RaceState, car: CarState): boolean => car.lap > state.laps;

/** Gentlest and firmest braking of a car that rolls on after the finish. */
const COOL_BRAKE = 0.12;

/**
 * After the finish: the same world goes on for the picture only. The player's car is driven by the computer and slows down
 * calmly, the others finish their race. The saved race stays as it was at the line.
 */
export function cruise(state: RaceState): RaceState {
  return state.phase === 'finished' ? { ...advanceCars(state, NO_CONTROL, true), phase: 'finished' } : state;
}

/** Advances the race by one fixed tick. Returns a new state; the input is ignored outside `running`. */
export function step(state: RaceState, input: DriveInput): RaceState {
  if (state.phase === 'countdown') {
    const left = state.countdown - 1;
    return left > 0 ? { ...state, countdown: left } : { ...state, countdown: 0, phase: 'running', tick: 0 };
  }
  if (state.phase !== 'running') return state;
  return advanceCars(state, input, false);
}

/** One tick of everything that moves. `rolling`: the player has finished and is driven by the computer like the others. */
function advanceCars(state: RaceState, input: DriveInput, rolling: boolean): RaceState {
  const track = trackById(state.track);
  const dt = 1 / HZ;
  const cars = state.cars.map((c) => ({ ...c, lapEnds: c.lapEnds, boost: { ...c.boost } }));
  const before = cars.map((c) => [c.x, c.y] as const);
  // Each car sees the track with the way it is on.
  const on = cars.map((c) => trackOn(track, c.way));
  const parts = cars.map((c, i) => windowOf(on[i] as CompiledTrack, c.nextGate));
  const levels = cars.map((c, i) => (track.hilly ? whereIs(on[i] as CompiledTrack, c.x, c.y, parts[i]).level : 0));
  const specs = cars.map((_, i) => specOf(state, i));
  const radii = specs.map((s) => s.radius);
  let oil = state.oil.map((o) => ({ ...o }));
  let rockets = state.rockets.map((r) => ({ ...r }));
  const gusts: number[] = [];
  const pushing = new Set<number>();
  // Drivers see what will be in their way when they get there.
  const seen = new Map<number, ReturnType<typeof solidParts>>();
  const ahead = track.movers.length
    ? (inTicks: number) => {
        // Looked up once for everyone, in steps of a twentieth of a second.
        const t = Math.round(inTicks / 3) * 3;
        let parts = seen.get(t);
        if (!parts) seen.set(t, (parts = solidParts(track, state.tick + t)));
        return parts;
      }
    : undefined;
  const drafts = track.paced ? cars.map((_, i) => draftOf(cars, i, levels)) : undefined;
  cars.forEach((c, i) => {
    const spec = specs[i] as TunedSpec;
    const part = parts[i];
    const track = on[i] as CompiledTrack;
    if (c.loop || (c.out ?? 0) > 0 || c.tip) delete c.drift;
    if (c.loop) return;
    if ((c.out ?? 0) > 0 || c.tip) {
      // Lying there or rolling over: nothing to steer, it slides to a stop.
      const slow = airborne(c.boost) ? 1 : c.tip ? 0.975 : 0.9;
      c.vx *= slow;
      c.vy *= slow;
      c.w *= slow;
      return;
    }
    const done = hasFinished(state, c) || (i === 0 && rolling);
    // Where there are gaps to jump, rolling on has to stay quick enough for them.
    const usual = done ? (track.risky ? SKILLS.easy : COOL_DOWN) : SKILLS[state.difficulty];
    const skill = i > 0 && !done && track.paced && slipsUp(state, i, c) ? { ...usual, pace: usual.pace * SLIP_PACE, cornerGrip: usual.cornerGrip * SLIP_PACE } : usual;
    let control = i === 0 && !rolling ? assisted(state, input) : autopilot(c, drafts?.[i] ? { ...spec, topSpeed: spec.topSpeed * (1 + DRAFT_TOP * drafts[i]) } : spec, track, skill, c.lane, ahead);
    if (done && rolling) control = { ...control, brake: Math.min(track.risky ? 3 * COOL_BRAKE : COOL_BRAKE, control.brake) };
    if (i > 0 && state.pickups !== 'off') {
      const view = { held: c.boost.held, airborne: airborne(c.boost), others: cars.filter((_, k) => k !== i), oil };
      control = { ...control, boost: wantsBoost(c, track, view) };
    }
    if (control.boost && c.boost.held) {
      const used = useBooster(c, spec, c.boost, i, track.paced);
      c.boost = used.boost;
      const g = track.windows ? { g: c.nextGate } : {};
      if (used.gust) gusts.push(i);
      if (used.oil) oil = [...oil, { ...used.oil, ...g }];
      if (used.rocket) rockets = [...rockets, { ...used.rocket, ...g, ...(c.way ? { way: c.way } : {}) }];
    }
    if (control.throttle > 0.3 && !control.brake) pushing.add(i);
    // Which way it wants to go: forwards, or back from standing.
    const wants = pushing.has(i) ? 1 : control.brake && c.vx * Math.cos(c.h) + c.vy * Math.sin(c.h) < 0.3 ? -1 : 0;
    const flies = aloft(c.boost, track.ground !== undefined);
    const drifts = i === 0 && !rolling && track.paced && c.boost.spin === 0 ? (flies ? (c.drift ?? 0) : driftOn(c, input, c.drift ?? 0)) : 0;
    if (drifts > 0) c.drift = drifts;
    else delete c.drift;
    if (flies && c.boost.spin === 0) return;
    // Tyres act against the ground, and a conveyor belt is moving ground: drive relative to it.
    const [gx, gy] = groundVelocity(track, c.x, c.y, part);
    c.vx -= gx;
    c.vy -= gy;
    // A spinning car cannot be steered or driven; it slides and turns.
    const beside = track.risky && whereIs(track, c.x, c.y, part).place !== 'road';
    const ground = beside ? groundBeside(track, spec, c.x, c.y) : spiked(groundFor(spec, (track.movers.length ? softAt(track, state.tick, c.x, c.y) : undefined) ?? surfaceAt(track, c.x, c.y, part), track.ground !== undefined, track.slides), c.boost);
    const mods = driveMods(c.boost, control.throttle > 0 && control.brake === 0 ? drafts?.[i] : 0, track.paced);
    // The automatic throttle keeps its foot down in a drift.
    if (drifts > 0) driftAlong(c, spec, state.autoThrottle || input.auto ? { ...input, throttle: 1 } : input, ground, dt, mods);
    else drive(c, spec, c.boost.spin > 0 ? NO_CONTROL : control, ground, dt, mods);
    if (c.boost.spin > 0) c.w = SPIN_RATE;
    else shake(c, ground.rough);
    // Beside a bridge a car is on the land as well: the slope up to the bridge is not under it.
    if (track.ground && (beside || laid(track, nearestSample(track, c.x, c.y, part)))) {
      // Downhill, whichever way that is.
      const { gx: sx, gy: sy } = groundAt(track.ground, c.x, c.y);
      // Uphill a strong motor and a short gear hold on better.
      const steep = Math.min(MAX_PULL, Math.hypot(sx, sy));
      const climbs = (sx * Math.cos(c.h) + sy * Math.sin(c.h)) * (wants || 1) > 0;
      // With its foot down a slow car always gets up: nobody is caught in a hollow with loose ground.
      const holds = climbs && wants ? holdsOn(c, spec.grip * ground.grip, steep) : 1;
      const pull = (GRAVITY * dt * holds * (climbs ? Math.min(1.12, (PULLS / spec.accel) ** 2) : 1) * steep) / (Math.hypot(sx, sy) || 1);
      c.vx -= sx * pull;
      c.vy -= sy * pull;
    } else if (track.hilly) {
      const { rise, dir, tilt: bank } = slopeAt(track, c.x, c.y, part);
      const tilt = track.sways.length ? bank + swayAt(track, nearestSample(track, c.x, c.y, part), state.tick) : bank;
      const steep = Math.max(-MAX_PULL, Math.min(MAX_PULL, rise));
      // In reverse only its front wheels would hold on up a ramp: on the new places it still gets up.
      const backs = track.ground && wants < 0 && steep * (dir[0] * Math.cos(c.h) + dir[1] * Math.sin(c.h)) < 0;
      const pull = GRAVITY * steep * dt * (backs ? holdsOn(c, spec.grip * ground.grip, Math.abs(steep)) : 1);
      c.vx -= dir[0] * pull;
      c.vy -= dir[1] * pull;
      if (tilt) {
        // Down a bank, towards its lower edge: that is what holds a car in a banked bend.
        const side = (GRAVITY * tilt * dt) / Math.sqrt(1 + tilt * tilt);
        c.vx += dir[1] * side;
        c.vy -= dir[0] * side;
      }
    }
    c.vx += gx;
    c.vy += gy;
  });
  // Gusts act together, on everyone but the one who let them off, and clear the road around.
  for (const k of gusts) {
    const from = cars[k] as CarState;
    cars.forEach((c, i) => {
      if (i !== k && !airborne(c.boost) && !c.out && !c.loop && !apart(levels, i, k)) blow(c, from.x, from.y, (specs[i] as TunedSpec).mass);
    });
    oil = oil.filter((o) => Math.hypot(o.x - from.x, o.y - from.y) >= FAN_RADIUS || !sameLayer(track, from, o));
  }
  // Whoever is in a loop has left the road: nothing there touches it.
  const riding = cars.map((c) => c.loop);
  for (const c of cars) if (c.loop) c.vx = c.vy = 0;
  const speeds = cars.map((c) => [c.vx, c.vy] as const);
  const { windows } = track;
  const wallsOf = (i: number) => {
    const t = on[i] as CompiledTrack;
    return (t.windows as NonNullable<typeof windows>)[(cars[i] as CarState).nextGate]!.walls;
  };
  // High in the air a car passes over the barriers, not over what stands on the road.
  const over = cars.map((c) => track.paced && c.boost.z > OVER_BARRIERS);
  moveAll(
    cars,
    radii,
    windows ? (i) => (riding[i] ? [] : over[i] ? wallsOf(i).filter((w) => w.round) : wallsOf(i)) : track.walls,
    dt,
    cars.map((c) => aloft(c.boost, track.ground !== undefined) || Boolean(c.out) || Boolean(c.loop)),
    specs.map((s) => s.mass),
    cars.map((c, i) => (on[i] as CompiledTrack).tangent[nearestSample(on[i] as CompiledTrack, c.x, c.y, parts[i])] as Vec2),
    levels
  );
  if (track.ground)
    for (const i of pushing) {
      const c = cars[i] as CarState;
      if (c.out || c.tip || c.loop || airborne(c.boost)) continue;
      const near = wallsNear(wallsOf(i), c.x, c.y, 0.5);
      const how = near.length ? (track.slides ? slidesOn : slipsPast)(on[i] as CompiledTrack, c, radii[i] as number, near, dt, parts[i]) : undefined;
      if (how === 'past') collide(c, radii[i] as number, near);
      else if (how === 'wedged') c.out = OUT_SHORT;
    }
  // A computer driver that has come to a stand against something out there is taken back, too.
  if (track.ground)
    cars.forEach((c, i) => {
      if (i === 0 || c.out || c.tip || c.loop || airborne(c.boost) || Math.hypot(c.vx, c.vy) > 0.1) return;
      const near = wallsNear(wallsOf(i), c.x, c.y, (radii[i] as number) + 0.04);
      if (near.length && whereIs(on[i] as CompiledTrack, c.x, c.y, parts[i]).place === 'beside') c.out = OUT_SHORT;
    });
  // Leaps end at the walls and fences around the place.
  if (track.paced) {
    const { minX, maxX, minY, maxY } = track.bounds;
    const out = around(track);
    for (const c of cars) {
      if (c.x < minX - out || c.x > maxX + out) c.vx *= -0.3;
      if (c.y < minY - out || c.y > maxY + out) c.vy *= -0.3;
      c.x = Math.max(minX - out, Math.min(maxX + out, c.x));
      c.y = Math.max(minY - out, Math.min(maxY + out, c.y));
    }
  }
  for (const p of track.movers.length ? solidParts(track, state.tick + 1) : [])
    cars.forEach((c, i) => {
      // Behind the results the player's car rolls on undisturbed.
      if (rolling && i === 0) return;
      if (!riding[i] && !((c.out ?? 0) > 0) && touches(p, (levels[i] as number) + c.boost.z) && bump(c, radii[i] as number, p)) {
        // Whatever pushes a car, the barriers have the last word.
        const r = radii[i] as number;
        collide(c, r, wallsNear(windows ? wallsOf(i) : track.walls, c.x, c.y, r));
      }
    });
  if (track.ways.length)
    cars.forEach((c, i) => {
      if (riding[i]) return;
      const way = (c.out ?? 0) > 0 ? (c.way ?? 0) : wayAt(track, c.way ?? 0, c.x, c.y, c.nextGate);
      if (way === (c.way ?? 0)) return;
      if (way) {
        c.way = way;
        // A gate at its mouth can lie where the car was still on the road: it counts as passed (a second one: `flewPast`). Never more than what lies right there:
        // who drives backwards comes in at the other end, or with gates still to go.
        const { track: own, from, to, mouth } = track.ways[way - 1] as CompiledTrack['ways'][number];
        const here = nearestSample(own, c.x, c.y, [from, to - from]);
        const due = own.gateSample[c.nextGate] as number;
        if (c.lap > 0 && c.nextGate !== 0 && here < mouth + MOUTH && due >= from - MOUTH && due <= here) c.nextGate = Math.min(gateAfter(own, here) || c.nextGate, c.nextGate + 1);
      } else delete c.way;
      on[i] = trackOn(track, way);
      parts[i] = windowOf(on[i], c.nextGate);
    });
  if (track.loops.length)
    cars.forEach((c, i) => {
      if (riding[i] || airborne(c.boost) || (c.out ?? 0) > 0 || c.tip) return;
      const ride = enters(on[i] as CompiledTrack, c, before[i] as Vec2, radii[i] as number, parts[i]);
      if (ride) c.loop = ride;
    });
  cars.forEach((c, i) => {
    if (c.loop) {
      follow(on[i] as CompiledTrack, c, dt);
      c.boost = tickBoost(c.boost, dt);
      return;
    }
    let drop = 0;
    const part = parts[i];
    const track = on[i] as CompiledTrack;
    const falling = c.boost.vz;
    const flew = airborne(c.boost);
    if (track.hilly) {
      const [px, py] = before[i] as readonly [number, number];
      drop = (levels[i] as number) - whereIs(track, c.x, c.y, part).level;
      const rise = -drop - c.boost.z;
      const near = rise > 0 && !track.ground ? nearestSample(track, px, py, part) : 0;
      const t = track.tangent[near] as Vec2;
      const along = (c.x - px) * t[0] + (c.y - py) * t[1];
      const across = (c.x - px) * -t[1] + (c.y - py) * t[0];
      const may = CLIMB * (Math.abs(along) + Math.abs(across * (track.tilt[near] as number)));
      if (!track.ground && rise > may + 1e-6) {
        // Up against the face of a step (from below, so backwards or from beside): it is a wall.
        const most = levels[i]! + c.boost.z + may;
        const back = whereIs(track, px + along * t[0], py + along * t[1], part).level > most;
        const s = back ? Math.sign(along) : Math.sign(across);
        const [nx, ny] = back ? [-s * t[0], -s * t[1]] : [s * t[1], -s * t[0]];
        c.x = px;
        c.y = py;
        const r = radii[i] as number;
        const [wx, wy] = [px - nx * r * 0.999, py - ny * r * 0.999];
        collide(c, r, [{ ax: wx + ny * r, ay: wy - nx * r, bx: wx - ny * r, by: wy + nx * r }], t);
        drop = 0;
      }
    }
    if (track.ground) {
      const [px, py] = before[i] as readonly [number, number];
      const near = nearestSample(track, px, py, part);
      const steep = laid(track, near) ? groundAt(track.ground, px, py) : bridgeSlope(track, near);
      const climb = Math.max(-3, Math.min(3, steep.gx * c.vx + steep.gy * c.vy));
      // What counts on touching down is how fast it meets the slope it lands on.
      const meets = flew ? c.boost.vz - climb : 0;
      const hops = aloft(c.boost, true);
      c.boost = rideLand(c.boost, dt, drop, climb);
      mishaps(track, trackById(state.track), c, part, speeds[i] as Vec2, hops && !airborne(c.boost) ? meets : 0, i > 0);
      return;
    }
    let climb = 0;
    if (drop > EDGE_DROP && !flew) {
      const [px, py] = before[i] as readonly [number, number];
      const { rise, dir } = slopeAt(track, px, py, part);
      climb = Math.max(0, Math.min(MAX_PULL, rise)) * (c.vx * dir[0] + c.vy * dir[1]);
    }
    c.boost = tickBoost(c.boost, dt, drop, climb);
    mishaps(track, trackById(state.track), c, part, speeds[i] as Vec2, flew && !airborne(c.boost) ? falling : 0, i > 0);
  });
  // Ramps: a car on the ground that crosses the top edge in the driving direction takes off.
  cars.forEach((c, i) => {
    if (c.loop || riding[i]) return;
    const [px, py] = before[i] as readonly [number, number];
    const { ramps, windows, centre } = on[i] as CompiledTrack;
    for (const r of ramps) {
      const part = windows ? (parts[i] as Window) : undefined;
      if (part && (((r.sample - part[0]) % centre.length) + centre.length) % centre.length >= part[1]) continue;
      if (r.every && !inBeat(r.every, state.tick)) continue;
      if (crossesForward(px, py, c.x, c.y, r.edge)) c.boost = r.kick ? bounce(c.boost, r.kick) : takeOff(c.boost, c.vx * r.dir[0] + c.vy * r.dir[1], r.height);
    }
  });
  // Pads: a car on the ground and without a booster takes one; the pad refills after a while.
  let rngState = state.rng;
  let pads = state.pads.map((p) => Math.max(0, p - 1));
  if (state.pickups !== 'off' && pads.length) {
    const where = padPositions(track, track.pads);
    pads = pads.map((cool, k) => {
      if (cool > 0) return cool;
      const [px, py] = where[k] as readonly [number, number];
      const { sample } = track.pads[k] as { sample: number };
      const m = track.centre.length;
      const near = (i: number) => {
        const part = parts[i];
        if (cars[i]?.way) return false;
        return !part || (((sample - part[0]) % m) + m) % m < part[1];
      };
      const taker = cars.find((c, i) => !c.boost.held && !c.loop && !airborne(c.boost) && !((c.out ?? 0) > 0) && near(i) && Math.hypot(c.x - px, c.y - py) < PAD_RADIUS + (radii[i] as number) * 0.5);
      if (!taker) return 0;
      let kind = track.pads[k]!.kind;
      if (state.pickups === 'random') {
        const rng = createRngFromState(rngState);
        kind = BOOSTERS[rng.int(0, BOOSTERS.length - 1)] as typeof kind;
        rngState = rng.state();
      }
      taker.boost = { ...taker.boost, held: kind };
      return PAD_RESPAWN;
    });
  }
  // Oil and tape: a puddle takes the grip of everyone who crosses it, a strip sticks to the first car.
  oil = oil.filter((o) => {
    for (const [i, c] of cars.entries()) {
      if (c.loop || !onOil(c, radii[i] as number, c.boost, o) || !sameLayer(track, c, o)) continue;
      const met = crossOil(c, c.boost, o);
      c.boost = met.boost;
      if (met.gone) return false;
    }
    return true;
  });
  oil = oil.map((o) => ({ ...o, t: o.t - 1 })).filter((o) => o.t > 0);
  // Rockets fly on, bounce once, and hit the first car in their way.
  rockets = rockets.flatMap((fired) => {
    const own = trackOn(track, fired.way);
    const windows = own.windows;
    const r = fired.seeks ? seek(fired, own.path, nearestSample(own, fired.x, fired.y, fired.g === undefined ? undefined : windowOf(own, fired.g)), cars.filter((c, i) => i !== fired.owner && !airborne(c.boost) && !c.out && !c.loop && !c.boost.safe && sameLayer(track, c, fired)), dt) : fired;
    const walls = windows && r.g !== undefined ? (windows[r.g] ?? { walls: own.walls }).walls : own.walls;
    // It flies straight on under a loop, over the barrier between its lanes.
    const moved = moveRocket(r, own.loops.length ? walls.filter((w) => !w.lane) : walls, dt);
    // Off the track through an opening it is gone, too.
    const b = track.bounds;
    const spare = around(track);
    if (!moved || moved.x < b.minX - spare || moved.x > b.maxX + spare || moved.y < b.minY - spare || moved.y > b.maxY + spare) return [];
    if (moved.g !== undefined) moved.g = gateAfter(own, nearestSample(own, moved.x, moved.y, windowOf(own, moved.g)));
    if (moved.seeks && moved.g !== undefined) {
      const way = wayAt(track, moved.way ?? 0, moved.x, moved.y, moved.g);
      if (way) moved.way = way;
      else delete moved.way;
    }
    const hit = cars.findIndex((c, i) => rocketHits(moved, c, radii[i] as number, c.boost, i) && !c.out && !c.loop && sameLayer(track, c, moved));
    if (hit >= 0) {
      const c = cars[hit] as CarState;
      c.boost = applyHit(c, c.boost, track.paced);
      return [];
    }
    return [moved];
  });
  const tick = state.tick + 1;
  cars.forEach((c, i) => {
    // Round and round a loop leads past the same places twice.
    if (riding[i] || c.loop) return;
    const [px, py] = before[i] as readonly [number, number];
    const own = trackOn(track, c.way);
    const gate = own.gates[c.nextGate];
    if (gate && (crossesForward(px, py, c.x, c.y, gate) || flewPast(own, c))) {
      // A car that has finished rolls on through the gates (they tell where it is), its laps no longer count.
      if (c.nextGate === 0 && !hasFinished(state, c)) {
        if (c.lap > 0) c.lapEnds = [...c.lapEnds, tick];
        c.lap += 1;
      }
      c.nextGate = (c.nextGate + 1) % track.gates.length;
      delete c.falls;
    }
  });
  const player = cars[0] as CarState;
  const phase: Phase = player.lap > state.laps || tick >= MAX_TICKS ? 'finished' : 'running';
  return { ...state, tick, cars, phase, pads, oil, rockets, rng: rngState };
}

/** How far behind a car a rocket that follows the road is announced, in samples (0.1 m): about two seconds before it arrives. */
const WARN = 150;

/** Is somebody's rocket on its way to the player's car, close behind and with nobody in between? */
export function rocketComing(state: RaceState): boolean {
  const track = trackById(state.track);
  const at = (o: { readonly x: number; readonly y: number; readonly way?: number }, g: number) => nearestSample(trackOn(track, o.way), o.x, o.y, windowOf(trackOn(track, o.way), g));
  const me = state.cars[0] as CarState;
  if (state.phase !== 'running' || me.out || me.boost.safe) return false;
  return state.rockets.some((r) => {
    if (!r.seeks || r.owner === 0 || r.g === undefined) return false;
    const m = trackOn(track, me.way).centre.length;
    const from = at(r, r.g);
    const far = (c: CarState) => (c.way === r.way ? (at(c, c.nextGate) - from + m) % m : Infinity);
    const mine = far(me);
    return mine < WARN && !state.cars.some((c, i) => i > 0 && i !== r.owner && !c.out && !airborne(c.boost) && !c.boost.safe && far(c) < mine);
  });
}

/** The slipstream each car drives in, 0 … 1 (none on the earlier layouts). */
export function draftsOf(state: RaceState): number[] {
  const track = trackById(state.track);
  if (!track.paced) return state.cars.map(() => 0);
  const levels = state.cars.map((c) => (track.hilly ? whereIs(trackOn(track, c.way), c.x, c.y, windowOf(trackOn(track, c.way), c.nextGate)).level : 0));
  return state.cars.map((_, i) => draftOf(state.cars, i, levels));
}

/** Mistakes of a computer driver per lap, on average, and what is left of its pace while it makes one (two gates long). */
const SLIPS = { easy: 1.4, medium: 1, hard: 0.6 } as const;
const SLIP_PACE = 0.6;

/**
 * Computer drivers misjudge something now and then on the newer tracks: they brake too early and too long. Drawn from the seed for every
 * driver, lap and pair of gates, the same whoever leads: without it nobody as quick as they are could ever make up for a mistake.
 */
export function slipsUp(state: Pick<RaceState, 'seed' | 'difficulty' | 'track'>, i: number, c: Pick<CarState, 'lap' | 'nextGate'>): boolean {
  if (c.lap === 0) return false;
  const pairs = Math.ceil(trackById(state.track).gates.length / 2);
  return createRng((state.seed ^ Math.imul(i * 4099 + c.lap * 131 + (c.nextGate >> 1) + 1, 0x9e3779b1)) >>> 0).next() < SLIPS[state.difficulty] / pairs;
}

/** Did a car pass its next gate beside the posts, over an open edge, and is it back on the road just behind it? */
function flewPast(track: CompiledTrack, c: CarState): boolean {
  // On another way it may still be in the air: its first gate can lie where the car has already left the road for it.
  if (!(track.risky || c.way) || c.lap === 0 || (c.out ?? 0) > 0 || (airborne(c.boost) && !c.way)) return false;
  const part = windowOf(track, c.nextGate);
  const m = track.centre.length;
  const past = (((nearestSample(track, c.x, c.y, part) - (track.gateSample[c.nextGate] as number)) % m) + m) % m;
  return past >= 2 && past < (c.way ? 40 : 12) && whereIs(track, c.x, c.y, part).place === 'road';
}

/** So many samples (0.1 m) before and behind it the mouth of another way still counts as one. */
const MOUTH = 12;

/** The gate a car at this sample passes next. */
function gateAfter(track: CompiledTrack, sample: number): number {
  const g = track.gateSample.findIndex((s) => s > sample);
  return g < 0 ? 0 : g;
}

/** Are two cars on roads one above the other? */
const apart = (levels: readonly number[], i: number, k: number): boolean => Math.abs((levels[i] as number) - (levels[k] as number)) > LAYER;

/** Do a car and a thing on the track lie on the same level of the road? */
function sameLayer(track: CompiledTrack, car: CarState, o: { readonly x: number; readonly y: number; readonly g?: number }): boolean {
  if (!track.windows || o.g === undefined) return true;
  return Math.abs(heightAt(track, car.x, car.y, windowOf(track, car.nextGate)) - heightAt(track, o.x, o.y, windowOf(track, o.g))) < LAYER;
}

/** Does a sample lie in a part of a track with `m` samples? */
const within = ([from, count]: Window, sample: number, m: number): boolean => (((sample - from) % m) + m) % m < count;

/** So many samples before a fork a car starts again. */
const BEFORE_FORK = 12;

/** Everything that goes wrong for one car in this tick, and its way back. `landed`: the falling speed it touched down with (0 = did not). */
function mishaps(track: CompiledTrack, main: CompiledTrack, c: CarState, part: Window | undefined, speed: Vec2, landed: number, computer: boolean): void {
  if (c.out) {
    c.out += c.out > 0 ? -1 : 1;
    if (c.out === 0) delete c.out;
  }
  if (c.out === 1 && c.way) {
    // Another way is a risk: whoever comes off it starts again on the road before the fork.
    const { leaves } = main.ways[c.way - 1] as CompiledTrack['ways'][number];
    // The line counts as the end of the lap here: whoever has only that gate left passes those behind the fork again, too.
    const g = (main.gateSample[c.nextGate] as number) || main.centre.length;
    if (g > leaves) c.nextGate = gateAfter(main, leaves);
    // Who came in backwards at its end has its next gate elsewhere: back there.
    const near = windowOf(main, c.nextGate);
    if (main.paced && near && !within(near, leaves - BEFORE_FORK, main.centre.length)) setBack(main, c, near, false, main.gateSample[c.nextGate]);
    else putDown(main, c, leaves - BEFORE_FORK);
    delete c.way;
    c.boost = { ...NO_BOOST, held: c.boost.held };
    c.out = -BACK_TICKS;
    delete c.tip;
    return;
  }
  if (c.out === 1) {
    const over = (c.falls ?? 0) >= MAX_FALLS;
    const i = setBack(track, c, part, over, track.gateSample[c.nextGate]);
    // Set down behind a gap with a gate in it: that gate counts as passed. (The line has to be driven over.)
    if (over && c.nextGate !== 0) {
      const m = track.centre.length;
      if ((((i - (track.gateSample[c.nextGate] as number)) % m) + m) % m < (track.paced ? m / 4 : 60)) c.nextGate = gateAfter(track, i);
    }
    // Set back to the run-up of a loop: the gates it flew past on the way are before it again.
    const next = atRunUp(track, i) ? gateAfter(track, i) : 0;
    if (next && next < c.nextGate) c.nextGate = next;
    c.boost = { ...NO_BOOST, held: c.boost.held };
    c.out = -BACK_TICKS;
    delete c.tip;
    return;
  }
  if (c.tip) {
    c.tip -= 1;
    if (c.tip === 0) {
      delete c.tip;
      // Back on its wheels, facing the way the race goes.
      const t = track.tangent[nearestSample(track, c.x, c.y, part)] as Vec2;
      c.h = Math.atan2(t[1], t[0]);
      c.w = 0;
    }
  } else if (!((c.out ?? 0) > 0) && !airborne(c.boost) && (landed ? landsBadly(c, landed) : knockedOver(c, c.vx - speed[0], c.vy - speed[1]))) c.tip = TIP_TICKS;
  if (!track.risky || (c.out ?? 0) > 0 || (airborne(c.boost) && (!track.paced || c.boost.vz > 0))) return;
  const here = whereIs(track, c.x, c.y, part);
  // On the land anybody may leave the road and come back to it further on.
  if (track.ground && here.place === 'beside' && goesOnAhead(track, main, c, part, here.level)) return;
  if (computer && here.place === 'beside' && !airborne(c.boost) && walledOff(track, c, part)) {
    c.out = OUT_SHORT;
    return;
  }
  if (here.place !== 'lost') return;
  if (track.paced && goesOnAhead(track, main, c, part, here.level)) return;
  if (!airborne(c.boost)) {
    c.out = track.paced ? OUT_SHORT : OUT_TICKS;
    c.falls = (c.falls ?? 0) + 1;
  }
}

/** A car beside its road that touches the road again a little further on goes on there: the gates it left out count as passed. */
function goesOnAhead(track: CompiledTrack, main: CompiledTrack, c: CarState, part: Window | undefined, level: number): boolean {
  if (c.lap === 0 || c.nextGate === 0) return false;
  const from = c.way ? (main.ways[c.way - 1] as CompiledTrack['ways'][number]).leaves : nearestSample(track, c.x, c.y, part);
  // Not for who has driven backwards past gates it has still to come to.
  if (from > (main.gateSample[c.nextGate] as number) + cutOf(main)) return false;
  const height = level + c.boost.z;
  const to = landsAhead(main, c.x, c.y, height, from);
  if (!to) return false;
  const gate = gateAfter(main, to.sample);
  if (gate !== 0 && gate <= c.nextGate) return false;
  c.nextGate = gate;
  delete c.way;
  delete c.falls;
  c.boost = { ...c.boost, z: Math.max(0, height - to.level) };
  return true;
}

/** One tick further round the loop; behind it the car stands on the lane out, as fast as it went in. */
function follow(track: CompiledTrack, c: CarState, dt: number): void {
  const ride = c.loop as LoopRide;
  const next = rideOn(track, ride, dt);
  const spot = loopSpot(track, next ?? { ...ride, a: 2 * Math.PI });
  const [fx, fy] = [Math.cos(spot.h), Math.sin(spot.h)];
  Object.assign(c, { x: spot.x, y: spot.y, h: spot.h, vx: fx * spot.speed, vy: fy * spot.speed, w: 0 });
  if (next) c.loop = next;
  else delete c.loop;
}

/** A bridge that drops by more than this from sample to sample ends there in an edge, m. */
const LEDGE = 0.1;
/** Steepness of a bridge along the road, as a slope towards x and y. An edge is no slope: what leaves it flies on as it came. */
function bridgeSlope(track: CompiledTrack, i: number): { readonly gx: number; readonly gy: number } {
  const m = track.centre.length;
  const t = track.tangent[i] as Vec2;
  const z = (k: number) => track.height[(i + k + m) % m] as number;
  const steps = [z(0) - z(-1), z(1) - z(0)].filter((s) => s > -LEDGE);
  const rise = steps.reduce((a, b) => a + b, 0) / (0.1 * (steps.length || 1));
  return { gx: t[0] * rise, gy: t[1] * rise };
}

/** How much of a slipstream car `i` drives in, 0 … 1: behind any car on the same road, not under or over it. */
function draftOf(cars: readonly CarState[], i: number, levels: readonly number[]): number {
  const c = cars[i] as CarState;
  if (airborne(c.boost) || c.out || c.tip || c.loop) return 0;
  return Math.max(0, ...cars.map((o, k) => (k === i || o.out || o.loop || airborne(o.boost) || apart(levels, i, k) ? 0 : draftBehind(c, o))));
}

/** Duration of each completed lap of a car in ticks. The first lap starts at the start signal (tick 0). */
export function lapTimes(state: RaceState, index = 0): number[] {
  const ends = state.cars[index]?.lapEnds ?? [];
  return ends.map((end, i) => end - (i === 0 ? 0 : (ends[i - 1] as number)));
}

/**
 * How far a car has come, in gates (laps × gates + gates this lap + the fraction to the next gate, by centreline
 * samples); negative on the grid behind the line. Finished cars rank by their finishing tick instead (see `standings`).
 */
export function progress(state: RaceState, index: number): number {
  const car = state.cars[index];
  const track = trackOn(trackById(state.track), car?.way);
  if (!car) return 0;
  const g = track.gates.length;
  const m = track.centre.length;
  // Before the first crossing: the share of a lap still to go to the line, negative, so the grid ranks front to back.
  if (car.lap === 0) return -((m - nearestSample(track, car.x, car.y, windowOf(track, car.nextGate))) % m) / m;
  const passed = (car.lap - 1) * g + (car.nextGate === 0 ? g : car.nextGate);
  const from = track.gateSample[(car.nextGate + g - 1) % g] as number;
  const to = track.gateSample[car.nextGate] as number;
  const span = (to - from + m) % m || m;
  const at = (nearestSample(track, car.x, car.y, windowOf(track, car.nextGate)) - from + m) % m;
  return passed + Math.min(0.999, Math.max(0, at / span));
}

/** Car indices in race order: finished cars by finishing tick, then the rest by progress (ties: lower index first). */
export function standings(state: RaceState): number[] {
  const finishedAt = (i: number): number => {
    const c = state.cars[i] as CarState;
    return hasFinished(state, c) ? (c.lapEnds[c.lapEnds.length - 1] as number) : Infinity;
  };
  const prog = state.cars.map((_, i) => progress(state, i));
  return state.cars
    .map((_, i) => i)
    .sort((a, b) => finishedAt(a) - finishedAt(b) || (prog[b] as number) - (prog[a] as number) || a - b);
}

/** The player's place (1-based) in the current standings. */
export const playerPlace = (state: RaceState): number => standings(state).indexOf(0) + 1;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const finite = (v: unknown, bound = 1e6): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= bound;
const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

function validBoost(b: unknown, paced: boolean, high = 4): boolean {
  if (!isObj(b)) return false;
  if (b.held !== null && !isOneOf(b.held, BOOSTERS)) return false;
  if (!int(b.turbo, 0, paced ? BLAST_TICKS : TURBO_TICKS) || !int(b.slick, 0, SLICK_TICKS) || !int(b.spin, 0, SPIN_TICKS)) return false;
  if (!(Object.keys(TIMED) as (keyof typeof TIMED)[]).every((k) => b[k] === undefined || int(b[k], 1, TIMED[k]))) return false;
  return finite(b.z, high) && b.z >= 0 && finite(b.vz, 2.5 * high);
}

/** How far outside the track's bounds oil and rockets may be, m: a car can use a booster on the verge. */
const around = (track: CompiledTrack): number => (track.ground ? 1 : track.paced ? track.verge + 1.5 : 1);

/** How far outside the track's bounds a car may be, m: one that flew off an edge comes down there. */
const EDGE = 6;

function validCar(p: unknown, track: CompiledTrack, laps: number, tick: number, isPlayer: boolean): boolean {
  if (!isObj(p) || typeof p.car !== 'string' || !(CAR_IDS as readonly string[]).includes(p.car)) return false;
  const b = track.bounds;
  if (!finite(p.x) || !finite(p.y) || p.x < b.minX - EDGE || p.x > b.maxX + EDGE || p.y < b.minY - EDGE || p.y > b.maxY + EDGE) return false;
  if ((p.out !== undefined && (!int(p.out, -BACK_TICKS, OUT_TICKS) || p.out === 0)) || (p.tip !== undefined && !int(p.tip, 1, TIP_TICKS)) || (p.falls !== undefined && !int(p.falls, 1, 1000))) return false;
  if (p.way !== undefined && !int(p.way, 1, track.ways.length)) return false;
  if (p.drift !== undefined && !(isPlayer && track.paced && int(p.drift, 1, DRIFT_TICKS))) return false;
  if (p.loop !== undefined && !validRide(p.loop, typeof p.way === 'number' ? trackOn(track, p.way) : track)) return false;
  if (!finite(p.h, 4) || !finite(p.vx, 100) || !finite(p.vy, 100) || !finite(p.w, 100)) return false;
  if (!finite(p.lane, MAX_LANE) || (isPlayer && p.lane !== 0)) return false;
  // Out of the trees it is a long way down.
  if (!validBoost(p.boost, track.paced, track.ground ? 10 : 4)) return false;
  if (!int(p.nextGate, 0, track.gates.length - 1) || !int(p.lap, 0, laps + 1)) return false;
  const ends = p.lapEnds;
  if (!Array.isArray(ends) || ends.length > laps) return false;
  let prev = 0;
  for (const e of ends) {
    if (!int(e, prev + 1, tick)) return false;
    prev = e;
  }
  // Completed laps follow from laps started.
  return ends.length === Math.max(0, p.lap - 1);
}

export function isValidState(value: unknown): value is RaceState {
  try {
    if (!isObj(value) || value.v !== STATE_VERSION) return false;
    if (!int(value.seed, 0, 0xffffffff) || typeof value.track !== 'string' || !TRACK_IDS.includes(value.track)) return false;
    if (!(LAP_CHOICES as readonly unknown[]).includes(value.laps)) return false;
    const laps = value.laps as number;
    if (!isOneOf(value.mode, MODES) || !isOneOf(value.difficulty, DIFFICULTIES)) return false;
    if (value.phase !== 'ready' && value.phase !== 'countdown' && value.phase !== 'running' && value.phase !== 'finished') return false;
    if (!int(value.countdown, 0, COUNTDOWN_TICKS) || (value.phase === 'countdown') !== (value.countdown > 0)) return false;
    if (!int(value.tick, 0, MAX_TICKS)) return false;
    const track = trackById(value.track);
    const cars = value.cars;
    if (!Array.isArray(cars)) return false;
    const expected = value.mode === 'time' ? [1] : OPPONENT_CHOICES.map((n) => n + 1);
    if (!expected.includes(cars.length)) return false;
    const tick = value.tick;
    if (!cars.every((c, i) => validCar(c, track, laps, tick, i === 0))) return false;
    const player = cars[0] as { lap: number };
    if ((value.phase === 'finished') !== (player.lap > laps || value.tick >= MAX_TICKS)) return false;
    if (typeof value.autoThrottle !== 'boolean') return false;
    const mods = value.mods;
    if (!isObj(mods) || !SLOTS.every((k) => isOneOf(mods[k], PARTS[k]))) return false;
    if (!isOneOf(value.pickups, PICKUP_MODES) || (value.mode === 'time' && value.pickups !== 'off')) return false;
    const pads = value.pads;
    if (!Array.isArray(pads) || pads.length !== (value.pickups === 'off' ? 0 : track.pads.length) || !pads.every((p) => int(p, 0, PAD_RESPAWN))) return false;
    const b = track.bounds;
    const spare = around(track);
    const inside = (o: Record<string, unknown>) => finite(o.x) && finite(o.y) && o.x >= b.minX - spare && o.x <= b.maxX + spare && o.y >= b.minY - spare && o.y <= b.maxY + spare;
    const gateOk = (g: unknown) => g === undefined || int(g, 0, track.gates.length - 1);
    const oil = value.oil;
    if (!Array.isArray(oil) || oil.length > 64 || !oil.every((o) => isObj(o) && inside(o) && int(o.t, 1, OIL_TICKS) && gateOk(o.g) && (o.tape === undefined || o.tape === true))) return false;
    const rockets = value.rockets;
    if (!Array.isArray(rockets) || rockets.length > 64) return false;
    if (!rockets.every((r) => isObj(r) && inside(r) && finite(r.vx, 100) && finite(r.vy, 100) && (r.seeks === undefined || (r.seeks === true && track.paced)) && int(r.t, 1, r.seeks ? SEEK_TICKS : ROCKET_TICKS) && (r.way === undefined || (r.seeks === true && int(r.way, 1, track.ways.length))) && int(r.owner, 0, cars.length - 1) && typeof r.bounced === 'boolean' && gateOk(r.g))) return false;
    if (!int(value.rng, 0, 0xffffffff)) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Older saves → version 7. Version 1 (R1: time trial, one `player`) keeps the R1 track layout its gates refer to;
 * version 2 (R2: no boosters) gains booster fields with boosters off; version 3 (R3–R6: no garage) gets standard parts;
 * version 4 (R7–R22) only lacks what may be absent: rockets that follow the road and the time after a hit.
 * Version 5 (R24–R29) only lacks rides through a loop, version 6 (R30) drifts that go on. Each continues exactly as it was.
 */
export function migrateState(state: unknown, fromVersion: number): RaceState | undefined {
  try {
    if (!isObj(state) || !isOneOf(fromVersion, [1, 2, 3, 4, 5, 6] as const)) return undefined;
    let s: Record<string, unknown> = state;
    if (fromVersion === 1) {
      if (!isObj(state.player)) return undefined;
      const { player, lapEnds, track, ...rest } = state;
      // Gates are numbered from the start/finish line, so the save keeps the layout it was made on.
      const layout = typeof track === 'string' ? (V1_TRACKS[track] ?? track) : track;
      s = { ...rest, track: layout, mode: 'time', difficulty: 'medium', cars: [{ ...player, lapEnds, lane: 0 }] };
    }
    if (fromVersion <= 2) {
      const cars = Array.isArray(s.cars) ? s.cars.map((c: unknown) => (isObj(c) ? { ...c, boost: { ...NO_BOOST } } : c)) : s.cars;
      s = { ...s, cars, pickups: 'off', pads: [], oil: [], rockets: [], rng: typeof s.seed === 'number' ? s.seed : 0 };
    }
    const next = { ...s, v: STATE_VERSION, ...(fromVersion < 4 ? { mods: { ...STANDARD_MODS } } : {}) };
    return isValidState(next) ? next : undefined;
  } catch {
    return undefined;
  }
}
