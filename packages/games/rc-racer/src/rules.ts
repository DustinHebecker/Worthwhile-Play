/**
 * Race rules (pure): race state as plain JSON, a fixed-step `step(state, input)`, checkpoint gates in order and lap
 * counting. The view drives `step` at 60 Hz and interpolates for rendering; tests drive it directly.
 */
import { CAR_IDS, carSpec, type CarId } from './cars';
import { ENVIRONMENTS, type Environment } from './environments';
import { stepBody, crossesForward, HZ, type CarBody, type DriveInput } from './physics';
import { compileTrack, surfaceAt, SURFACES, type CompiledTrack, type TrackDef } from './track';

export const TRACKS: readonly TrackDef[] = ENVIRONMENTS.flatMap((e) => e.tracks);
export type TrackId = string;
export const TRACK_IDS: readonly TrackId[] = TRACKS.map((t) => t.id);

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

export const STATE_VERSION = 1;
/** Countdown before the start, in ticks (3 s). Not a pressure timer: it only runs after the player presses start. */
export const COUNTDOWN_TICKS = 3 * HZ;
export const LAP_CHOICES = [3, 5, 8] as const;
export const DEFAULT_LAPS = 5;
export const MAX_TICKS = 60 * 60 * HZ;

export type Phase = 'ready' | 'countdown' | 'running' | 'finished';

export interface CarState extends CarBody {
  car: CarId;
  /** Index of the next gate to pass (0 = start/finish line). */
  nextGate: number;
  /** Laps started (0 before the first crossing of the line). */
  lap: number;
}

export interface RaceState {
  v: typeof STATE_VERSION;
  seed: number;
  track: TrackId;
  laps: number;
  phase: Phase;
  /** Countdown ticks left (only in `countdown`). */
  countdown: number;
  /** Race clock in ticks since the start signal. */
  tick: number;
  player: CarState;
  /** Tick at which each completed lap ended. */
  lapEnds: number[];
  /** Auto-throttle assist: the car accelerates by itself; the player steers and brakes (applied to the input). */
  autoThrottle: boolean;
}

export interface RaceOptions {
  seed: number;
  track?: TrackId;
  car?: CarId;
  laps?: number;
  autoThrottle?: boolean;
}

export function newRace(options: RaceOptions): RaceState {
  const trackId = options.track !== undefined && TRACK_IDS.includes(options.track) ? options.track : (TRACK_IDS[0] as TrackId);
  const car = options.car !== undefined && CAR_IDS.includes(options.car) ? options.car : (CAR_IDS[0] as CarId);
  const laps = options.laps !== undefined && (LAP_CHOICES as readonly number[]).includes(options.laps) ? options.laps : DEFAULT_LAPS;
  const track = trackById(trackId);
  return {
    v: STATE_VERSION,
    seed: options.seed >>> 0,
    track: trackId,
    laps,
    phase: 'ready',
    countdown: 0,
    tick: 0,
    player: { car, x: track.start.x, y: track.start.y, h: Math.atan2(track.start.dy, track.start.dx), vx: 0, vy: 0, w: 0, nextGate: 0, lap: 0 },
    lapEnds: [],
    autoThrottle: options.autoThrottle === true
  };
}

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

/** Advances the race by one fixed tick. Returns a new state; the input is ignored outside `running`. */
export function step(state: RaceState, input: DriveInput): RaceState {
  if (state.phase === 'countdown') {
    const left = state.countdown - 1;
    return left > 0 ? { ...state, countdown: left } : { ...state, countdown: 0, phase: 'running', tick: 0 };
  }
  if (state.phase !== 'running') return state;
  const track = trackById(state.track);
  const spec = carSpec(state.player.car);
  const car: CarState = { ...state.player };
  const px = car.x;
  const py = car.y;
  stepBody(car, spec, assisted(state, input), SURFACES[surfaceAt(track, px, py)], track.walls);
  const tick = state.tick + 1;
  let lapEnds = state.lapEnds;
  let phase: Phase = state.phase;
  const gate = track.gates[car.nextGate];
  if (gate && crossesForward(px, py, car.x, car.y, gate)) {
    if (car.nextGate === 0) {
      if (car.lap > 0) lapEnds = [...lapEnds, tick];
      car.lap += 1;
      if (car.lap > state.laps) phase = 'finished';
    }
    car.nextGate = (car.nextGate + 1) % track.gates.length;
  }
  if (tick >= MAX_TICKS && phase === 'running') phase = 'finished';
  return { ...state, tick, player: car, lapEnds, phase };
}

/** Laps completed by the player. */
export const lapsDone = (state: RaceState): number => state.lapEnds.length;

/** Duration of each completed lap in ticks. The first lap starts at the start signal (tick 0). */
export function lapTimes(state: RaceState): number[] {
  return state.lapEnds.map((end, i) => end - (i === 0 ? 0 : (state.lapEnds[i - 1] as number)));
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const finite = (v: unknown, bound = 1e6): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= bound;
const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

export function isValidState(value: unknown): value is RaceState {
  try {
    if (!isObj(value) || value.v !== STATE_VERSION) return false;
    if (!int(value.seed, 0, 0xffffffff) || typeof value.track !== 'string' || !TRACK_IDS.includes(value.track)) return false;
    if (!(LAP_CHOICES as readonly unknown[]).includes(value.laps)) return false;
    const laps = value.laps as number;
    if (value.phase !== 'ready' && value.phase !== 'countdown' && value.phase !== 'running' && value.phase !== 'finished') return false;
    if (!int(value.countdown, 0, COUNTDOWN_TICKS) || (value.phase === 'countdown') !== (value.countdown > 0)) return false;
    if (!int(value.tick, 0, MAX_TICKS)) return false;
    const track = trackById(value.track);
    const p = value.player;
    if (!isObj(p) || typeof p.car !== 'string' || !(CAR_IDS as readonly string[]).includes(p.car)) return false;
    const b = track.bounds;
    if (!finite(p.x) || !finite(p.y) || p.x < b.minX - 1 || p.x > b.maxX + 1 || p.y < b.minY - 1 || p.y > b.maxY + 1) return false;
    if (!finite(p.h, 4) || !finite(p.vx, 100) || !finite(p.vy, 100) || !finite(p.w, 100)) return false;
    if (!int(p.nextGate, 0, track.gates.length - 1) || !int(p.lap, 0, laps + 1)) return false;
    const ends = value.lapEnds;
    if (!Array.isArray(ends) || ends.length > laps) return false;
    let prev = 0;
    for (const e of ends) {
      if (!int(e, prev + 1, value.tick)) return false;
      prev = e;
    }
    // Completed laps follow from laps started.
    if (ends.length !== Math.max(0, p.lap - 1)) return false;
    if ((value.phase === 'finished') !== (p.lap > laps || value.tick >= MAX_TICKS)) return false;
    if (typeof value.autoThrottle !== 'boolean') return false;
    return true;
  } catch {
    return false;
  }
}
