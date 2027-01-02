/**
 * What a flight sounds like, told from its states alone (pure): `soundsBetween` finds what happened in a tick, `frameOf` says how
 * propellers and air sound right now. Making it audible is the business of `audio.ts`. Everything heard can also be seen or read.
 */
import { add, clamp, length, sub, type Vec3 } from './math';
import { airOf, DT, HZ, stalled } from './physics';
import { nearest, pilotAt } from './place';
import { airAt } from './weather';
import { missionOf } from './missions';
import { planeOf } from './planes';
import { stepOf } from './story';
import { COUNTDOWN, hasFinished, lying, siteOf, type Flyer, type FlightState } from './rules';

export const SOUND_IDS = ['count', 'throw', 'gate', 'finish', 'thing', 'ground', 'water', 'landed', 'figure', 'edge', 'whistle', 'gear', 'blast', 'rocket'] as const;
export type SoundId = (typeof SOUND_IDS)[number];
export interface Sound {
  readonly id: SoundId;
  /** 0 … 1: how hard and how near. */
  readonly level: number;
}
export interface PropellerSound {
  /** Turning speed, 0 standing … 1 full. */
  readonly rev: number;
  /** How hard it pulls, 0 … 1. */
  readonly load: number;
  readonly level: number;
  /** −1 left … 1 right. */
  readonly pan: number;
  /** Pitch factor of an aircraft coming (above 1) or going. */
  readonly shift: number;
}
export interface SoundFrame {
  /** The player's first. */
  readonly propellers: readonly PropellerSound[];
  /** Air rushing by: loudness, and how bright it is, both 0 … 1. */
  readonly air: { readonly level: number; readonly bright: number };
  /** The shudder of a stall, 0 … 1. */
  readonly shake: number;
  /** A train on its rails, 0 … 1. */
  readonly rails: number;
}
/** Where the ears are: with the aircraft, or on the ground with the pilot. */
export type Ears = 'aircraft' | 'pilot';

const SOUND_SPEED = 343;
const crashOf = (a: Flyer, b: Flyer): SoundId | null => (b.mishaps > a.mishaps && b.lastCrash ? b.lastCrash : null);

/** Distance at which another aircraft is half as loud, m. */
const HALF = 7;
/** From the ground the aircraft stays audible across the whole place. */
const HALF_GROUND = 26;
export const fading = (d: number, half: number): number => 1 / (1 + (d / half) ** 2);

export function soundsBetween(a: FlightState, b: FlightState, ears: Ears): Sound[] {
  const out: Sound[] = [];
  const place = siteOf(b);
  const pilot = add(pilotAt(place), [0, 0, 1.7]);
  const own = ears === 'aircraft' ? 1 : Math.max(0.25, fading(length(sub(b.body.p, pilot)), HALF_GROUND));
  if (b.phase === 'held' && b.mishaps === 0) {
    const number = (s: FlightState) => (s.phase === 'held' && s.timer > HZ / 2 && s.timer < COUNTDOWN ? Math.ceil(s.timer / HZ) : 0);
    if (number(b) !== number(a) && number(b) > 0) out.push({ id: 'count', level: 1 });
  }
  if (a.phase === 'held' && b.phase === 'flying') out.push({ id: 'throw', level: own });
  const crash = crashOf(a, b);
  if (crash) out.push({ id: crash, level: own });
  b.rivals.forEach((r, i) => {
    const was = a.rivals[i];
    const hit = was && crashOf(was, r);
    const level = hit ? 0.8 * fading(length(sub(r.body.p, ears === 'aircraft' ? b.body.p : pilot)), ears === 'aircraft' ? HALF : HALF_GROUND) : 0;
    if (hit && level > 0.05) out.push({ id: hit, level });
  });
  if (b.gear !== a.gear && b.phase === 'flying' && planeOf(b.plane).gear) out.push({ id: 'gear', level: own });
  if (!a.ground && lying(b)) out.push({ id: 'ground', level: own * 0.5 });
  if (b.landings > a.landings) out.push({ id: 'landed', level: own });
  if (b.figures.length > a.figures.length) out.push({ id: 'figure', level: 1 });
  if (hasFinished(b) && !hasFinished(a)) out.push({ id: 'finish', level: 1 });
  else if (b.gates.length > a.gates.length || (b.phase !== 'finished' && (b.story?.step ?? 0) > (a.story?.step ?? 0))) out.push({ id: 'gate', level: 1 });
  else if (b.phase === 'finished' && a.phase === 'flying') out.push({ id: 'finish', level: 1 });
  for (const m of place.movers ?? []) {
    const at = m.rail && b.clock > a.clock && m.rail(b.clock * DT) !== m.rail(a.clock * DT) ? m.pose(b.clock * DT) : null;
    if (at) out.push({ id: 'whistle', level: 0.25 + 0.75 * fading(length(sub(at.p, ears === 'aircraft' ? b.body.p : pilot)), 45) });
  }
  const step = b.story && stepOf(b.story);
  // Heard over the whole place, softer from far away.
  if (step?.do === 'blast' && b.story!.count > 0 && a.story?.count === 0) out.push({ id: 'blast', level: 0.45 + 0.55 * fading(length(sub(step.at, ears === 'aircraft' ? b.body.p : pilot)), 60) });
  const done = a.story && b.story && b.story.step > a.story.step ? missionOf(b.story.id).steps[a.story.step] : undefined;
  if (done?.spark) out.push({ id: 'rocket', level: 0.9 });
  if (b.returning && !a.returning) out.push({ id: 'edge', level: 1 });
  return out;
}

