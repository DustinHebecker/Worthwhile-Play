/** A cloth laid by hand for tests. Lengths in units. */
import { CIRCLE, FINE, newState, trailsOf, type Choice, type Speed, type TrailState } from '../src/rules';

export const CHOICE: Choice = { people: ['Ann', 'Bo'], computers: 0, skill: 'even', speed: 'calm', goal: 'fun', steering: 'point' };
export interface Put {
  readonly x: number;
  readonly y: number;
  /** Degrees. */
  readonly h?: number;
  readonly alive?: boolean;
  readonly drawing?: boolean;
  /** Old strokes, points in units. */
  readonly old?: readonly (readonly (readonly [number, number])[])[];
}
/** Everybody runs; nobody starts or ends a gap by itself for a long time. */
export function table(puts: readonly Put[], choice: Partial<Choice> = {}, t = 6000): TrailState {
  const people = puts.map((_, i) => `P${i + 1}`).slice(0, puts.length - (choice.computers ?? 0));
  const s = newState(5, { ...CHOICE, ...choice, people }, { w: 100, h: 140 });
  s.phase = 'running';
  s.t = t;
  s.lines = puts.map((p) => {
    const [x, y] = [p.x * FINE, p.y * FINE];
    const strokes = (p.old ?? []).map((stroke) => ({ t: 0, p: stroke.flatMap(([a, b]) => [Math.round(a * FINE), Math.round(b * FINE)]) }));
    return { x, y, h: Math.round(((p.h ?? 0) * CIRCLE) / 360), alive: p.alive ?? true, drawing: p.drawing ?? true, left: 5000, strokes: [...strokes, { t, p: [x, y] }] };
  });
  return s;
}
export const setUp = (puts: readonly Put[], choice?: Partial<Choice>) => {
  const s = table(puts, choice);
  return { s, trails: trailsOf(s) };
};
export const speeds: readonly Speed[] = ['calm', 'even', 'quick'];
