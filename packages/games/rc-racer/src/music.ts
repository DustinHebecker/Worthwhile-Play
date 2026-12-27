/**
 * Background music, composed here (pure): for each place a style with its own tempo, key, chords and groove, and for each race
 * its own tune, drawn from the race's number. `barOf` writes one bar of it; `audio.ts` plays it. Nothing is recorded or quoted.
 */
import { createRng } from '@wp/game-core';

export type Voice = 'bass' | 'chord' | 'lead' | 'kick' | 'snare' | 'hat';
export interface Note {
  readonly voice: Voice;
  /** Beats from the beginning of the bar, and length in beats. */
  readonly at: number;
  readonly len: number;
  /** MIDI number (drums: 0). */
  readonly pitch: number;
  /** 0 … 1. */
  readonly force: number;
}

export interface Style {
  readonly bpm: number;
  /** Key note (MIDI, in the bass) and the seven steps of the scale above it. */
  readonly root: number;
  readonly scale: readonly number[];
  /** Eight bars of chords, as steps of the scale. */
  readonly chords: readonly number[];
  readonly lead: 'triangle' | 'square' | 'sine' | 'sawtooth';
  /** Bass: [beat, steps above the chord's root]. */
  readonly bass: readonly (readonly [number, number])[];
  /** Beats on which the chord is struck. */
  readonly stabs: readonly number[];
  readonly kick: readonly number[];
  readonly snare: readonly number[];
  /** Hats per beat, and how late every second one comes (0 straight … 0.33 swinging). */
  readonly hats: number;
  readonly swing: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];

export const STYLES: Readonly<Record<string, Style>> = {
  // Toy piano, bouncing.
  'kids-room': { bpm: 124, root: 36, scale: MAJOR, chords: [0, 0, 3, 4, 0, 5, 3, 4], lead: 'triangle', bass: [[0, 0], [1, 4], [2, 0], [3, 4]], stabs: [0.5, 1.5, 2.5, 3.5], kick: [0, 2], snare: [1, 3], hats: 2, swing: 0 },
  // A walk in the sun.
  garden: { bpm: 112, root: 43, scale: MAJOR, chords: [0, 3, 0, 4, 5, 3, 1, 4], lead: 'sine', bass: [[0, 0], [1.5, 0], [2, 4], [3.5, 2]], stabs: [1, 3], kick: [0, 2.5], snare: [1, 3], hats: 2, swing: 0.2 },
  // Floating, round.
  bathroom: { bpm: 104, root: 41, scale: LYDIAN, chords: [0, 1, 0, 1, 5, 1, 3, 4], lead: 'sine', bass: [[0, 0], [2, 4], [3, 0]], stabs: [0.5, 2.5], kick: [0, 2], snare: [3], hats: 2, swing: 0 },
  // Heavy steps.
  'building-site': { bpm: 116, root: 40, scale: MIXOLYDIAN, chords: [0, 0, 6, 3, 0, 0, 6, 4], lead: 'square', bass: [[0, 0], [0.5, 0], [2, 0], [2.5, 6], [3, 4]], stabs: [1.5, 3.5], kick: [0, 0.5, 2, 2.5], snare: [1, 3], hats: 2, swing: 0.12 },
  // City funk.
  street: { bpm: 108, root: 38, scale: DORIAN, chords: [0, 3, 0, 3, 5, 3, 1, 4], lead: 'square', bass: [[0, 0], [0.75, 0], [1.5, 6], [2.5, 4], [3.25, 0]], stabs: [0.75, 2.25, 3.5], kick: [0, 1.75, 2.5], snare: [1, 3], hats: 4, swing: 0.1 },
  // Tiptoe between old things.
  attic: { bpm: 100, root: 45, scale: MINOR, chords: [0, 3, 0, 4, 5, 2, 3, 4], lead: 'triangle', bass: [[0, 0], [1, 2], [2, 4], [3, 2]], stabs: [1.5, 3.5], kick: [0, 2], snare: [3], hats: 2, swing: 0.28 },
  // Country road.
  field: { bpm: 120, root: 43, scale: MAJOR, chords: [0, 0, 3, 0, 4, 3, 0, 4], lead: 'sawtooth', bass: [[0, 0], [1, 4], [2, 0], [3, 4]], stabs: [0.5, 1.5, 2.5, 3.5], kick: [0, 2], snare: [1, 3], hats: 4, swing: 0.16 },
  // Machines in step.
  factory: { bpm: 118, root: 40, scale: MINOR, chords: [0, 0, 5, 6, 0, 0, 3, 4], lead: 'square', bass: [[0, 0], [0.5, 0], [1, 0], [1.5, 0], [2, 0], [2.5, 0], [3, 0], [3.5, 4]], stabs: [0, 1.5, 3], kick: [0, 1, 2, 3], snare: [1, 3], hats: 4, swing: 0 },
  // Up among the leaves, light-footed.
  'tree-house': { bpm: 122, root: 41, scale: MIXOLYDIAN, chords: [0, 6, 3, 0, 0, 6, 3, 4], lead: 'triangle', bass: [[0, 0], [1.5, 4], [2, 0], [3, 2]], stabs: [0.5, 2, 3.5], kick: [0, 2, 2.5], snare: [1, 3], hats: 2, swing: 0.22 },
  // Round and round between concrete walls.
  'car-park': { bpm: 126, root: 38, scale: MINOR, chords: [0, 5, 3, 6, 0, 5, 6, 4], lead: 'sawtooth', bass: [[0, 0], [0.5, 0], [1.5, 4], [2, 0], [2.5, 0], [3.5, 6]], stabs: [0.75, 1.75, 2.75], kick: [0, 1, 2, 3], snare: [1, 3], hats: 4, swing: 0.06 },
  // Loose and off the beat.
  'skate-park': { bpm: 114, root: 43, scale: DORIAN, chords: [0, 3, 6, 3, 0, 3, 4, 6], lead: 'square', bass: [[0, 0], [1.5, 0], [1.75, 4], [2.5, 0], [3.5, 2]], stabs: [1.5, 2.5, 3.75], kick: [0, 1.5, 2.25], snare: [1, 3], hats: 4, swing: 0.24 },
  // Quick fingers, a tune to whistle over the dishes.
  kitchen: { bpm: 118, root: 45, scale: MAJOR, chords: [0, 5, 1, 4, 0, 5, 3, 4], lead: 'triangle', bass: [[0, 0], [1, 2], [2, 4], [3, 5]], stabs: [1, 2.5, 3], kick: [0, 2], snare: [1, 3], hats: 2, swing: 0.3 }
};