/** Propellers and air at a moment. `throttle`: what the motor really gets (the assistance adds to the lever). */
export function frameOf(s: FlightState, throttle: number, ears: Ears): SoundFrame {
  const place = siteOf(s);
  const spec = planeOf(s.plane);
  const pilot = add(pilotAt(place), [0, 0, 1.7]);
  const me = ears === 'pilot' ? { p: pilot, v: [0, 0, 0] as Vec3 } : s.body;
  const nose = Math.atan2(s.body.v[1], s.body.v[0]);
  const heard = (f: Flyer, pull: number, own: boolean): PropellerSound => {
    const way = sub(f.body.p, me.p);
    const d = length(way);
    const speed = length(f.body.v);
    // Rotors turn on without a motor.
    const running = f.phase === 'flying' && (pull > 0 || (spec.rotor !== undefined && !f.ground));
    // Coming nearer is positive.
    const nearing = d < 0.5 ? 0 : (length(way) - length(sub(add(f.body.p, f.body.v, DT), add(me.p, me.v, DT)))) / DT;
    const side = ears === 'pilot' || d < 0.5 ? 0 : clamp(((way[0] * Math.sin(nose) - way[1] * Math.cos(nose)) / (d + 1)) * 0.8, -0.8, 0.8);
    return {
      rev: running ? clamp(0.3 + 0.55 * pull + 0.25 * (speed / spec.pitchSpeed), 0, 1) : 0,
      load: running ? clamp(pull, 0, 1) : 0,
      level: running ? (own && ears === 'aircraft' ? 1 : fading(d, ears === 'pilot' ? HALF_GROUND : HALF)) : 0,
      pan: side,
      shift: own && ears === 'aircraft' ? 1 : clamp(SOUND_SPEED / (SOUND_SPEED - nearing), 0.85, 1.18)
    };
  };
  const air = airOf(s.body, airAt(place, s.weather, s.body.p, s.clock * DT, s.seed));
  const flying = s.phase === 'flying';
  const rush = clamp((air.speed / (spec.cruise * 1.7)) ** 2, 0, 1);
  // Things flying by close throw the rushing air back.
  const close = flying ? clamp(1 - (nearest(place, s.body.p, s.clock * DT)?.d ?? 9) / 2.5, 0, 1) : 0;
  const near = ears === 'aircraft' ? 1 : 0.35 * fading(length(sub(s.body.p, pilot)), HALF_GROUND);
  const loose = flying && !s.ground && !spec.rotor ? stalled(spec, air.attack) * clamp(air.speed / 5, 0, 1) * (1 - s.tilt) : 0;
  return {
    propellers: [heard(s, throttle, true), ...s.rivals.map((r) => heard(r, 0.5, false))],
    air: { level: flying ? clamp(rush * (1 + 0.8 * close) + 0.12 * Math.abs(air.slip), 0, 1) * near : 0, bright: clamp(air.speed / (spec.cruise * 1.8), 0, 1) },
    shake: loose * near,
    rails: (place.movers ?? []).reduce((loud, m) => {
      const at = m.rail ? m.pose(s.clock * DT) : null;
      return at && s.clock > 0 ? Math.max(loud, fading(length(sub(at.p, me.p)), 22)) : loud;
    }, 0)
  };
}
