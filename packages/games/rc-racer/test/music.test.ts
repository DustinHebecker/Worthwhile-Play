import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { barOf, FORM, nearestChordStep, PART, stepPitch, STYLES, type Note } from '../src/music';
import { environmentOf, RACE_TRACK_IDS } from '../src/rules';

const styles = Object.entries(STYLES);
const any = fc.record({ style: fc.constantFrom(...styles.map(([, s]) => s)), seed: fc.nat(), bar: fc.nat(300) });
const of = (notes: readonly Note[], voice: Note['voice']) => notes.filter((n) => n.voice === voice);

describe('music', () => {
  it('every place has a style of its own', () => {
    for (const id of RACE_TRACK_IDS) expect(STYLES[environmentOf(id).id], id).toBeDefined();
    expect(new Set(styles.map(([, s]) => JSON.stringify([s.bpm, s.root, s.chords]))).size).toBe(RACE_TRACK_IDS.length);
  });

  it('a bar is the same whenever it is asked for, fits into its four beats and stays in key and in range (property)', () => {
    fc.assert(
      fc.property(any, ({ style, seed, bar }) => {
        const notes = barOf(style, seed, bar);
        expect(barOf(style, seed, bar)).toEqual(notes);
        for (const n of notes) {
          expect(n.at >= 0 && n.at < 4 && n.len > 0 && n.at + n.len <= 4.6 && n.force > 0 && n.force <= 1).toBe(true);
          if (n.pitch === 0) expect(['kick', 'snare', 'hat']).toContain(n.voice);
          else expect(style.scale).toContain((((n.pitch - style.root) % 12) + 12) % 12);
        }
        for (const n of of(notes, 'bass')) expect(n.pitch >= 36 && n.pitch <= 66).toBe(true);
        for (const n of of(notes, 'chord')) expect(n.pitch >= 50 && n.pitch <= 84).toBe(true);
        for (const n of of(notes, 'lead')) expect(n.pitch >= 60 && n.pitch <= 95).toBe(true);
      })
    );
  });

  it('begins with two bars of groove, brings the first tune back and leaves room without a tune', () => {
    const style = STYLES.garden!;
    for (const bar of [0, 1]) expect(new Set(barOf(style, 5, bar).map((n) => n.voice))).toEqual(new Set(['bass', 'kick', 'snare', 'hat']));
    expect(of(barOf(style, 5, 2), 'lead').length).toBeGreaterThan(2);
    const lead = (part: number, bar = 2) => of(barOf(style, 5, part * PART + bar), 'lead');
    FORM.forEach((tune, part) => {
      if (tune === '-') expect(lead(part)).toEqual([]);
      else if (tune === 'A') expect(lead(part)).toEqual(lead(0));
      else expect(lead(part)).not.toEqual(lead(0));
    });
    expect(lead(FORM.length)).toEqual(lead(0));
    // The fourth bar comes to rest.
    expect(of(barOf(style, 5, 3), 'lead')).toHaveLength(3);
    // Another race, another tune; the same groove.
    const tunes = new Set(Array.from({ length: 20 }, (_, seed) => JSON.stringify(of(barOf(style, seed, 2), 'lead'))));
    expect(tunes.size).toBeGreaterThan(14);
    expect(of(barOf(style, 6, 2), 'bass')).toEqual(of(barOf(style, 5, 2), 'bass'));
  });

  it('on the first and third beat the tune meets the chord', () => {
    for (const [name, style] of styles)
      for (let bar = 2; bar < 8; bar++) {
        const chord = style.chords[bar]!;
        const tones = [0, 2, 4].map((k) => stepPitch(style, 0, chord + k) % 12);
        for (const n of of(barOf(style, 3, bar), 'lead').filter((x) => x.at % 2 === 0)) expect(tones, `${name} ${bar}`).toContain((n.pitch - style.root) % 12);
      }
  });

  it('steps of a scale: seven to the octave, also below; the nearest note of a chord', () => {
    const style = STYLES.garden!;
    expect([0, 2, 7, 9, -1, -7].map((s) => stepPitch(style, 60, s))).toEqual([60, 64, 72, 76, 59, 48]);
    expect([0, 1, 3, 4, 5, 6, 7].map((s) => nearestChordStep(s, 0))).toEqual([0, 0, 2, 4, 4, 7, 7]);
    expect(nearestChordStep(3, 3)).toBe(3);
  });

  it('swing delays only what lies between the beats', () => {
    const hats = of(barOf({ ...STYLES.garden!, swing: 0.2, hats: 2 }, 1, 0), 'hat').map((n) => n.at);
    expect(hats).toEqual([0, 0.7, 1, 1.7, 2, 2.7, 3, 3.7]);
    const four = of(barOf({ ...STYLES.garden!, swing: 0.2, hats: 4 }, 1, 0), 'hat').map((n) => n.at);
    expect(four.slice(0, 4)).toEqual([0, 0.35, 0.7, 0.85]);
  });
});