/** Rhythms of the tune, in beats; the last one ends a phrase. */
const RHYTHMS = [
  [0, 0.5, 1, 2, 3],
  [0, 1, 1.5, 2, 2.5],
  [0, 1.5, 2, 3, 3.5],
  [0.5, 1, 2, 2.5, 3]
] as const;
const ENDING = [0, 1, 2] as const;

/** Bars of one part, and which tune each part has: the first comes back, and now and then nobody plays the tune. */
export const PART = 8;
export const FORM = ['A', 'A', 'B', 'A', '-', 'C', 'A', '-'] as const;

/** Pitch of a step of the scale (0 = key note; 7 = an octave higher), above `base`. */
export function stepPitch(style: Style, base: number, step: number): number {
  const n = style.scale.length;
  return base + 12 * Math.floor(step / n) + (style.scale[((step % n) + n) % n] as number);
}

const swung = (style: Style, beat: number): number => {
  const eighth = Math.round((beat % 1) * 4) / 4;
  return beat + (eighth === 0.5 ? style.swing : eighth === 0.25 || eighth === 0.75 ? style.swing / 2 : 0);
};

/** Bar number `bar` (from 0) of the piece with this number. The same every time it is asked for. */
export function barOf(style: Style, seed: number, bar: number): Note[] {
  const notes: Note[] = [];
  const add = (voice: Voice, at: number, len: number, pitch: number, force: number) => notes.push({ voice, at: swung(style, at), len, pitch, force });
  const part = Math.floor(bar / PART);
  const inPart = bar % PART;
  const chord = style.chords[inPart] as number;
  // Two bars of groove to begin with.
  const intro = bar < 2;
  const last = inPart === PART - 1;
  // Chords and tune lie in the middle whatever the key: neither muddy nor shrill.
  const middle = style.root + (style.root < 41 ? 24 : 12);

  for (const [at, up] of style.bass) add('bass', at, 0.45, stepPitch(style, style.root, chord + up), at === 0 ? 0.9 : 0.7);
  if (!intro) for (const at of style.stabs) for (const k of [0, 2, 4]) add('chord', at, 0.3, stepPitch(style, middle, chord + k), 0.5);
  for (const at of style.kick) add('kick', at, 0.2, 0, at === 0 ? 1 : 0.8);
  for (const at of style.snare) add('snare', at, 0.2, 0, 0.8);
  // A short roll leads into the next part.
  if (last) for (const at of [3.5, 3.75]) add('snare', at, 0.1, 0, 0.5);
  for (let i = 0; i < 4 * style.hats; i++) add('hat', i / style.hats, 0.05, 0, i % style.hats === 0 ? 0.6 : 0.35);

  const tune = FORM[part % FORM.length] as string;
  if (intro || tune === '-') return notes;
  // Two bars of tune, repeated over the changing chords; the fourth bar rests on a long note.
  const phraseEnd = inPart % 4 === 3;
  const rng = createRng((seed ^ (tune.charCodeAt(0) * 2654435761)) >>> 0);
  const drawn = [0, 1].map(() => ({ rhythm: RHYTHMS[rng.int(0, RHYTHMS.length - 1)] as readonly number[], steps: Array.from({ length: 5 }, () => rng.int(-2, 2)) }));
  const { rhythm, steps } = drawn[inPart % 2] as (typeof drawn)[number];
  const beats = phraseEnd ? ENDING : rhythm;
  let step = chord + (rng.int(0, 1) ? 2 : 4);
  beats.forEach((at, i) => {
    step += steps[i] as number;
    // On the beat the tune meets the chord, in between it may pass by.
    if (at % 2 === 0) step = nearestChordStep(step, chord);
    // Stays within an octave and a half.
    while (step > 11) step -= 7;
    while (step < 0) step += 7;
    const next = beats[i + 1] ?? (phraseEnd ? 3.6 : 4);
    add('lead', at, Math.max(0.3, (next - at) * 0.85), stepPitch(style, middle + 12, step), at % 1 === 0 ? 0.8 : 0.62);
  });
  return notes;
}

/** The closest step that belongs to the chord on `chord` (its 1st, 3rd or 5th note, in any octave). */
export function nearestChordStep(step: number, chord: number): number {
  for (let d = 0; d < 4; d++) for (const s of [step - d, step + d]) if ([0, 2, 4].includes((((s - chord) % 7) + 7) % 7)) return s;
  return step;
}
