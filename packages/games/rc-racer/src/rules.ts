/**
 * Race rules (pure): race state as plain JSON, a fixed-step `step(state, input)`, checkpoint gates in order, lap
 * counting, computer drivers and positions. The view drives `step` at 60 Hz and interpolates for rendering; tests drive
 * it directly. Car 0 is always the player.
 */
import { createRng, createRngFromState, isOneOf } from '@wp/game-core';
import { autopilot, SKILLS, wantsBoost } from './ai';
import {
  airborne,
  applyHit,
  BOOSTERS,
  driveMods,
  moveRocket,
  NO_BOOST,
  OIL_TICKS,
  onOil,
  PAD_RADIUS,
  PAD_RESPAWN,
  padPositions,
  PICKUP_MODES,
  ROCKET_TICKS,
  rocketHits,
  SLICK_TICKS,
  SPIN_RATE,
  SPIN_TICKS,
  takeOff,
  tickBoost,
  TURBO_TICKS,
  useBooster,
  type CarBoost,
  type Oil,
  type PickupMode,
  type Rocket
} from './boosters';
import { CAR_IDS, type CarId } from './cars';
import { ENVIRONMENTS, type Environment } from './environments';
import { groundFor, PARTS, SLOTS, STANDARD_MODS, tunedSpec, type Mods, type TunedSpec } from './garage';
import { autoPedals, crossesForward, drive, HZ, moveAll, shake, wantsDrift, type CarBody, type DriveInput } from './physics';
import { compileTrack, groundVelocity, heightAt, nearestSample, slopeAt, surfaceAt, type CompiledTrack, type TrackDef, type Vec2 } from './track';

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

export const STATE_VERSION = 4;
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
/** Ground that rises by more than this share of the way driven is a face, not a slope: a car cannot climb it. */
const CLIMB = 0.6;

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

