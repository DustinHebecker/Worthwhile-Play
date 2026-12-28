import { compile, type Mountain, type MountainDef } from '../src/mountain';

/** An even slope without anything on it; tests add the one thing they ask about. */
export const PLAIN: MountainDef = {
  id: 'plain',
  theme: 'snow',
  edition: 1,
  grade: [[-200, 0.25], [2000, 0.25]],
  centre: [[-200, 0], [2000, 0]],
  half: [[0, 20], [1000, 20]],
  piste: [[0, 10], [1000, 10]],
  wall: [[0, 0], [1000, 0]],
  bank: [[0, 20], [1000, 20]],
  lane: [[0, 0], [1000, 0]],
  end: 1000,
  launches: [],
  fields: [],
  lanterns: [500, 1000],
  kickers: [],
  ribs: [],
  ice: [],
  airs: [],
  light: [],
  place: () => undefined
};
/** A way that slants evenly: 0.75 m to the left per metre. */
export const SLANTED = Array.from({ length: 23 }, (_, i) => [-200 + i * 100, -150 + i * 75] as const);
export const plain = (more: Partial<MountainDef> = {}): Mountain => compile({ ...PLAIN, ...more });
