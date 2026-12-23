/**
 * Race rules (pure): race state as plain JSON, a fixed-step `step(state, input)`, checkpoint gates in order, lap
 * counting, computer drivers and positions. The view drives `step` at 60 Hz and interpolates for rendering; tests drive
 * it directly. Car 0 is always the player.
 */
import { createRng, isOneOf } from '@wp/game-core';
import { autopilot, SKILLS } from './ai';
import { CAR_IDS, carSpec, type CarId } from './cars';
import { ENVIRONMENTS, type Environment } from './environments';
import { crossesForward, drive, HZ, moveAll, type CarBody, type DriveInput } from './physics';
import { compileTrack, nearestSample, surfaceAt, SURFACES, type CompiledTrack, type TrackDef } from './track';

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

export const STATE_VERSION = 2;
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
  const lat = side * Math.min(0.22, track.width / 2 - 0.25);
  return { x: c[0] - t[1] * lat, y: c[1] + t[0] * lat, h: Math.atan2(t[1], t[0]) };
}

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
    cars.push({ car: model, ...pose, vx: 0, vy: 0, w: 0, nextGate: 0, lap: 0, lapEnds: [], lane });
  }
  return { v: STATE_VERSION, seed, track: trackId, laps, mode, difficulty, phase: 'ready', countdown: 0, tick: 0, cars, autoThrottle: options.autoThrottle === true };
}

/** The player's car. */
export const playerOf = (state: RaceState): CarState => state.cars[0] as CarState;

/** The input the simulation sees after assists: auto-throttle accelerates unless the player brakes. */
export function assisted(state: RaceState, input: DriveInput): DriveInput {
  if (!state.autoThrottle || input.brake > 0) return input;
  return { ...input, throttle: 1 };
}

/** Player pressed start: begin the countdown (only from `ready`). */
export function startCountdown(state: RaceState): RaceState {
  if (state.phase !== 'ready') return state;
  return { ...state, phase: 'countdown', countdown: COUNTDOWN_TICKS };
}

/** A car has crossed the line after its last lap. */
export const hasFinished = (state: RaceState, car: CarState): boolean => car.lap > state.laps;

/** Advances the race by one fixed tick. Returns a new state; the input is ignored outside `running`. */
export function step(state: RaceState, input: DriveInput): RaceState {
  if (state.phase === 'countdown') {
    const left = state.countdown - 1;
    return left > 0 ? { ...state, countdown: left } : { ...state, countdown: 0, phase: 'running', tick: 0 };
  }
  if (state.phase !== 'running') return state;
  const track = trackById(state.track);
  const cars = state.cars.map((c) => ({ ...c, lapEnds: c.lapEnds }));
  const before = cars.map((c) => [c.x, c.y] as const);
  cars.forEach((c, i) => {
    const spec = carSpec(c.car);
    const skill = hasFinished(state, c) ? COOL_DOWN : SKILLS[state.difficulty];
    const control = i === 0 ? assisted(state, input) : autopilot(c, spec, track, skill, c.lane);
    drive(c, spec, control, SURFACES[surfaceAt(track, c.x, c.y)], 1 / HZ);
  });
  moveAll(
    cars,
    cars.map((c) => carSpec(c.car).radius),
    track.walls,
    1 / HZ
  );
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
  return { ...state, tick, cars, phase };
}

/** Duration of each completed lap of a car in ticks. The first lap starts at the start signal (tick 0). */
export function lapTimes(state: RaceState, index = 0): number[] {
  const ends = state.cars[index]?.lapEnds ?? [];
  return ends.map((end, i) => end - (i === 0 ? 0 : (ends[i - 1] as number)));
}

/**
 * How far a car has come, in gates (laps × gates + gates this lap + the fraction to the next gate, by centreline
 * samples). Finished cars rank by their finishing tick instead (see `standings`).
 */
export function progress(state: RaceState, index: number): number {
  const track = trackById(state.track);
  const car = state.cars[index];
  if (!car || car.lap === 0) return 0;
  const g = track.gates.length;
  const m = track.centre.length;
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

function validCar(p: unknown, track: CompiledTrack, laps: number, tick: number, isPlayer: boolean): boolean {
  if (!isObj(p) || typeof p.car !== 'string' || !(CAR_IDS as readonly string[]).includes(p.car)) return false;
  const b = track.bounds;
  if (!finite(p.x) || !finite(p.y) || p.x < b.minX - 1 || p.x > b.maxX + 1 || p.y < b.minY - 1 || p.y > b.maxY + 1) return false;
  if (!finite(p.h, 4) || !finite(p.vx, 100) || !finite(p.vy, 100) || !finite(p.w, 100)) return false;
  if (!finite(p.lane, MAX_LANE) || (isPlayer && p.lane !== 0)) return false;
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
    return true;
  } catch {
    return false;
  }
}

/** Version 1 (R1, time trial only, one `player`) → version 2 (`cars[0]`). Undefined if the old state is not valid. */
export function migrateState(state: unknown, fromVersion: number): RaceState | undefined {
  try {
    if (fromVersion !== 1 || !isObj(state) || !isObj(state.player)) return undefined;
    const { player, lapEnds, track, ...rest } = state;
    // Gates are numbered from the start/finish line, so the save keeps the layout it was made on.
    const layout = typeof track === 'string' ? (V1_TRACKS[track] ?? track) : track;
    const next = { ...rest, track: layout, v: STATE_VERSION, mode: 'time', difficulty: 'medium', cars: [{ ...player, lapEnds, lane: 0 }] };
    return isValidState(next) ? next : undefined;
  } catch {
    return undefined;
  }
}
