/**
 * What a run sounds like, told from its states alone (pure): `soundsBetween` finds what happened in a tick, `frameOf` says how
 * wind, ground and glider sound right now. Making it audible is the business of `audio.ts`. Everything heard can also be seen or
 * read.
 */
import { clamp, length } from './math';
import { mountainOf } from './mountains';
import { heightOver, HZ } from './physics';
import { COUNTDOWN, isDown, type RunState } from './rules';

export const SOUND_IDS = ['count', 'go', 'jump', 'open', 'pack', 'land', 'bump', 'lantern', 'swing', 'edge', 'finish'] as const;
export type SoundId = (typeof SOUND_IDS)[number];
export interface Sound {
  readonly id: SoundId;
  /** 0 … 1: how hard. */
  readonly level: number;
  /** Which of a row of notes, for the lanterns. */
  readonly step?: number;
}
export interface SoundFrame {
  /** Air rushing by: loudness, and how bright it is, both 0 … 1. */
  readonly wind: { readonly level: number; readonly bright: number };
  /** Skis or board running over the ground, 0 … 1, and shares of what lies there. */
  readonly run: { readonly level: number; readonly loose: number; readonly slick: number };
  /** Edges biting in a bend, sliding or braking, 0 … 1. */
  readonly edge: number;
  /** Cloth and lines of the open glider, 0 … 1: more when it is fast or pulled. */
  readonly cloth: number;
  /** Climbing in rising air, m/s; 0 otherwise. */
  readonly climb: number;
}
export const SILENCE: SoundFrame = { wind: { level: 0, bright: 0 }, run: { level: 0, loose: 0, slick: 0 }, edge: 0, cloth: 0, climb: 0 };

/** From this gain on the legs' work is heard, m/s; the text tells of it, too. */
export const HEARD_SWING = 0.55;
/** An edge is announced this far ahead, m. */
export const WARN = 50;

/** The number of the countdown that is shown, 0 for none. */
const number = (s: RunState): number => (s.phase === 'countdown' && s.timer < COUNTDOWN ? Math.ceil(s.timer / HZ) : 0);

export function soundsBetween(a: RunState, b: RunState): Sound[] {
  const out: Sound[] = [];
  if (number(b) !== number(a) && number(b) > 0) out.push({ id: 'count', level: 1 });
  if (a.phase === 'countdown' && b.phase === 'running') out.push({ id: 'go', level: 1 });
  if (b.mishaps > a.mishaps) out.push({ id: 'bump', level: 1 });
  if (b.phase === 'running' && a.phase === 'running') {
    if (a.body.ground && !b.body.ground && b.body.v[2] - a.body.v[2] > 2) out.push({ id: 'jump', level: 1 });
    if (!a.body.wing && b.body.wing) out.push({ id: 'open', level: 1 });
    // Packed in the air; on touching down the landing is heard instead.
    if (a.body.wing && !b.body.wing && !b.body.ground) out.push({ id: 'pack', level: 1 });
    if (!a.body.ground && b.body.ground && a.body.since > 12) out.push({ id: 'land', level: clamp(0.25 + -a.body.v[2] / 14, 0.25, 1) });
    if (a.body.legs > 0 && b.body.legs === 0 && b.body.swing > HEARD_SWING) out.push({ id: 'swing', level: clamp(b.body.swing / 2, 0.4, 1) });
    const { launches } = mountainOf(b.mountain).def;
    if (b.body.ground && launches.some((x) => a.body.p[0] < x - WARN && b.body.p[0] >= x - WARN)) out.push({ id: 'edge', level: 1 });
  }
  if (isDown(b) && !isDown(a)) out.push({ id: 'finish', level: 1 });
  else if (b.lit.length > a.lit.length) out.push({ id: 'lantern', level: 1, step: b.lit.length - 1 });
  return out;
}

export function frameOf(s: RunState, steer: number, pace: number): SoundFrame {
  if (s.phase !== 'running' && s.phase !== 'tumble') return SILENCE;
  const m = mountainOf(s.mountain);
  const b = s.body;
  const speed = length(b.v);
  const rush = clamp(speed / 28, 0, 1);
  const rolling = s.phase === 'tumble';
  const ground = b.ground && !rolling;
  const snow = m.snow(b.p[0], b.p[1]);
  // Close to a wall or the ground the air is thrown back.
  const close = b.wing ? clamp(1 - heightOver(m, b) / 8, 0, 1) : 0;
  return {
    wind: { level: clamp(rush * rush * (1 + 0.4 * close), 0, 1), bright: rush },
    run: { level: ground ? clamp(speed / 20, 0, 1) : rolling ? 0.6 : 0, loose: 1 - snow.piste - snow.ice, slick: snow.ice },
    edge: ground ? clamp((Math.abs(b.lean) * 0.8 + Math.max(0, -pace) * 0.9) * clamp(speed / 14, 0, 1), 0, 1) : 0,
    cloth: b.wing ? clamp(0.25 + 0.45 * rush * rush + 0.25 * Math.abs(steer) + 0.35 * Math.max(0, -pace), 0, 1) : 0,
    climb: b.wing ? Math.max(0, b.v[2]) : 0
  };
}