/** The input the simulation sees after assists: with automatic throttle the car minds the gas unless the player brakes; brake and steering together make a slide. */
export function assisted(state: RaceState, input: DriveInput): DriveInput {
  const car = playerOf(state);
  if (wantsDrift(car, input)) return { ...input, drift: true };
  if (!(state.autoThrottle || input.auto) || input.brake > 0) return input;
  const spec = specOf(state, 0);
  return { ...input, ...autoPedals(car, spec, groundFor(spec, surfaceAt(trackById(state.track), car.x, car.y)), input.steer) };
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
  const specs = cars.map((_, i) => specOf(state, i));
  const radii = specs.map((s) => s.radius);
  let oil = state.oil.map((o) => ({ ...o }));
  let rockets = state.rockets.map((r) => ({ ...r }));
  cars.forEach((c, i) => {
    const spec = specs[i] as TunedSpec;
    const done = hasFinished(state, c) || (i === 0 && rolling);
    const skill = done ? COOL_DOWN : SKILLS[state.difficulty];
    let control = i === 0 && !rolling ? assisted(state, input) : autopilot(c, spec, track, skill, c.lane);
    if (done && rolling) control = { ...control, brake: Math.min(COOL_BRAKE, control.brake) };
    if (i > 0 && state.pickups !== 'off') {
      const view = { held: c.boost.held, airborne: airborne(c.boost), others: cars.filter((_, k) => k !== i), oil };
      control = { ...control, boost: wantsBoost(c, track, view) };
    }
    if (control.boost && c.boost.held) {
      const used = useBooster(c, spec, c.boost, i);
      c.boost = used.boost;
      if (used.oil) oil = [...oil, used.oil];
      if (used.rocket) rockets = [...rockets, used.rocket];
    }
    if (airborne(c.boost) && c.boost.spin === 0) return;
    // Tyres act against the ground, and a conveyor belt is moving ground: drive relative to it.
    const [gx, gy] = groundVelocity(track, c.x, c.y);
    c.vx -= gx;
    c.vy -= gy;
    // A spinning car cannot be steered or driven; it slides and turns.
    const ground = groundFor(spec, surfaceAt(track, c.x, c.y));
    drive(c, spec, c.boost.spin > 0 ? NO_CONTROL : control, ground, dt, driveMods(c.boost));
    if (c.boost.spin > 0) c.w = SPIN_RATE;
    else shake(c, ground.rough);
    if (track.hilly) {
      const { rise, dir } = slopeAt(track, c.x, c.y);
      const pull = GRAVITY * Math.max(-MAX_PULL, Math.min(MAX_PULL, rise)) * dt;
      c.vx -= dir[0] * pull;
      c.vy -= dir[1] * pull;
    }
    c.vx += gx;
    c.vy += gy;
  });
  moveAll(
    cars,
    radii,
    track.walls,
    dt,
    cars.map((c) => airborne(c.boost)),
    specs.map((s) => s.mass),
    cars.map((c) => track.tangent[nearestSample(track, c.x, c.y)] as Vec2)
  );
  cars.forEach((c, i) => {
    let drop = 0;
    if (track.hilly) {
      const [px, py] = before[i] as readonly [number, number];
      const from = heightAt(track, px, py);
      drop = from - heightAt(track, c.x, c.y);
      if (-drop - c.boost.z > CLIMB * Math.hypot(c.x - px, c.y - py) + 0.02) {
        // Up against the face of a step (only from below, so backwards): it stays where it was.
        Object.assign(c, { x: px, y: py, vx: -0.2 * c.vx, vy: -0.2 * c.vy });
        drop = 0;
      }
    }
    c.boost = tickBoost(c.boost, dt, drop);
  });
  // Ramps: a car on the ground that crosses the top edge in the driving direction takes off.
  cars.forEach((c, i) => {
    const [px, py] = before[i] as readonly [number, number];
    for (const r of track.ramps) if (crossesForward(px, py, c.x, c.y, r.edge)) c.boost = takeOff(c.boost, c.vx * r.dir[0] + c.vy * r.dir[1], r.height);
  });
  // Pads: a car on the ground and without a booster takes one; the pad refills after a while.
  let rngState = state.rng;
  let pads = state.pads.map((p) => Math.max(0, p - 1));
  if (state.pickups !== 'off' && pads.length) {
    const where = padPositions(track, track.pads);
    pads = pads.map((cool, k) => {
      if (cool > 0) return cool;
      const [px, py] = where[k] as readonly [number, number];
      const taker = cars.find((c, i) => !c.boost.held && !airborne(c.boost) && Math.hypot(c.x - px, c.y - py) < PAD_RADIUS + (radii[i] as number) * 0.5);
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
  // Oil: crossing a puddle leaves the car with very little grip for a moment.
  for (const o of oil) cars.forEach((c, i) => {
    if (onOil(c, radii[i] as number, c.boost, o)) c.boost = { ...c.boost, slick: SLICK_TICKS };
  });
  oil = oil.map((o) => ({ ...o, t: o.t - 1 })).filter((o) => o.t > 0);
  // Rockets fly on, bounce once, and hit the first car in their way.
  rockets = rockets.flatMap((r) => {
    const moved = moveRocket(r, track.walls, dt);
    if (!moved) return [];
    const hit = cars.findIndex((c, i) => rocketHits(moved, c, radii[i] as number, c.boost, i));
    if (hit >= 0) {
      const c = cars[hit] as CarState;
      c.boost = applyHit(c, c.boost);
      return [];
    }
    return [moved];
  });
  const tick = state.tick + 1;
  cars.forEach((c, i) => {
    if (hasFinished(state, c)) return;
    const [px, py] = before[i] as readonly [number, number];
    const gate = track.gates[c.nextGate];
    if (gate && crossesForward(px, py, c.x, c.y, gate)) {
      if (c.nextGate === 0) {
        if (c.lap > 0) c.lapEnds = [...c.lapEnds, tick];
        c.lap += 1;
      }
      c.nextGate = (c.nextGate + 1) % track.gates.length;
    }
  });
  const player = cars[0] as CarState;
  const phase: Phase = player.lap > state.laps || tick >= MAX_TICKS ? 'finished' : 'running';
  return { ...state, tick, cars, phase, pads, oil, rockets, rng: rngState };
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
  const track = trackById(state.track);
  const car = state.cars[index];
  if (!car) return 0;
  const g = track.gates.length;
  const m = track.centre.length;
  // Before the first crossing: the share of a lap still to go to the line, negative, so the grid ranks front to back.
  if (car.lap === 0) return -((m - nearestSample(track, car.x, car.y)) % m) / m;
  const passed = (car.lap - 1) * g + (car.nextGate === 0 ? g : car.nextGate);
  const from = track.gateSample[(car.nextGate + g - 1) % g] as number;
  const to = track.gateSample[car.nextGate] as number;
  const span = (to - from + m) % m || m;
  const at = (nearestSample(track, car.x, car.y) - from + m) % m;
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

function validBoost(b: unknown): boolean {
  if (!isObj(b)) return false;
  if (b.held !== null && !isOneOf(b.held, BOOSTERS)) return false;
  if (!int(b.turbo, 0, TURBO_TICKS) || !int(b.slick, 0, SLICK_TICKS) || !int(b.spin, 0, SPIN_TICKS)) return false;
  return finite(b.z, 2) && b.z >= 0 && finite(b.vz, 10);
}

function validCar(p: unknown, track: CompiledTrack, laps: number, tick: number, isPlayer: boolean): boolean {
  if (!isObj(p) || typeof p.car !== 'string' || !(CAR_IDS as readonly string[]).includes(p.car)) return false;
  const b = track.bounds;
  if (!finite(p.x) || !finite(p.y) || p.x < b.minX - 1 || p.x > b.maxX + 1 || p.y < b.minY - 1 || p.y > b.maxY + 1) return false;
  if (!finite(p.h, 4) || !finite(p.vx, 100) || !finite(p.vy, 100) || !finite(p.w, 100)) return false;
  if (!finite(p.lane, MAX_LANE) || (isPlayer && p.lane !== 0)) return false;
  if (!validBoost(p.boost)) return false;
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
    const inside = (o: Record<string, unknown>) => finite(o.x) && finite(o.y) && o.x >= b.minX - 1 && o.x <= b.maxX + 1 && o.y >= b.minY - 1 && o.y <= b.maxY + 1;
    const oil = value.oil;
    if (!Array.isArray(oil) || oil.length > 64 || !oil.every((o) => isObj(o) && inside(o) && int(o.t, 1, OIL_TICKS))) return false;
    const rockets = value.rockets;
    if (!Array.isArray(rockets) || rockets.length > 64) return false;
    if (!rockets.every((r) => isObj(r) && inside(r) && finite(r.vx, 100) && finite(r.vy, 100) && int(r.t, 1, ROCKET_TICKS) && int(r.owner, 0, cars.length - 1) && typeof r.bounced === 'boolean')) return false;
    if (!int(value.rng, 0, 0xffffffff)) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Older saves → version 4. Version 1 (R1: time trial, one `player`) keeps the R1 track layout its gates refer to;
 * version 2 (R2: no boosters) gains booster fields with boosters off; version 3 (R3–R6: no garage) gets standard parts.
 * Each continues exactly as it was.
 */
export function migrateState(state: unknown, fromVersion: number): RaceState | undefined {
  try {
    if (!isObj(state) || !isOneOf(fromVersion, [1, 2, 3] as const)) return undefined;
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
    const next = { ...s, v: STATE_VERSION, mods: { ...STANDARD_MODS } };
    return isValidState(next) ? next : undefined;
  } catch {
    return undefined;
  }
}
